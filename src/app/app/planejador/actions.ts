"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const opt = z.string().trim().max(5000).optional().transform((v) => v || null);
const schema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  plan_type: z.enum(["daily", "weekly", "monthly", "bimonthly", "custom"]),
  title: z.string().trim().min(2, "Dê um título ao planejamento.").max(160),
  grade_id: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  subject_id: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  class_name: opt, theme: opt, content: opt, objectives: opt, methodology: opt, resources: opt, assessment: opt, notes: opt,
  start_date: z.string().optional().transform((v) => v || null),
  end_date: z.string().optional().transform((v) => v || null),
  lesson_count: z.coerce.number().int().min(0).max(500).optional().catch(undefined),
  lesson_minutes: z.coerce.number().int().min(0).max(600).optional().catch(undefined),
});

export async function savePlan(_: unknown, fd: FormData) {
  const raw = Object.fromEntries(fd.entries());
  const p = schema.safeParse(raw);
  if (!p.success) return { error: p.error.issues[0].message };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { id, ...values } = p.data;
  const linked = fd.getAll("linked_material_ids").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 50);
  const row = { ...values, linked_material_ids: linked, user_id: user.id };
  const res = id
    ? await supabase.from("lesson_plans").update(row).eq("id", id).select("id").single()
    : await supabase.from("lesson_plans").insert(row).select("id").single();
  if (res.error) return { error: "Não foi possível salvar. Tente novamente." };
  revalidatePath("/app/planejador");
  redirect(`/app/planejador/${res.data.id}?salvo=1`);
}

export async function duplicatePlan(fd: FormData) {
  const supabase = await createClient();
  const { data: p } = await supabase.from("lesson_plans").select("*").eq("id", String(fd.get("id"))).single();
  if (!p) return;
  const { id: _id, created_at: _c, updated_at: _u, ...rest } = p;
  void _id; void _c; void _u;
  const { data } = await supabase.from("lesson_plans").insert({ ...rest, title: `${p.title} (cópia)` }).select("id").single();
  revalidatePath("/app/planejador");
  if (data) redirect(`/app/planejador/${data.id}`);
}

export async function deletePlan(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("lesson_plans").delete().eq("id", String(fd.get("id")));
  revalidatePath("/app/planejador");
  redirect("/app/planejador");
}
