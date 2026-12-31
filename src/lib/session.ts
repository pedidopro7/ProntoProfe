import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Grade = { id: string; name: string; code: string; position: number };
export type Profile = {
  id: string; full_name: string | null; role: "teacher" | "editor" | "reviewer" | "admin";
  network_id: string | null; has_dual_position: boolean; license_code: string; onboarded_at: string | null;
  marketing_opt_in: boolean; suspended_at: string | null; preferences: Record<string, unknown>;
};

export const getContext = cache(async () => {
  const supabase = await createClient();
  // Leitura de páginas: valida a assinatura do JWT localmente (chave pública em cache), sem ida ao servidor de Auth.
  // O banco usa o mesmo JWT na RLS. Ações que gravam, download e cobrança continuam usando getUser().
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return null;
  const user = { id: auth.claims.sub, email: auth.claims.email as string | undefined };
  const [{ data: profile, error: profileError }, { data: tg }, { data: sub }, { data: active }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>(),
    supabase.from("teacher_grades").select("slot, grade:grades(id,name,code,position)").eq("user_id", user.id).eq("active", true).order("slot"),
    supabase.from("subscriptions").select("*, plan:plans(name,slug,max_grades,interval)").eq("user_id", user.id)
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.rpc("has_active_subscription"),
  ]);
  if (!profile && !profileError) return null; // conta excluída com token ainda válido
  if (!profile) throw new Error(`perfil: ${profileError?.message}`); // falha do banco: tela de erro, nunca "sem conta"
  const own = ((tg ?? []) as unknown as { grade: Grade }[]).map((r) => r.grade);
  // conta da equipe sem turma própria: enxerga todos os anos, em vez de telas vazias (a RLS já permite)
  const allYears = !own.length && profile.role !== "teacher";
  const grades = allYears ? ((await supabase.from("grades").select("id,name,code,position").eq("is_active", true).order("position")).data ?? []) as Grade[] : own;
  return {
    supabase, user, profile, grades, allYears, subscription: sub,
    hasAccess: Boolean(active),
    isStaff: profile.role !== "teacher",
    isAdmin: profile.role === "admin",
  };
});

export async function requireTeacher() {
  const ctx = await getContext();
  if (!ctx) redirect("/entrar");
  if (!ctx.profile?.onboarded_at && !ctx.isStaff) redirect("/onboarding");
  return ctx;
}

export async function requireStaff() {
  const ctx = await getContext();
  if (!ctx) redirect("/entrar?next=/admin");
  if (!ctx.isStaff) redirect("/app");
  if (ctx.profile.suspended_at) redirect("/app"); // conta da equipe suspensa perde o acesso ao admin (o banco também recusa: 019)
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireStaff();
  if (!ctx.isAdmin) redirect("/admin");
  return ctx;
}

/** Ano escolar ativo (seletor para quem tem acúmulo) via ?ano= */
export function pickGrade(grades: Grade[], requested?: string | null) {
  return grades.find((g) => g.id === requested) ?? grades[0] ?? null;
}
