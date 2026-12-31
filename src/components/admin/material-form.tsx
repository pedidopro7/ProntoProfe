"use client";
import { useActionState, useState } from "react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { saveMaterial } from "@/app/admin/materiais/actions";
import { KIND_LABEL, MONTHS, ACTIVITY_TYPES, ASSESSMENT_CATEGORIES, GAME_CATEGORIES } from "@/lib/constants";

type O = { id: string; name: string };
export function MaterialForm({ initial, networks, grades, subjects, holidays, themes }: { initial?: Record<string, unknown>; networks: O[]; grades: (O & { network_id: string })[]; subjects: O[]; holidays: { slug: string; name: string }[]; themes: string[] }) {
  const [s, action, pending] = useActionState(saveMaterial, undefined);
  const [kind, setKind] = useState(String(initial?.kind ?? "activity"));
  const [net, setNet] = useState(String(initial?.network_id ?? networks[0]?.id ?? ""));
  const v = (k: string) => (initial?.[k] ?? "") as string;
  const cats = kind === "assessment" ? ASSESSMENT_CATEGORIES : kind === "game" ? GAME_CATEGORIES : ACTIVITY_TYPES;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      {initial?.id ? <input type="hidden" name="id" value={String(initial.id)} /> : null}
      <Field label="Material"><Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
      <Field label={kind === "activity" ? "Tipo de atividade" : "Categoria"}><Select key={kind} name="category" defaultValue={v("category")}><option value="">—</option>{cats.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
      <Field label="Data comemorativa"><Select name="holiday" defaultValue={v("holiday")}><option value="">Nenhuma</option>{holidays.map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}</Select></Field>
      <Field label="Título" className="sm:col-span-2"><Input name="title" defaultValue={v("title")} required /></Field>
      <Field label="Descrição" className="sm:col-span-2"><Textarea name="description" defaultValue={v("description")} /></Field>
      {networks.length > 1 ? <Field label="Rede"><Select name="network_id" value={net} onChange={(e) => setNet(e.target.value)}>{networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</Select></Field> : <input type="hidden" name="network_id" value={net} />}
      <Field label="Ano escolar"><Select name="grade_id" defaultValue={v("grade_id")}>{grades.filter((g) => g.network_id === net).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
      <Field label="Disciplina"><Select name="subject_id" defaultValue={v("subject_id")}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
      <Field label="Mês de referência"><Select name="reference_month" defaultValue={v("reference_month")}><option value="">—</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field>
      <Field label="Tema" hint="Use um que já existe, para as folhas ficarem juntas no Início."><Input name="theme" list="temas" defaultValue={v("theme")} /><datalist id="temas">{themes.map((t) => <option key={t} value={t} />)}</datalist></Field>
      <Field label="Ano letivo"><Input name="school_year" type="number" defaultValue={v("school_year")} /></Field>
      <Field label="Nível"><Select name="difficulty" defaultValue={v("difficulty")}><option value="">—</option><option value="1">Fácil</option><option value="2">Médio</option><option value="3">Desafiador</option></Select></Field>
      <Field label="Páginas"><Input name="page_count" type="number" defaultValue={v("page_count")} /></Field>
      <Field label="Tempo estimado (min)"><Input name="estimated_minutes" type="number" defaultValue={v("estimated_minutes")} /></Field>
      <Field label="Instruções de aplicação" className="sm:col-span-2"><Textarea name="instructions" defaultValue={v("instructions")} /></Field>
      <div className="flex flex-wrap gap-4 text-sm sm:col-span-2">
        {[["has_answer_key", "Possui guia/gabarito"], ["has_bw_version", "Possui versão P&B"], ["has_coloring_version", "Possui versão para colorir"], ["is_free_sample", "Amostra grátis (pública)"], ["is_demo", "Material demonstrativo"]].map(([k, l]) => (
          <label key={k} className="flex items-center gap-2"><input type="checkbox" name={k} defaultChecked={Boolean(initial?.[k])} className="h-4 w-4 accent-[#FF7A00]" />{l}</label>
        ))}
      </div>
      {s?.error && <div className="sm:col-span-2"><Alert tone="error">{s.error}</Alert></div>}
      {s?.ok && <div className="sm:col-span-2"><Alert tone="success">{s.ok}</Alert></div>}
      <div className="sm:col-span-2"><Button disabled={pending}>{initial?.id ? "Salvar alterações" : "Criar rascunho"}</Button></div>
    </form>
  );
}
