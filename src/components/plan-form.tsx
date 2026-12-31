"use client";
import { Alert, Disclosure, Field, Input, Select, Textarea } from "@/components/ui";
import { SubmitButton, useKeepForm } from "@/components/ui/client";
import { savePlan } from "@/app/app/planejador/actions";
import { PLAN_TYPES } from "@/lib/constants";

type Opt = { id: string; name: string };
export type PlanValues = Partial<Record<string, string | number | null | string[]>>;

export function PlanForm({ grades, subjects, initial, suggestions }: {
  grades: Opt[]; subjects: Opt[]; initial?: PlanValues; suggestions?: { id: string; title: string; kind: string }[];
}) {
  const { state, pending, form } = useKeepForm(savePlan);
  const v = (k: string) => (initial?.[k] ?? "") as string;
  const linked = (initial?.linked_material_ids as string[] | undefined) ?? [];
  return (
    <form {...form} className="space-y-5">
      {initial?.id && <input type="hidden" name="id" value={String(initial.id)} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Título" className="sm:col-span-2"><Input name="title" defaultValue={v("title")} required maxLength={160} placeholder="Ex.: Sistema de numeração — semana 2" /></Field>
        <Field label="Início"><Input type="date" name="start_date" defaultValue={v("start_date")} /></Field>
        <Field label="Término" hint="Deixe vazio se for um dia só."><Input type="date" name="end_date" defaultValue={v("end_date")} /></Field>
        <Field label="O que será trabalhado" className="sm:col-span-2"><Textarea name="content" defaultValue={v("content")} className="min-h-40" placeholder="Escreva em tópicos, do seu jeito." /></Field>
      </div>

      {suggestions && suggestions.length > 0 && (
        <Disclosure title="Atividades deste planejamento" hint={linked.length ? `${linked.length} ${linked.length === 1 ? "marcada" : "marcadas"}. Marque ou desmarque.` : "Marque as que vai usar."} open={!initial?.id}>
          <div className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((s) => (
              <label key={s.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2 has-checked:border-orange has-checked:bg-orange-soft/60">
                <input type="checkbox" name="linked_material_ids" value={s.id} defaultChecked={linked.includes(s.id)} className="h-5 w-5 shrink-0 accent-[#FF7A00]" />
                <span className="text-sm"><span className="font-semibold text-navy">{s.title}</span><span className="block text-xs text-muted">{s.kind}</span></span>
              </label>
            ))}
          </div>
        </Disclosure>
      )}
      {linked.filter((id) => !suggestions?.some((s) => s.id === id)).map((id) => <input key={id} type="hidden" name="linked_material_ids" value={id} />)}

      <Disclosure title="Mais detalhes" hint="Turma, disciplina, objetivos, metodologia, avaliação. Tudo opcional.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Turma" hint="Ex.: 2º A"><Input name="class_name" defaultValue={v("class_name")} /></Field>
          <Field label="Disciplina"><Select name="subject_id" defaultValue={v("subject_id")}><option value="">Várias / interdisciplinar</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Tipo de planejamento"><Select name="plan_type" defaultValue={v("plan_type") || "weekly"}>{Object.entries(PLAN_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          {grades.length > 1 || (v("grade_id") && v("grade_id") !== grades[0]?.id)
            ? <Field label="Ano escolar"><Select name="grade_id" defaultValue={v("grade_id") || grades[0]?.id}>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
            : <input type="hidden" name="grade_id" value={v("grade_id") || grades[0]?.id || ""} />}
          <Field label="Tema" className="sm:col-span-2"><Input name="theme" defaultValue={v("theme")} placeholder="Ex.: Meio ambiente, fábulas, dezenas..." /></Field>
          <Field label="Objetivos de aprendizagem" className="sm:col-span-2"><Textarea name="objectives" defaultValue={v("objectives")} /></Field>
          <Field label="Metodologia" className="sm:col-span-2"><Textarea name="methodology" defaultValue={v("methodology")} /></Field>
          <Field label="Recursos pedagógicos" className="sm:col-span-2"><Textarea name="resources" defaultValue={v("resources")} /></Field>
          <Field label="Avaliação" className="sm:col-span-2"><Textarea name="assessment" defaultValue={v("assessment")} /></Field>
          <Field label="Quantidade de aulas"><Input type="number" inputMode="numeric" min={0} name="lesson_count" defaultValue={v("lesson_count")} /></Field>
          <Field label="Duração de cada aula (min)"><Input type="number" inputMode="numeric" min={0} name="lesson_minutes" defaultValue={v("lesson_minutes")} /></Field>
          <Field label="Observações" className="sm:col-span-2"><Textarea name="notes" defaultValue={v("notes")} /></Field>
        </div>
      </Disclosure>

      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton size="lg" disabled={pending} className="w-full sm:w-auto">{pending ? "Salvando..." : "Salvar planejamento"}</SubmitButton>
    </form>
  );
}
