"use client";
import { useRef, useState } from "react";
import { Alert, Button, ButtonLink, Disclosure, Field, Input, Select, Textarea } from "@/components/ui";
import { useKeepForm } from "@/components/ui/client";
import { createReport, saveReportBody, updateReportInputs, createClassBatch } from "@/app/app/relatorios/actions";
import { REPORT_TYPES } from "@/lib/constants";
import { phrasesFor, type PhraseField } from "@/lib/report-phrases";
import { cn } from "@/lib/cn";
import { MessageSquarePlus, Check, ArrowRight, Printer } from "lucide-react";

const FIELDS: [string, string, string][] = [
  ["context", "Contexto (opcional)", "Como foi o período, projetos trabalhados..."],
  ["advances", "Avanços observados", "O que o(a) estudante já consegue fazer"],
  ["difficulties", "Aspectos em desenvolvimento", "O que ainda precisa ser consolidado"],
  ["participation", "Participação e envolvimento", ""],
  ["socialDevelopment", "Convivência e desenvolvimento socioemocional", ""],
  ["interventions", "Intervenções realizadas", ""],
  ["nextSteps", "Encaminhamentos e próximos passos", ""],
  ["familyNotes", "Orientações à família (opcional)", ""],
];

/** O essencial de um relatório; os demais campos ficam recolhidos e continuam indo para o documento. */
const MAIN = ["advances", "difficulties", "participation", "nextSteps"];

/** Campo de observação com banco de frases: um toque adiciona a frase; o texto continua 100% editável. */
function ObservationField({ name, label, placeholder, initial }: { name: string; label: string; placeholder: string; initial?: string }) {
  const [value, setValue] = useState(initial ?? "");
  const [open, setOpen] = useState(false);
  const groups = name === "context" ? [] : phrasesFor(name as PhraseField);
  const add = (p: string) => setValue((v) => (v.trim() ? `${v.trim()}\n${p}` : p));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={`f-${name}`} className="text-sm font-semibold text-navy">{label}</label>
        {groups.length > 0 && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
            className={cn("inline-flex shrink-0 items-center gap-1.5 min-h-11 rounded-xl px-3 text-sm font-bold transition lg:min-h-9", open ? "bg-navy text-white" : "bg-orange-soft text-orange-700 hover:bg-orange-100")}>
            <MessageSquarePlus className="h-3.5 w-3.5" />{open ? "Fechar frases" : "Frases prontas"}
          </button>
        )}
      </div>
      {open && (
        <div className="max-h-80 space-y-3 overflow-y-auto rounded-xl border border-orange-100 bg-orange-soft/40 p-3 fade-in">
          <p className="text-xs text-muted">Toque nas frases que correspondem ao que você observou. Depois ajuste o texto como quiser.</p>
          {groups.map((g) => (
            <div key={g.axis}>
              <p className="mb-1.5 text-xs font-black uppercase tracking-wider text-navy">{g.axis}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.phrases.map((p) => {
                  const used = value.includes(p);
                  return (
                    <button key={p} type="button" disabled={used} onClick={() => add(p)}
                      className={cn("min-h-11 rounded-2xl border px-3 py-2 text-left text-sm transition", used ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-line bg-white text-ink hover:border-orange hover:text-navy")}>
                      {used && <Check className="mr-1 inline h-3.5 w-3.5" />}{p}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      <Textarea id={`f-${name}`} name={name} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="min-h-20" />
    </div>
  );
}

function ObservationFields({ initial = {} }: { initial?: Record<string, string | undefined> }) {
  const show = (main: boolean) => FIELDS.filter(([n]) => MAIN.includes(n) === main).map(([n, l, p]) => <ObservationField key={n} name={n} label={l} placeholder={p} initial={initial[n]} />);
  const filled = FIELDS.filter(([n]) => !MAIN.includes(n) && initial[n]).length;
  return (
    <div className="space-y-5">
      {show(true)}
      <Disclosure title="Mais campos (opcional)" hint={filled ? `Contexto, convivência, intervenções, família · ${filled} já ${filled === 1 ? "preenchido" : "preenchidos"}` : "Contexto, convivência, intervenções, orientações à família"}>
        <div className="space-y-5">{show(false)}</div>
      </Disclosure>
    </div>
  );
}

const PRIVACY = <Alert tone="info">Proteja a privacidade das crianças: identifique o(a) estudante apenas por <b>iniciais ou um código</b>. O ProntoProfe organiza somente o que você escrever — nada é inventado.</Alert>;

export function NewReportForm({ model }: { model?: { report_type: string; period: string; context: string } }) {
  const { state, pending, form } = useKeepForm(createReport);
  return (
    <form {...form} className="space-y-5">
      {PRIVACY}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo de documento" className="sm:col-span-2"><Select name="report_type" defaultValue={model?.report_type} required>{REPORT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Identificação do(a) estudante" hint="Ex.: M.A.S. ou Aluno 07 (deixe vazio no relatório coletivo)"><Input name="studentIdentifier" maxLength={40} /></Field>
        <Field label="Turma"><Input name="className" maxLength={40} /></Field>
        <Field label="Período" className="sm:col-span-2" hint="Ex.: 1º bimestre de 2027"><Input name="period" maxLength={60} defaultValue={model?.period} /></Field>
      </div>
      <ObservationFields initial={{ context: model?.context }} />
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button size="lg" className="w-full sm:w-auto" disabled={pending}>{pending ? "Organizando..." : "Organizar documento"}</Button>
    </form>
  );
}

/** Edição das observações de um relatório existente (inclui navegação do lote da turma). */
export function ObservationsEditor({ id, inputs, nextId, position }: {
  id: string; inputs: Record<string, string | undefined>; nextId?: string | null; position?: { n: number; total: number } | null;
}) {
  const { state, pending, form } = useKeepForm(updateReportInputs);
  const goNext = useRef<HTMLInputElement>(null);
  return (
    <form {...form} className="space-y-5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="go_next" ref={goNext} defaultValue="" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Estudante"><Input name="studentIdentifier" defaultValue={inputs.studentIdentifier} maxLength={40} /></Field>
        <Field label="Turma"><Input name="className" defaultValue={inputs.className} maxLength={40} /></Field>
        <Field label="Período"><Input name="period" defaultValue={inputs.period} maxLength={60} /></Field>
      </div>
      <ObservationFields key={id} initial={inputs} />
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <div className="sticky bottom-20 z-10 flex flex-wrap gap-2 rounded-2xl border border-line bg-white/95 p-3 shadow-[var(--shadow-soft)] backdrop-blur lg:bottom-4 [&>button]:flex-1 sm:[&>button]:flex-none">
        <Button variant={nextId ? "secondary" : "primary"} disabled={pending} onClick={() => { if (goNext.current) goNext.current.value = ""; }}>{pending ? "Salvando..." : "Salvar e ver documento"}</Button>
        {nextId && <Button disabled={pending} onClick={() => { if (goNext.current) goNext.current.value = nextId; }}>Salvar e ir para o próximo <ArrowRight className="h-4 w-4" /></Button>}
        {position && <span className="w-full text-center text-sm font-semibold text-muted sm:ml-auto sm:w-auto sm:self-center">Estudante {position.n} de {position.total}</span>}
      </div>
    </form>
  );
}

export function ClassBatchForm({ model }: { model?: { report_type: string; period: string; context: string } }) {
  const { state, pending, form } = useKeepForm(createClassBatch);
  return (
    <form {...form} className="space-y-5">
      {PRIVACY}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo de documento"><Select name="report_type" defaultValue={model?.report_type ?? "bimestral"}>{REPORT_TYPES.filter(([k]) => k !== "coletivo").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Turma"><Input name="className" maxLength={40} placeholder="Ex.: 2º A" /></Field>
        <Field label="Período" className="sm:col-span-2"><Input name="period" maxLength={60} defaultValue={model?.period} placeholder="Ex.: 1º bimestre de 2027" /></Field>
        <Field label="Contexto comum a todos (opcional)" className="sm:col-span-2"><Textarea name="context" defaultValue={model?.context} className="min-h-20" /></Field>
        <Field label="Estudantes (um por linha)" className="sm:col-span-2" hint="Use iniciais ou números (ex.: A.B.C. ou Aluno 07). Máximo de 45.">
          <Textarea name="students" required className="min-h-40 font-mono text-sm" placeholder={"A.B.C.\nD.E.F.\nAluno 03"} />
        </Field>
      </div>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button size="lg" className="w-full sm:w-auto" disabled={pending}>{pending ? "Preparando..." : "Começar pelo primeiro estudante"}</Button>
    </form>
  );
}

export function ReportEditor({ id, title, body, reviewed }: { id: string; title: string; body: string; reviewed: boolean }) {
  const { state, pending, form } = useKeepForm(saveReportBody);
  return (
    <form {...form} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Título"><Input name="title" defaultValue={title} /></Field>
      <Field label="Documento" hint="Edite livremente. Toda alteração exige nova revisão antes de exportar."><Textarea name="body" defaultValue={body} className="min-h-96 font-[inherit]" /></Field>
      <label className="flex items-start gap-3 rounded-xl bg-orange-soft p-4 text-sm">
        <input type="checkbox" name="reviewed" defaultChecked={reviewed} className="mt-0.5 h-5 w-5 shrink-0 accent-[#FF7A00]" />
        <span><b className="text-navy">Revisei este documento.</b> Confirmo que as informações refletem minhas observações e não contêm diagnósticos clínicos ou dados desnecessários sobre a criança.</span>
      </label>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">{state.ok}</Alert>}
      {state?.ok && state.reviewed && <ButtonLink href={`/app/relatorios/${id}/imprimir`} className="w-full sm:w-auto"><Printer className="h-4 w-4" />Imprimir / PDF</ButtonLink>}
      <Button size="lg" className="w-full sm:w-auto" disabled={pending}>{pending ? "Salvando..." : "Salvar"}</Button>
    </form>
  );
}
