"use client";
import { Alert, Disclosure, Field, Input, Select } from "@/components/ui";
import { SubmitButton, useKeepForm } from "@/components/ui/client";
import { buildWeek } from "@/app/app/planejador/actions";
import { Sparkles } from "lucide-react";

type O = { id: string; name: string };
/** Só pergunta o que não dá para deduzir: a semana. Disciplina e tema ficam para quem quiser. */
export function WeekBuilder({ grades, subjects, defaultDate, defaultTheme }: { grades: O[]; subjects: O[]; defaultDate: string; defaultTheme?: string }) {
  const { state, pending, form } = useKeepForm(buildWeek);
  return (
    <form {...form} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Qualquer dia da semana" className={grades.length > 1 ? "" : "sm:col-span-2"}><Input type="date" name="start_date" defaultValue={defaultDate} required /></Field>
        {grades.length > 1
          ? <Field label="Ano"><Select name="grade_id" defaultValue={grades[0]?.id}>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
          : <input type="hidden" name="grade_id" value={grades[0]?.id ?? ""} />}
        <SubmitButton disabled={pending} className="w-full"><Sparkles className="h-4 w-4" />{pending ? "Montando..." : "Montar semana"}</SubmitButton>
      </div>
      <Disclosure title="Escolher disciplina ou tema" hint="Opcional. Sem escolher, misturamos as disciplinas." open={Boolean(defaultTheme)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Disciplina"><Select name="subject_id"><option value="">Todas</option>{subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          <Field label="Tema"><Input name="theme" defaultValue={defaultTheme} placeholder="Ex.: fábulas, numeração" /></Field>
        </div>
      </Disclosure>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
    </form>
  );
}
