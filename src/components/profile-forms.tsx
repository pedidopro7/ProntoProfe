"use client";
import { useState } from "react";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui";
import { useKeepForm } from "@/components/ui/client";
import { updateProfile, requestGradeChange, deleteAccount } from "@/app/app/perfil/actions";
import { cn } from "@/lib/cn";

export function ProfileForm({ name, marketing }: { name: string; marketing: boolean }) {
  const { state: s, pending, form } = useKeepForm(updateProfile);
  return (
    <form {...form} className="space-y-4">
      <Field label="Nome completo"><Input name="full_name" defaultValue={name} required /></Field>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]"><input type="checkbox" name="marketing" defaultChecked={marketing} className="h-5 w-5 shrink-0 accent-[#FF7A00]" />Quero receber novidades e dicas por e-mail</label>
      {s?.error && <Alert tone="error">{s.error}</Alert>}{s?.ok && <Alert tone="success">{s.ok}</Alert>}
      <Button disabled={pending}>Salvar</Button>
    </form>
  );
}

export function GradeChangeForm({ grades, current, dual }: { grades: { id: string; name: string }[]; current: string[]; dual: boolean }) {
  const { state: s, pending, form } = useKeepForm(requestGradeChange);
  const [isDual, setDual] = useState(dual);
  const [sel, setSel] = useState<string[]>(current);
  const toggle = (id: string) => setSel((x) => x.includes(id) ? x.filter((y) => y !== id) : isDual ? (x.length < 2 ? [...x, id] : [x[1], id]) : [id]);
  return (
    <form {...form} className="space-y-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]"><input type="checkbox" name="dual" checked={isDual} onChange={(e) => { setDual(e.target.checked); if (!e.target.checked) setSel((x) => x.slice(0, 1)); }} className="h-5 w-5 shrink-0 accent-[#FF7A00]" />Tenho acúmulo de cargo (até dois anos)</label>
      <div className="flex flex-wrap gap-2">
        {grades.map((g) => (
          <button key={g.id} type="button" onClick={() => toggle(g.id)} aria-pressed={sel.includes(g.id)}
            className={cn("h-12 rounded-xl border-2 px-4 font-bold", sel.includes(g.id) ? "border-orange bg-orange-soft text-navy" : "border-line text-navy")}>{g.name}</button>
        ))}
      </div>
      {sel.map((id) => <input key={id} type="hidden" name="grades" value={id} />)}
      <Field label="Motivo"><Textarea name="reason" placeholder="Ex.: fui atribuído(a) a uma nova turma do 3º ano." className="min-h-20" /></Field>
      {s?.error && <Alert tone="error">{s.error}</Alert>}{s?.ok && <Alert tone="success">{s.ok}</Alert>}
      <Button variant="navy" disabled={pending || !sel.length}>Solicitar alteração</Button>
    </form>
  );
}

export function DeleteAccountForm() {
  const { state: s, pending, form } = useKeepForm(deleteAccount);
  return (
    <form {...form} className="space-y-3">
      <p className="text-sm text-muted">Exclui permanentemente seu perfil, planejamentos, relatórios, favoritos e histórico. Registros financeiros exigidos por lei podem ser mantidos pelo prazo legal.</p>
      <Field label='Digite "EXCLUIR" para confirmar'><Input name="confirm" autoComplete="off" /></Field>
      {s?.error && <Alert tone="error">{s.error}</Alert>}
      <Button variant="danger" disabled={pending}>Excluir minha conta</Button>
    </form>
  );
}
