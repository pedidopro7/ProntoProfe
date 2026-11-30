"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { composeReport, clinicalTermsFound, type ReportInputs } from "@/lib/report-composer";
import { REPORT_TYPES } from "@/lib/constants";

const FIELDS: (keyof ReportInputs)[] = ["studentIdentifier", "className", "period", "context", "advances", "difficulties", "participation", "socialDevelopment", "interventions", "nextSteps", "familyNotes"];

export async function createReport(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const type = REPORT_TYPES.find(([k]) => k === fd.get("report_type"));
  if (!type) return { error: "Escolha o tipo de relatório." };
  const inputs: ReportInputs = {};
  for (const f of FIELDS) {
    const v = String(fd.get(f) ?? "").trim().slice(0, 4000);
    if (v) inputs[f] = v;
  }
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
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/app/relatorios");
  redirect(`/app/relatorios/${data.id}${clinicalTermsFound(inputs) ? "?aviso=clinico" : ""}`);
}

export async function saveReportBody(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const id = String(fd.get("id"));
  const body = String(fd.get("body") ?? "").slice(0, 30000);
  const reviewed = fd.get("reviewed") === "on";
  const { error } = await supabase.from("reports").update({ body, title: String(fd.get("title") ?? "").slice(0, 160) || "Relatório", reviewed_at: reviewed ? new Date().toISOString() : null }).eq("id", id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath(`/app/relatorios/${id}`);
  return { ok: reviewed ? "Salvo e marcado como revisado. Você já pode imprimir ou exportar." : "Rascunho salvo. Revise o texto e marque como revisado para exportar." };
}

export async function duplicateReport(fd: FormData) {
  const supabase = await createClient();
  const { data: r } = await supabase.from("reports").select("*").eq("id", String(fd.get("id"))).single();
  if (!r) return;
  const { data } = await supabase.from("reports").insert({
    user_id: r.user_id, report_type: r.report_type, title: `${r.title} (cópia)`, class_name: r.class_name, period: r.period,
    inputs: { ...r.inputs, studentIdentifier: undefined }, student_identifier: null, body: r.body, retention_until: r.retention_until,
  }).select("id").single();
  revalidatePath("/app/relatorios");
  if (data) redirect(`/app/relatorios/${data.id}`);
}

export async function deleteReport(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("reports").delete().eq("id", String(fd.get("id")));
  revalidatePath("/app/relatorios");
  redirect("/app/relatorios");
}
