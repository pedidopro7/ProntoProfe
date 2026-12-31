"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { composeReport, clinicalTermsFound, type ReportInputs, type TextKey } from "@/lib/report-composer";
import { REPORT_TYPES } from "@/lib/constants";
import { gate, limitMessage, lockedMessage } from "@/lib/access";

const FIELDS: TextKey[] = ["studentIdentifier", "className", "period", "context", "advances", "difficulties", "participation", "socialDevelopment", "interventions", "nextSteps", "familyNotes"];

export async function createReport(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const type = REPORT_TYPES.find(([k]) => k === fd.get("report_type"));
  if (!type) return { error: "Escolha o tipo de relatório." };
  const inputs = readInputs(fd);
  if (inputs.studentIdentifier && inputs.studentIdentifier.length > 40) return { error: "Use apenas iniciais ou um código para identificar o(a) estudante." };
  if (!Object.keys(inputs).some((k) => !["studentIdentifier", "className", "period"].includes(k))) return { error: "Escreva ao menos uma observação." };
  const collective = type[0] === "coletivo";
  const body = composeReport(type[1], inputs, collective);
  const retention = new Date(); retention.setFullYear(retention.getFullYear() + 2);
  const { data, error } = await supabase.from("reports").insert({
    user_id: user.id, report_type: type[0], title: `${type[1]}${inputs.studentIdentifier ? ` — ${inputs.studentIdentifier}` : ""}${inputs.period ? ` (${inputs.period})` : ""}`.slice(0, 160),
    student_identifier: inputs.studentIdentifier ?? null, class_name: inputs.className ?? null, period: inputs.period ?? null,
    inputs, body, retention_until: retention.toISOString().slice(0, 10),
  }).select("id").single();
  if (error) return { error: limitMessage(error) ?? "Não foi possível salvar." };
  revalidatePath("/app/relatorios");
  redirect(`/app/relatorios/${data.id}${clinicalTermsFound(inputs) ? "?aviso=clinico" : ""}`);
}

export async function saveReportBody(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string; reviewed?: boolean }> {
  const supabase = await createClient();
  const id = String(fd.get("id"));
  const body = String(fd.get("body") ?? "").slice(0, 30000);
  const reviewed = fd.get("reviewed") === "on";
  const { error } = await supabase.from("reports").update({ body, title: String(fd.get("title") ?? "").slice(0, 160) || "Relatório", reviewed_at: reviewed ? new Date().toISOString() : null }).eq("id", id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath(`/app/relatorios/${id}`);
  return { reviewed, ok: reviewed ? "Salvo e marcado como revisado. Você já pode imprimir ou exportar." : "Rascunho salvo. Revise o texto e marque como revisado para exportar." };
}

export async function duplicateReport(fd: FormData) {
  const supabase = await createClient();
  const { data: r } = await supabase.from("reports").select("*").eq("id", String(fd.get("id"))).single();
  if (!r) return;
  const { data, error } = await supabase.from("reports").insert({
    user_id: r.user_id, report_type: r.report_type, title: `${r.title} (cópia)`, class_name: r.class_name, period: r.period,
    inputs: { ...r.inputs, studentIdentifier: undefined }, student_identifier: null, body: r.body, retention_until: r.retention_until,
  }).select("id").single();
  if (error) redirect(`/app/relatorios/${r.id}?erro=${encodeURIComponent(limitMessage(error) ?? "Não foi possível duplicar.")}`);
  revalidatePath("/app/relatorios");
  if (data) redirect(`/app/relatorios/${data.id}`);
}

export async function deleteReport(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("reports").delete().eq("id", String(fd.get("id")));
  revalidatePath("/app/relatorios");
  redirect("/app/relatorios");
}

function readInputs(fd: FormData): ReportInputs {
  const inputs: ReportInputs = {};
  for (const f of FIELDS) {
    const v = String(fd.get(f) ?? "").trim().slice(0, 4000);
    if (v) inputs[f] = v;
  }
  return inputs;
}

/** Atualiza as observações e recompõe o documento (exige nova revisão). Opcionalmente segue para o próximo aluno do lote. */
export async function updateReportInputs(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const id = String(fd.get("id"));
  const { data: r } = await supabase.from("reports").select("report_type,inputs").eq("id", id).single();
  if (!r) return { error: "Relatório não encontrado." };
  const type = REPORT_TYPES.find(([k]) => k === r.report_type) ?? REPORT_TYPES[0];
  const keep = { batch: r.inputs?.batch, order: r.inputs?.order };
  const inputs = { ...readInputs(fd), ...keep };
  if (inputs.studentIdentifier && inputs.studentIdentifier.length > 40) return { error: "Use apenas iniciais ou um código." };
  const body = composeReport(type[1], inputs, type[0] === "coletivo");
  const { error } = await supabase.from("reports").update({
    inputs, body, reviewed_at: null, student_identifier: inputs.studentIdentifier ?? null, class_name: inputs.className ?? null, period: inputs.period ?? null,
    title: `${type[1]}${inputs.studentIdentifier ? ` — ${inputs.studentIdentifier}` : ""}${inputs.period ? ` (${inputs.period})` : ""}`.slice(0, 160),
  }).eq("id", id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/app/relatorios");
  const next = String(fd.get("go_next") ?? "");
  if (/^[0-9a-f-]{36}$/.test(next)) redirect(`/app/relatorios/${next}?aba=observacoes`);
  const warn = clinicalTermsFound(inputs) ? "&aviso=clinico" : "";
  redirect(`/app/relatorios/${id}?aba=documento&salvo=1${warn}`);
}

/** Cria um relatório por estudante (identificação mínima) para preencher em sequência. */
export async function createClassBatch(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const type = REPORT_TYPES.find(([k]) => k === fd.get("report_type") && k !== "coletivo");
  if (!type) return { error: "Escolha um tipo de relatório individual." };
  if (!(await gate(supabase, "reports.class_batch")).allowed) return { error: lockedMessage("reports.class_batch") };
  const ids = String(fd.get("students") ?? "").split(/\n|;/).map((s) => s.trim()).filter(Boolean);
  if (!ids.length) return { error: "Informe ao menos um estudante (um por linha)." };
  if (ids.length > 45) return { error: "Máximo de 45 estudantes por lote." };
  if (ids.some((s) => s.length > 40)) return { error: "Use apenas iniciais ou códigos (até 40 caracteres)." };
  if (new Set(ids).size !== ids.length) return { error: "Há identificações repetidas na lista." };
  const className = String(fd.get("className") ?? "").trim().slice(0, 40) || undefined;
  const period = String(fd.get("period") ?? "").trim().slice(0, 60) || undefined;
  const context = String(fd.get("context") ?? "").trim().slice(0, 4000) || undefined;
  const batch = crypto.randomUUID();
  const retention = new Date(); retention.setFullYear(retention.getFullYear() + 2);
  const rows = ids.map((sid, order) => {
    const inputs = { studentIdentifier: sid, className, period, context, batch, order };
    return {
      user_id: user.id, report_type: type[0], inputs, body: composeReport(type[1], inputs),
      title: `${type[1]} — ${sid}${period ? ` (${period})` : ""}`.slice(0, 160),
      student_identifier: sid, class_name: className ?? null, period: period ?? null, retention_until: retention.toISOString().slice(0, 10),
    };
  });
  const { data, error } = await supabase.from("reports").insert(rows).select("id,inputs");
  if (error || !data?.length) return { error: limitMessage(error) ?? "Não foi possível criar os relatórios." };
  const first = data.sort((a, b) => (a.inputs.order ?? 0) - (b.inputs.order ?? 0))[0];
  revalidatePath("/app/relatorios");
  redirect(`/app/relatorios/${first.id}?aba=observacoes`);
}
