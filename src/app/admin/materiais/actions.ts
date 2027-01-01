"use server";
import { createHash } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { scheduleISO, slugify } from "@/lib/format";
import { REVIEW_CRITERIA } from "@/lib/constants";

const n = (min: number, max: number) => z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(min).max(max).nullable());
const schema = z.object({
  kind: z.enum(["activity", "assessment", "game"]),
  network_id: z.string().uuid(), grade_id: z.string().uuid(), subject_id: z.string().uuid(),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(3000).optional(), theme: z.string().trim().max(200).optional(), category: z.string().trim().max(60).optional(), holiday: z.string().trim().max(40).optional(),
  instructions: z.string().trim().max(5000).optional(),
  reference_month: n(1, 12), school_year: n(2020, 2100), difficulty: n(1, 3), page_count: n(1, 500), estimated_minutes: n(1, 600),
});

const FUTURE_DAY = "Escolha um dia a partir de amanhã para agendar a publicação.";

async function staff() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { data: p } = await supabase.from("profiles").select("role,suspended_at").eq("id", user.id).single();
  if (!p || p.suspended_at || p.role === "teacher") throw new Error("Acesso negado.");
  return { supabase, userId: user.id };
}

export async function saveMaterial(_: unknown, fd: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(fd.entries()));
  if (!parsed.success) return { error: `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}` };
  const { supabase, userId } = await staff();
  const id = String(fd.get("id") ?? "");
  const flags = { has_answer_key: fd.get("has_answer_key") === "on", has_bw_version: fd.get("has_bw_version") === "on", has_coloring_version: fd.get("has_coloring_version") === "on", is_free_sample: fd.get("is_free_sample") === "on", is_demo: fd.get("is_demo") === "on" };
  const values = { ...parsed.data, ...flags, description: parsed.data.description || null, theme: parsed.data.theme || null, category: parsed.data.category || null, holiday: parsed.data.holiday || null, instructions: parsed.data.instructions || null, updated_by: userId };
  if (id) {
    const { error } = await supabase.from("materials").update(values).eq("id", id);
    if (error) return { error: error.message };
    revalidatePath(`/admin/materiais/${id}`);
    return { ok: "Alterações salvas." };
  }
  const slug = `${slugify(parsed.data.title)}-${Math.random().toString(36).slice(2, 6)}`;
  const { data, error } = await supabase.from("materials").insert({ ...values, slug, status: "draft", created_by: userId }).select("id").single();
  if (error) return { error: error.message };
  await supabase.from("material_status_history").insert({ material_id: data.id, to_status: "draft", changed_by: userId, note: "Criado" }).then(() => null, () => null);
  redirect(`/admin/materiais/${data.id}?criado=1`);
}

export async function changeStatus(fd: FormData) {
  const { supabase } = await staff();
  const id = String(fd.get("id"));
  const day = String(fd.get("scheduled_for") ?? ""), scheduled = scheduleISO(day);
  if (fd.get("status") === "scheduled" && !scheduled) redirect(`/admin/materiais/${id}?erro=${encodeURIComponent(FUTURE_DAY)}`);
  const { error } = await supabase.rpc("set_material_status", {
    p_material: id, p_status: String(fd.get("status")), p_note: String(fd.get("note") ?? "") || null,
    p_scheduled: scheduled,
  });
  revalidatePath(`/admin/materiais/${id}`);
  redirect(`/admin/materiais/${id}${error ? `?erro=${encodeURIComponent(error.message)}` : "?ok=status"}`);
}

const fileSchema = z.object({
  materialId: z.string().uuid(), role: z.enum(["main", "main_bw", "coloring", "answer_key"]),
  bucket: z.literal("materials-private"), path: z.string().regex(/^[0-9a-f-]{36}\/[\w.-]{1,120}$/), size: z.number().int().min(1).max(60 * 1024 * 1024),
});

export async function registerFile(raw: { materialId: string; role: string; bucket: string; path: string; size: number }) {
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success || !parsed.data.path.startsWith(parsed.data.materialId + "/")) return { error: "Arquivo inválido." };
  const input = parsed.data;
  const { supabase, userId } = await staff();
  const { data: prev } = await supabase.from("material_files").select("version").eq("material_id", input.materialId).eq("file_role", input.role).order("version", { ascending: false }).limit(1);
  const version = (prev?.[0]?.version ?? 0) + 1;
  await supabase.from("material_files").update({ is_current: false }).eq("material_id", input.materialId).eq("file_role", input.role);
  // impressão digital do PDF para detectar o mesmo arquivo enviado em materiais diferentes (migration 023)
  let sha: string | null = null;
  const dl = await supabase.storage.from(input.bucket).download(input.path);
  if (dl.data) sha = createHash("sha256").update(Buffer.from(await dl.data.arrayBuffer())).digest("hex");
  else console.error("[registerFile] não foi possível ler o arquivo para o hash", input.path, dl.error?.message);
  const { error } = await supabase.from("material_files").insert({ material_id: input.materialId, file_role: input.role, storage_bucket: input.bucket, storage_path: input.path, version, size_bytes: input.size, uploaded_by: userId, content_sha256: sha });
  if (error) return { error: error.message };
  if (input.role === "main" && version > 1) {
    // substituição do PDF principal incrementa a versão do material
    const { data: m } = await supabase.from("materials").select("version").eq("id", input.materialId).single();
    await supabase.from("materials").update({ version: (m?.version ?? 1) + 1 }).eq("id", input.materialId);
  }
  if (input.role === "answer_key") await supabase.from("materials").update({ has_answer_key: true }).eq("id", input.materialId);
  if (input.role === "main_bw") await supabase.from("materials").update({ has_bw_version: true }).eq("id", input.materialId);
  if (input.role === "coloring") await supabase.from("materials").update({ has_coloring_version: true }).eq("id", input.materialId);
  revalidatePath(`/admin/materiais/${input.materialId}`);
  return { ok: true };
}

export async function duplicateMaterial(fd: FormData) {
  const { supabase, userId } = await staff();
  const { data: m } = await supabase.from("materials").select("*").eq("id", String(fd.get("id"))).single();
  if (!m) return;
  const { id: _i, search: _s, created_at: _c, updated_at: _u, published_at: _p, scheduled_for: _sf, archived_at: _a, status: _st, version: _v, slug, ...rest } = m;
  void _i; void _s; void _c; void _u; void _p; void _sf; void _a; void _st; void _v;
  const { data } = await supabase.from("materials").insert({ ...rest, title: `${m.title} (cópia)`, slug: `${slug}-c${Math.random().toString(36).slice(2, 5)}`, status: "draft", created_by: userId }).select("id").single();
  if (data) redirect(`/admin/materiais/${data.id}`);
}

export async function linkObjective(fd: FormData) {
  const { supabase } = await staff();
  const id = String(fd.get("material_id"));
  await supabase.from("material_objectives").upsert({ material_id: id, objective_id: String(fd.get("objective_id")), reviewed: fd.get("reviewed") === "on" });
  revalidatePath(`/admin/materiais/${id}`);
}

export async function unlinkObjective(fd: FormData) {
  const { supabase } = await staff();
  const id = String(fd.get("material_id"));
  await supabase.from("material_objectives").delete().eq("material_id", id).eq("objective_id", String(fd.get("objective_id")));
  revalidatePath(`/admin/materiais/${id}`);
}

export async function setCover(materialId: string, url: string | null, pages?: number) {
  const { supabase } = await staff();
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/material-previews/`;
  if (url && !url.startsWith(base)) return { error: "URL de capa inválida." };
  const patch: Record<string, unknown> = {};
  if (url) patch.cover_url = url;
  if (pages && pages > 0 && pages < 1000) patch.page_count = pages;
  if (!Object.keys(patch).length) return { ok: true };
  const { error } = await supabase.from("materials").update(patch).eq("id", materialId);
  if (error) return { error: error.message };
  revalidatePath(`/admin/materiais/${materialId}`);
  return { ok: true };
}

const quickSchema = schema.omit({ grade_id: true, title: true }).extend({
  title: z.string().trim().min(3, "Título muito curto").max(200),
  grade_ids: z.array(z.string().uuid()).min(1, "Escolha pelo menos um ano").max(5),
  is_free_sample: z.boolean().default(false),
});

/** Envio rápido: cria um material por ano escolar escolhido (o acesso do professor é por ano). */
export async function createQuickMaterials(input: z.input<typeof quickSchema>) {
  const parsed = quickSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const { supabase, userId } = await staff();
  const { grade_ids, is_free_sample, ...d } = parsed.data;
  const rows = grade_ids.map((grade_id) => ({
    ...d, grade_id, is_free_sample, description: d.description || null, theme: d.theme || null, category: d.category || null, holiday: d.holiday || null,
    instructions: d.instructions || null, slug: `${slugify(d.title)}-${Math.random().toString(36).slice(2, 6)}`,
    status: "draft" as const, created_by: userId, updated_by: userId,
  }));
  const { data, error } = await supabase.from("materials").insert(rows).select("id,grade_id");
  if (error) return { error: error.message } as const;
  await supabase.from("material_status_history").insert(data.map((m) => ({ material_id: m.id, to_status: "draft", changed_by: userId, note: "Criado (envio rápido)" })));
  return { ok: true, materials: data } as const;
}

type Review = { criteria: Record<string, boolean>; format?: string | null };

/** Publica (ou agenda). Se ainda não aprovado, registra antes a revisão pedagógica (checklist) — o banco
 *  recusa aprovar sem checklist completo e recusa publicar sem aprovação (review_material / set_material_status). */
export async function publishNow(materialId: string, scheduledFor?: string | null, review?: Review) {
  const { supabase } = await staff();
  const day = scheduledFor ? scheduleISO(scheduledFor) : null;
  if (scheduledFor && !day) return { error: FUTURE_DAY };
  const { data: m } = await supabase.from("materials").select("status").eq("id", materialId).single();
  if (m && !["approved", "scheduled", "published", "archived"].includes(m.status)) {
    if (!review) return { error: "Faça a revisão pedagógica (checklist) antes de publicar." };
    const { error } = await supabase.rpc("review_material", { p_material: materialId, p_decision: "approved", p_criteria: review.criteria, p_notes: null, p_format: review.format || null });
    if (error) return { error: error.message };
  }
  const { error } = await supabase.rpc("set_material_status", {
    p_material: materialId, p_status: scheduledFor ? "scheduled" : "published", p_note: null,
    p_scheduled: day,
  });
  if (error) return { error: error.message };
  revalidatePath(`/admin/materiais/${materialId}`);
  revalidatePath("/admin/materiais");
  revalidatePath("/admin/revisao");
  return { ok: true };
}

const reviewFields = (fd: FormData) => ({
  criteria: Object.fromEntries(REVIEW_CRITERIA.map(([k]) => [k, fd.get(`c_${k}`) === "on"])),
  format: String(fd.get("format") ?? "") || null,
});

/** Revisão pedagógica: aprovar (opcionalmente publicando) ou devolver para correção.
 *  Uma ação por botão: o valor do botão clicado não chega de forma confiável às server actions. */
export async function reviewApprove(fd: FormData) { await submitReview(fd, "approved"); }
export async function reviewApproveAndPublish(fd: FormData) { await submitReview(fd, "publish"); }
export async function reviewRequestChanges(fd: FormData) { await submitReview(fd, "changes_requested"); }

async function submitReview(fd: FormData, decision: "approved" | "publish" | "changes_requested") {
  const { supabase } = await staff();
  const id = z.string().uuid().parse(String(fd.get("id")));
  const backRaw = String(fd.get("back") ?? "");
  const back = /^\/admin\/[\w\-/?=&%.]*$/.test(backRaw) ? backRaw : `/admin/materiais/${id}`;
  const sep = back.includes("?") ? "&" : "?";
  const { criteria, format } = reviewFields(fd);
  let error: string | undefined;
  if (decision === "publish") {
    error = (await publishNow(id, null, { criteria, format })).error;
  } else {
    const r = await supabase.rpc("review_material", {
      p_material: id, p_decision: decision === "changes_requested" ? "changes_requested" : "approved",
      p_criteria: criteria, p_notes: String(fd.get("notes") ?? "") || null, p_format: format,
    });
    error = r.error?.message;
  }
  revalidatePath(`/admin/materiais/${id}`);
  revalidatePath("/admin/revisao");
  redirect(`${back}${sep}${error ? `erro=${encodeURIComponent(error)}` : `ok=${decision}`}#m-${id}`);
}

/** Envia para a fila de revisão pedagógica (qualquer perfil da equipe). */
export async function sendToReview(materialId: string) {
  const { supabase } = await staff();
  const { error } = await supabase.rpc("set_material_status", { p_material: materialId, p_status: "awaiting_review", p_note: "Enviado para revisão", p_scheduled: null });
  revalidatePath("/admin/revisao");
  return error ? { error: error.message } : { ok: true };
}

export async function publishFromForm(fd: FormData) {
  const id = String(fd.get("id"));
  const r = await publishNow(id);
  redirect(`/admin/materiais/${id}${r.error ? `?erro=${encodeURIComponent(r.error)}` : "?ok=status"}`);
}
