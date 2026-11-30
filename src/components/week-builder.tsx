"use client";
import { useActionState } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { buildWeek } from "@/app/app/planejador/actions";
import { Sparkles } from "lucide-react";

type O = { id: string; name: string };
export function WeekBuilder({ grades, subjects, defaultDate, defaultTheme }: { grades: O[]; subjects: O[]; defaultDate: string; defaultTheme?: string }) {
  const [s, action, pending] = useActionState(buildWeek, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_1fr_auto] lg:items-end">
      <Field label="Ano"><Select name="grade_id" defaultValue={grades[0]?.id}>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
      <Field label="Disciplina"><Select name="subject_id"><option value="">Todas</option>{subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
      <Field label="Tema (opcional)"><Input name="theme" defaultValue={defaultTheme} placeholder="Ex.: fábulas, numeração" /></Field>
      <Field label="Semana de"><Input type="date" name="start_date" defaultValue={defaultDate} required /></Field>
      <Button disabled={pending} className="sm:col-span-2 lg:col-span-1"><Sparkles className="h-4 w-4" />{pending ? "Montando..." : "Montar semana"}</Button>
      {s?.error && <div className="sm:col-span-2 lg:col-span-5"><Alert tone="error">{s.error}</Alert></div>}
    </form>
  );
}
