"use client";
import { useActionState, useState } from "react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { savePlan } from "@/app/app/planejador/actions";
import { PLAN_TYPES } from "@/lib/constants";

type Opt = { id: string; name: string };
export type PlanValues = Partial<Record<string, string | number | null | string[]>>;

export function PlanForm({ grades, subjects, initial, suggestions }: {
  grades: Opt[]; subjects: Opt[]; initial?: PlanValues; suggestions?: { id: string; title: string; kind: string }[];
}) {
  const [state, action, pending] = useActionState(savePlan, undefined);
  const [more, setMore] = useState(Boolean(initial?.id || initial?.methodology));
  const v = (k: string) => (initial?.[k] ?? "") as string;
  const linked = (initial?.linked_material_ids as string[] | undefined) ?? [];
  return (
    <form action={action} className="space-y-5">
      {initial?.id && <input type="hidden" name="id" value={String(initial.id)} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Título" className="sm:col-span-2"><Input name="title" defaultValue={v("title")} required placeholder="Ex.: Sistema de numeração — semana 2" /></Field>
        <Field label="Tipo de planejamento">
          <Select name="plan_type" defaultValue={v("plan_type") || "weekly"}>{Object.entries(PLAN_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        </Field>
        <Field label="Turma" hint="Opcional. Ex.: 2º A"><Input name="class_name" defaultValue={v("class_name")} /></Field>
        <Field label="Ano escolar"><Select name="grade_id" defaultValue={v("grade_id") || grades[0]?.id}>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
        <Field label="Disciplina"><Select name="subject_id" defaultValue={v("subject_id")}><option value="">Várias / interdisciplinar</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Início"><Input type="date" name="start_date" defaultValue={v("start_date")} /></Field>
        <Field label="Término"><Input type="date" name="end_date" defaultValue={v("end_date")} /></Field>
        <Field label="Tema" className="sm:col-span-2"><Input name="theme" defaultValue={v("theme")} placeholder="Ex.: Meio ambiente, fábulas, dezenas..." /></Field>
        <Field label="Conteúdo" className="sm:col-span-2"><Textarea name="content" defaultValue={v("content")} /></Field>
        <Field label="Objetivos de aprendizagem" className="sm:col-span-2"><Textarea name="objectives" defaultValue={v("objectives")} /></Field>
      </div>

      {!more && <button type="button" onClick={() => setMore(true)} className="text-sm font-semibold text-navy underline underline-offset-4">+ Metodologia, recursos e avaliação (opcional)</button>}
      {more && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quantidade de aulas"><Input type="number" min={0} name="lesson_count" defaultValue={v("lesson_count")} /></Field>
          <Field label="Duração de cada aula (min)"><Input type="number" min={0} name="lesson_minutes" defaultValue={v("lesson_minutes")} /></Field>
          <Field label="Metodologia" className="sm:col-span-2"><Textarea name="methodology" defaultValue={v("methodology")} /></Field>
          <Field label="Recursos pedagógicos" className="sm:col-span-2"><Textarea name="resources" defaultValue={v("resources")} /></Field>
          <Field label="Avaliação" className="sm:col-span-2"><Textarea name="assessment" defaultValue={v("assessment")} /></Field>
          <Field label="Observações" className="sm:col-span-2"><Textarea name="notes" defaultValue={v("notes")} /></Field>
        </div>
      )}

      {suggestions && suggestions.length > 0 && (
        <fieldset className="rounded-2xl bg-orange-soft/60 p-4">
          <legend className="px-1 text-sm font-bold text-navy">Materiais do acervo para este planejamento</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {suggestions.map((s) => (
              <label key={s.id} className="flex items-start gap-2 rounded-xl bg-white p-3 text-sm">
                <input type="checkbox" name="linked_material_ids" value={s.id} defaultChecked={linked.includes(s.id)} className="mt-0.5 h-4 w-4 accent-[#FF7A00]" />
                <span><span className="font-semibold text-navy">{s.title}</span><span className="block text-xs text-muted">{s.kind}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {linked.filter((id) => !suggestions?.some((s) => s.id === id)).map((id) => <input key={id} type="hidden" name="linked_material_ids" value={id} />)}

      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <div className="flex gap-2"><Button disabled={pending}>{pending ? "Salvando..." : "Salvar planejamento"}</Button></div>
    </form>
  );
}
