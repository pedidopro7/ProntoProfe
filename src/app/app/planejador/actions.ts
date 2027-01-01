"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { gate, limitMessage, lockedMessage } from "@/lib/access";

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
  if (p.data.start_date && p.data.end_date && p.data.end_date < p.data.start_date) return { error: "O término não pode ser antes do início. Confira as datas." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { id, ...values } = p.data;
  const linked = fd.getAll("linked_material_ids").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 50);
  const row = { ...values, linked_material_ids: linked, user_id: user.id };
  const res = id
    ? await supabase.from("lesson_plans").update(row).eq("id", id).select("id").single()
    : await supabase.from("lesson_plans").insert(row).select("id").single();
  if (res.error) return { error: limitMessage(res.error) ?? "Não foi possível salvar. Tente novamente." };
  revalidatePath("/app/planejador");
  redirect(`/app/planejador/${res.data.id}?salvo=1`);
}

export async function duplicatePlan(fd: FormData) {
  const supabase = await createClient();
  const { data: p } = await supabase.from("lesson_plans").select("*").eq("id", String(fd.get("id"))).single();
  if (!p) return;
  const { id: _id, created_at: _c, updated_at: _u, ...rest } = p;
  void _id; void _c; void _u;
  const { data, error } = await supabase.from("lesson_plans").insert({ ...rest, title: `${p.title} (cópia)` }).select("id").single();
  if (error) redirect(`/app/planejador/${p.id}?erro=${encodeURIComponent(limitMessage(error) ?? "Não foi possível duplicar.")}`);
  revalidatePath("/app/planejador");
  if (data) redirect(`/app/planejador/${data.id}`);
}

export async function deletePlan(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("lesson_plans").delete().eq("id", String(fd.get("id")));
  revalidatePath("/app/planejador");
  redirect("/app/planejador");
}

const WEEKDAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"];

/** Monta um planejamento semanal em 1 clique, distribuindo materiais autorizados do acervo pelos dias. */
export async function buildWeek(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const grade_id = String(fd.get("grade_id") ?? "");
  const subject_id = String(fd.get("subject_id") ?? "") || null;
  const theme = String(fd.get("theme") ?? "").trim().slice(0, 120) || null;
  const start = String(fd.get("start_date") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(grade_id) || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return { error: "Escolha o ano e a data de início." };
  if (!(await gate(supabase, "planner.week_builder")).allowed) return { error: lockedMessage("planner.week_builder") };

  // segunda-feira da semana escolhida
  const d = new Date(start + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 5 }, (_, i) => { const x = new Date(d); x.setUTCDate(d.getUTCDate() + i); return x; });
  const month = days[0].getUTCMonth() + 1;

  const base = () => {
    let q = supabase.from("materials").select("id,title,kind,reference_month,subject:subjects(name)").eq("status", "published").eq("grade_id", grade_id)
      .or("code.is.null,code.not.like.*-MAI"); // a mesma folha em maiúscula não ocupa outro dia da semana
    if (subject_id) q = q.eq("subject_id", subject_id);
    return q;
  };
  type M = { id: string; title: string; kind: string; reference_month: number | null; subject: { name: string } | null };
  let mats: M[] = [];
  if (theme) {
    const terms = theme.split(/\s+/).filter((w) => w.length > 2).join(" or ");
    const { data } = await base().textSearch("search", terms || theme, { type: "websearch", config: "portuguese" }).limit(5);
    mats = (data ?? []) as unknown as M[];
  }
  if (mats.length < 5) {
    // primeiro o que serve para o mês (do mês ou sem mês definido); só depois os outros meses
    const { data: now } = await base().or(`reference_month.eq.${month},reference_month.is.null`).order("code", { ascending: true, nullsFirst: false }).limit(300);
    let pool = (now ?? []) as unknown as M[];
    if (pool.length < 5) {
      const { data } = await base().order("published_at", { ascending: false }).limit(20);
      pool = [...pool, ...((data ?? []) as unknown as M[]).filter((m) => !pool.some((x) => x.id === m.id))
        .sort((a, b) => Math.abs((a.reference_month ?? month) - month) - Math.abs((b.reference_month ?? month) - month))];
    }
    // alterna as disciplinas: a semana não fica com cinco atividades da mesma matéria
    const seen = new Map<string, number>();
    const extra = pool.filter((m) => !mats.some((x) => x.id === m.id)).map((m) => {
      const k = m.subject?.name ?? ""; const turn = seen.get(k) ?? 0; seen.set(k, turn + 1); return { m, turn };
    }).sort((a, b) => a.turn - b.turn).map((x) => x.m);
    mats = [...mats, ...extra].slice(0, 5);
  }

  const fmt = (x: Date) => x.toISOString().slice(8, 10) + "/" + x.toISOString().slice(5, 7);
  const lines = days.map((day, i) => {
    const m = mats[i];
    return `${WEEKDAYS[i]} (${fmt(day)}): ${m ? `${m.title}${m.subject ? ` — ${m.subject.name}` : ""}` : "Retomada e consolidação do que foi trabalhado na semana"}`;
  });
  const { data: g } = await supabase.from("grades").select("name").eq("id", grade_id).single();
  const { data, error } = await supabase.from("lesson_plans").insert({
    user_id: user.id, plan_type: "weekly", grade_id, subject_id,
    title: `Semana de ${fmt(days[0])} a ${fmt(days[4])}${theme ? ` — ${theme}` : ""}`,
    theme, start_date: days[0].toISOString().slice(0, 10), end_date: days[4].toISOString().slice(0, 10),
    lesson_count: 5, content: lines.join("\n"),
    methodology: "Abertura com roda de conversa, aplicação da atividade do dia e socialização ao final.",
    resources: mats.length ? "Materiais do ProntoProfe vinculados a este planejamento." : null,
    notes: mats.length ? null : `Ainda não há materiais publicados para ${g?.name ?? "este ano"} com esses filtros — complete os dias manualmente.`,
    linked_material_ids: mats.map((m) => m.id),
  }).select("id").single();
  if (error) return { error: limitMessage(error) ?? "Não foi possível montar a semana." };
  revalidatePath("/app/planejador");
  redirect(`/app/planejador/${data.id}?salvo=1`);
}
