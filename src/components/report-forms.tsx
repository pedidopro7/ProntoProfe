"use client";
import { useActionState } from "react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { createReport, saveReportBody } from "@/app/app/relatorios/actions";
import { REPORT_TYPES } from "@/lib/constants";

export function NewReportForm() {
  const [state, action, pending] = useActionState(createReport, undefined);
  return (
    <form action={action} className="space-y-5">
      <Alert tone="info">Proteja a privacidade das crianças: identifique o(a) estudante apenas por <b>iniciais ou um código</b>. O ProntoProfe organiza somente o que você escrever — nada é inventado.</Alert>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo de documento" className="sm:col-span-2"><Select name="report_type" required>{REPORT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Identificação do(a) estudante" hint="Ex.: M.A.S. ou Aluno 07 (deixe vazio no relatório coletivo)"><Input name="studentIdentifier" maxLength={40} /></Field>
        <Field label="Turma"><Input name="className" maxLength={40} /></Field>
        <Field label="Período" className="sm:col-span-2" hint="Ex.: 1º bimestre de 2027"><Input name="period" maxLength={60} /></Field>
      </div>
      {[
        ["context", "Contexto (opcional)", "Como foi o período, projetos trabalhados..."],
        ["advances", "Avanços observados", "O que o(a) estudante já consegue fazer"],
        ["difficulties", "Aspectos em desenvolvimento", "O que ainda precisa ser consolidado"],
        ["participation", "Participação e envolvimento", ""],
        ["socialDevelopment", "Convivência e desenvolvimento socioemocional", ""],
        ["interventions", "Intervenções realizadas", ""],
        ["nextSteps", "Encaminhamentos e próximos passos", ""],
        ["familyNotes", "Orientações à família (opcional)", ""],
      ].map(([n, l, p]) => <Field key={n} label={l}><Textarea name={n} placeholder={p} className="min-h-20" /></Field>)}
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button disabled={pending}>{pending ? "Organizando..." : "Organizar documento"}</Button>
    </form>
  );
}

export function ReportEditor({ id, title, body, reviewed }: { id: string; title: string; body: string; reviewed: boolean }) {
  const [state, action, pending] = useActionState(saveReportBody, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Título"><Input name="title" defaultValue={title} /></Field>
      <Field label="Documento" hint="Edite livremente. Toda alteração exige nova revisão antes de exportar."><Textarea name="body" defaultValue={body} className="min-h-96 font-[inherit]" /></Field>
      <label className="flex items-start gap-3 rounded-xl bg-orange-soft p-4 text-sm">
        <input type="checkbox" name="reviewed" defaultChecked={reviewed} className="mt-0.5 h-5 w-5 accent-[#FF7A00]" />
        <span><b className="text-navy">Revisei este documento.</b> Confirmo que as informações refletem minhas observações e não contêm diagnósticos clínicos ou dados desnecessários sobre a criança.</span>
      </label>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">{state.ok}</Alert>}
      <Button disabled={pending}>{pending ? "Salvando..." : "Salvar"}</Button>
    </form>
  );
}
