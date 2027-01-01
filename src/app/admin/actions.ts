"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Role = "admin" | "reviewer" | "editor";
const CONTENT: Role[] = ["admin", "reviewer", "editor"];

/** Autentica e confere o papel no servidor (a RLS continua valendo como segunda barreira). */
async function ctx(allowed: Role[] = ["admin"]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { data: p } = await supabase.from("profiles").select("role,suspended_at").eq("id", user.id).single();
  if (!p || p.suspended_at || !allowed.includes(p.role as Role)) throw new Error("Acesso negado para o seu perfil.");
  return { supabase, uid: user.id };
}
/** Trilha de auditoria (função no banco; antes os inserts eram recusados pela RLS em silêncio). */
async function audit(supabase: Awaited<ReturnType<typeof createClient>>, _uid: string, action: string, entity: string, entity_id: string, details: object = {}) {
  const { error } = await supabase.rpc("log_admin_action", { p_action: action, p_entity: entity, p_entity_id: entity_id, p_details: details });
  if (error) console.error("audit", action, error.message);
}
/** Falha do banco nunca passa por sucesso: interrompe antes da auditoria e mostra a tela de erro do painel. */
function must<T extends { error: { message: string } | null }>(r: T): T {
  if (r.error) { console.error("[admin]", r.error.message); throw new Error("Não foi possível salvar."); }
  return r;
}
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

// Uma ação por decisão: o valor do botão (submitter) não é repassado de forma confiável às server actions.
async function reviewGradeRequest(fd: FormData, approve: boolean) {
  const { supabase } = await ctx(CONTENT);
  const { error } = await supabase.rpc("review_grade_change", { p_request: s(fd, "id"), p_approve: approve, p_note: s(fd, "note") || null });
  if (error) redirect(`/admin/solicitacoes?erro=${encodeURIComponent(error.message.slice(0, 200))}`);
  revalidatePath("/admin/solicitacoes");
}
export async function approveGradeRequest(fd: FormData) { await reviewGradeRequest(fd, true); }
export async function rejectGradeRequest(fd: FormData) { await reviewGradeRequest(fd, false); }

export async function setSuspension(fd: FormData) {
  const { supabase, uid } = await ctx();
  const id = s(fd, "id"); const suspend = s(fd, "suspend") === "1";
  const reason = s(fd, "reason");
  if (suspend && reason.length < 5) throw new Error("Informe o motivo da suspensão.");
  must(await supabase.from("profiles").update({ suspended_at: suspend ? new Date().toISOString() : null, suspension_reason: suspend ? reason : null }).eq("id", id));
  must(await supabase.from("notifications").insert({ user_id: id, title: suspend ? "Conta suspensa temporariamente" : "Conta reativada", body: suspend ? `${reason} Você pode contestar pelo Atendimento.` : "Seu acesso foi restabelecido.", link: "/app/suporte", category: "account" }));
  await audit(supabase, uid, suspend ? "user.suspended" : "user.unsuspended", "profile", id, { reason });
  revalidatePath(`/admin/professores/${id}`);
}

export async function setRole(fd: FormData) {
  const { supabase, uid } = await ctx();
  const id = s(fd, "id"); const role = s(fd, "role");
  if (!["teacher", "editor", "reviewer", "admin"].includes(role)) return;
  const { error } = await supabase.from("profiles").update({ role }).eq("id", id); // RLS/trigger: só admin
  if (error) throw new Error(error.message);
  await audit(supabase, uid, "user.role_changed", "profile", id, { role });
  revalidatePath(`/admin/professores/${id}`);
}


export async function updateAlert(fd: FormData) {
  const { supabase, uid } = await ctx();
  must(await supabase.from("abuse_alerts").update({ status: s(fd, "status"), reviewed_by: uid }).eq("id", s(fd, "id")));
  await audit(supabase, uid, "abuse_alert.updated", "abuse_alert", s(fd, "id"), { status: s(fd, "status") });
  revalidatePath("/admin/alertas");
}

export async function savePlan(fd: FormData) {
  const { supabase, uid } = await ctx();
  const id = s(fd, "id");
  const row = {
    name: s(fd, "name"), description: s(fd, "description") || null, interval: s(fd, "interval") === "yearly" ? "yearly" : "monthly",
    price_cents: Math.round(Number(s(fd, "price").replace(",", ".")) * 100), max_grades: Number(s(fd, "max_grades")) === 2 ? 2 : 1,
    dual_position_addon_cents: Math.round(Number(s(fd, "addon").replace(",", ".") || 0) * 100), trial_days: Number(s(fd, "trial_days") || 0),
    is_active: fd.get("is_active") === "on", is_public: fd.get("is_public") === "on", sort_order: Number(s(fd, "sort_order") || 0),
    features: s(fd, "features").split("\n").map((x) => x.trim()).filter(Boolean),
  };
  if (!row.name || !Number.isFinite(row.price_cents) || row.price_cents < 0) throw new Error("Dados inválidos");
  if (id) must(await supabase.from("plans").update(row).eq("id", id));
  else must(await supabase.from("plans").insert({ ...row, slug: s(fd, "slug") || `plano-${Date.now()}` }));
  await audit(supabase, uid, id ? "plan.updated" : "plan.created", "plan", id || row.name, row);
  revalidatePath("/admin/planos");
}

export async function saveCoupon(fd: FormData) {
  const { supabase, uid } = await ctx();
  const code = s(fd, "code").toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new Error("Código inválido");
  const pct = s(fd, "percent_off"); const amt = s(fd, "amount_off");
  const planIds = fd.getAll("plan_ids").map(String).filter(Boolean);
  const fail = (m: string): never => redirect(`/admin/planos?erro=${encodeURIComponent(m)}`);
  if (Boolean(pct) === Boolean(amt)) fail("Informe o desconto em % ou em R$, apenas um dos dois.");
  const { error } = await supabase.from("coupons").upsert({
    code, description: s(fd, "description") || null, percent_off: pct ? Number(pct) : null, amount_off_cents: amt ? Math.round(Number(amt.replace(",", ".")) * 100) : null,
    duration_cycles: s(fd, "duration_cycles") ? Number(s(fd, "duration_cycles")) : null, max_redemptions: s(fd, "max_redemptions") ? Number(s(fd, "max_redemptions")) : null,
    max_per_user: s(fd, "max_per_user") ? Number(s(fd, "max_per_user")) : null, plan_ids: planIds.length ? planIds : null,
    // "válido até" inclui o dia inteiro, no horário de São Paulo
    valid_until: s(fd, "valid_until") ? `${s(fd, "valid_until")}T23:59:59-03:00` : null, is_active: fd.get("is_active") === "on",
  }, { onConflict: "code" });
  if (error) fail("Não foi possível salvar o cupom. Confira os valores.");
  await audit(supabase, uid, "coupon.saved", "coupon", code);
  revalidatePath("/admin/planos");
}

export async function replyTicket(fd: FormData) {
  const { supabase } = await ctx();
  const id = s(fd, "id");
  const { data: t } = must(await supabase.from("support_tickets").update({ admin_reply: s(fd, "reply") || null, status: s(fd, "status") }).eq("id", id).select("user_id,subject").single());
  if (t?.user_id && s(fd, "reply")) await supabase.from("notifications").insert({ user_id: t.user_id, title: "Resposta do atendimento", body: t.subject, link: "/app/suporte", category: "support" });
  revalidatePath("/admin/suporte");
}

export async function saveCalendarEvent(fd: FormData) {
  const { supabase } = await ctx(CONTENT);
  must(await supabase.from("calendar_events").insert({
    network_id: s(fd, "network_id") || null, title: s(fd, "title"), description: s(fd, "description") || null, event_type: s(fd, "event_type"),
    starts_on: s(fd, "starts_on"), ends_on: s(fd, "ends_on") || null, theme_tags: s(fd, "tags").split(",").map((x) => x.trim()).filter(Boolean),
    source_url: s(fd, "source_url") || null, verified: fd.get("verified") === "on", recurs_yearly: fd.get("recurs_yearly") === "on",
  }));
  revalidatePath("/admin/calendario");
}
export async function deleteCalendarEvent(fd: FormData) {
  const { supabase } = await ctx(CONTENT);
  must(await supabase.from("calendar_events").delete().eq("id", s(fd, "id")));
  revalidatePath("/admin/calendario");
}

export async function saveObjective(fd: FormData) {
  const { supabase } = await ctx(CONTENT);
  must(await supabase.from("learning_objectives").insert({
    curriculum_version_id: s(fd, "curriculum_version_id"), grade_id: s(fd, "grade_id"), subject_id: s(fd, "subject_id"),
    code: s(fd, "code") || null, description: s(fd, "description"), knowledge_object: s(fd, "knowledge_object") || null,
    axis: s(fd, "axis") || null, source_page: s(fd, "source_page") || null, verified: fd.get("verified") === "on",
  }));
  revalidatePath("/admin/curriculo");
}
export async function saveNetwork(fd: FormData) {
  const { supabase } = await ctx();
  must(await supabase.from("networks").insert({ slug: s(fd, "slug"), name: s(fd, "name"), short_name: s(fd, "short_name"), state: s(fd, "state") || null, is_commercially_available: false }));
  revalidatePath("/admin/curriculo");
}
export async function saveCurriculumVersion(fd: FormData) {
  const { supabase } = await ctx(CONTENT);
  must(await supabase.from("curriculum_versions").update({ version_label: s(fd, "version_label"), published_year: s(fd, "published_year") ? Number(s(fd, "published_year")) : null, source_url: s(fd, "source_url") || null }).eq("id", s(fd, "id")));
  revalidatePath("/admin/curriculo");
}

export async function broadcast(fd: FormData) {
  const { supabase, uid } = await ctx();
  must(await supabase.from("notifications").insert({ user_id: null, network_id: s(fd, "network_id") || null, title: s(fd, "title"), body: s(fd, "body") || null, link: s(fd, "link") || null, category: s(fd, "category") || "general" }));
  await audit(supabase, uid, "notification.broadcast", "notification", s(fd, "title"));
  revalidatePath("/admin/notificacoes");
}

export async function saveSetting(fd: FormData) {
  const { supabase, uid } = await ctx();
  const key = s(fd, "key");
  let value: unknown;
  try { value = JSON.parse(s(fd, "value")); } catch { redirect(`/admin/configuracoes?erro=${encodeURIComponent("JSON inválido em " + key)}`); }
  must(await supabase.from("app_settings").update({ value, updated_at: new Date().toISOString() }).eq("key", key));
  await audit(supabase, uid, "setting.updated", "app_settings", key, { value: value as object });
  revalidatePath("/admin/configuracoes");
}

/** Gratuito × assinante (app_settings.access). Limites: vazio = sem limite; 0 = só assinantes. */
export async function saveAccess(fd: FormData) {
  const { supabase, uid } = await ctx();
  const lim = (k: string) => {
    const v = s(fd, k);
    if (v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 1000) redirect(`/admin/configuracoes?erro=${encodeURIComponent("Limite inválido: use um número inteiro de 0 a 1000, ou deixe vazio para sem limite.")}`);
    return n;
  };
  const on = (k: string) => fd.get(k) === "on";
  const value = {
    planner: { free_per_month: lim("planner_limit"), week_builder_free: on("week_builder_free") },
    reports: { free_per_month: lim("reports_limit"), class_batch_free: on("class_batch_free") },
    calendar: { personal_events_free: on("personal_events_free") },
  };
  const { error } = await supabase.from("app_settings").update({ value, updated_at: new Date().toISOString() }).eq("key", "access");
  if (error) redirect(`/admin/configuracoes?erro=${encodeURIComponent("Não foi possível salvar o acesso.")}`);
  await audit(supabase, uid, "setting.updated", "app_settings", "access", { value });
  revalidatePath("/admin/configuracoes");
  redirect("/admin/configuracoes?ok=acesso#acesso");
}

/** Quantas atividades diferentes cada professor baixa por mês, e com quantos dias de antecedência as datas aparecem. Vazio = sem limite. */
export async function saveActivityRules(fd: FormData) {
  const { supabase, uid } = await ctx();
  const back = (q: string): never => redirect(`/admin/configuracoes?${q}`);
  const int = (k: string, min: number, max: number, empty: null | undefined) => {
    const v = s(fd, k), n = Number(v);
    if (v === "" && empty === null) return null;
    if (v === "" || !Number.isInteger(n) || n < min || n > max) back(`erro=${encodeURIComponent(`Use um número inteiro de ${min} a ${max}.`)}`);
    return n;
  };
  const limit = int("activities_per_month", 0, 1000, null), days = int("days_before", 1, 120, undefined);
  const { data } = await supabase.from("app_settings").select("value").eq("key", "downloads").single();
  if (!data) back("erro=" + encodeURIComponent("Não foi possível ler as regras atuais."));
  const now = new Date().toISOString();
  const r = await Promise.all([
    supabase.from("app_settings").update({ value: { ...(data!.value as object), activities_per_month: limit }, updated_at: now }).eq("key", "downloads"),
    supabase.from("app_settings").update({ value: { days_before: days }, updated_at: now }).eq("key", "holidays"),
  ]);
  if (r.some((x) => x.error)) back("erro=" + encodeURIComponent("Não foi possível salvar."));
  await audit(supabase, uid, "setting.updated", "app_settings", "downloads", { activities_per_month: limit, days_before: days });
  revalidatePath("/admin/configuracoes");
  back("ok=atividades#atividades");
}

/** Exceção de um professor: segue a regra geral, tem um número próprio ou fica sem limite. */
export async function setTeacherLimit(fd: FormData) {
  const { supabase, uid } = await ctx();
  const id = s(fd, "id"), mode = s(fd, "mode"), n = Number(s(fd, "limit"));
  if (mode === "own" && (!Number.isInteger(n) || n < 0 || n > 1000 || s(fd, "limit") === "")) redirect(`/admin/professores/${id}?erro=limite`);
  const { error } = mode === "default"
    ? await supabase.from("teacher_limits").delete().eq("user_id", id)
    : await supabase.from("teacher_limits").upsert({ user_id: id, activities_per_month: mode === "own" ? n : null, updated_by: uid, updated_at: new Date().toISOString() });
  if (error) redirect(`/admin/professores/${id}?erro=limite`);
  await audit(supabase, uid, "teacher.limit", "profiles", id, { mode, limit: mode === "own" ? n : null });
  revalidatePath(`/admin/professores/${id}`);
}
