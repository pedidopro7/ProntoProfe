import { requireStaff } from "@/lib/session";
import { Badge, Button, Card, Field, Input, PageHeader, Select } from "@/components/ui";
import { ConfirmDelete } from "@/components/ui/client";
import { saveCalendarEvent, deleteCalendarEvent } from "../actions";
import { dateBR } from "@/lib/format";

export default async function Page() {
  const { supabase } = await requireStaff();
  const [{ data: nets }, { data: evs }] = await Promise.all([supabase.from("networks").select("id,short_name"), supabase.from("calendar_events").select("*").order("starts_on").limit(300)]);
  return (
    <>
      <PageHeader title="Calendário pedagógico" subtitle="Cadastre eventos oficiais apenas a partir de fontes verificadas (informe o link)." />
      <Card className="mb-5 p-5">
        <form action={saveCalendarEvent} className="grid gap-3 sm:grid-cols-4">
          <Field label="Título" className="sm:col-span-2"><Input name="title" required /></Field>
          <Field label="Tipo"><Select name="event_type">{[["commemorative", "Data comemorativa"], ["holiday", "Feriado"], ["term", "Período letivo"], ["recess", "Recesso"], ["pedagogical", "Evento pedagógico"], ["project", "Projeto temático"], ["release", "Lançamento de materiais"]].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Rede"><Select name="network_id"><option value="">Todas</option>{(nets ?? []).map((n) => <option key={n.id} value={n.id}>{n.short_name}</option>)}</Select></Field>
          <Field label="Início"><Input type="date" name="starts_on" required /></Field>
          <Field label="Fim"><Input type="date" name="ends_on" /></Field>
          <Field label="Temas (vírgula)" hint="Usados para sugerir materiais"><Input name="tags" placeholder="meio-ambiente, ciencias" /></Field>
          <Field label="Fonte oficial (URL)"><Input name="source_url" /></Field>
          <Field label="Descrição" className="sm:col-span-3"><Input name="description" /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="verified" />Verificado</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="recurs_yearly" />Repete todo ano (data de dia fixo)</label>
          <Button size="sm">Adicionar</Button>
        </form>
      </Card>
      <Card className="divide-y divide-line text-sm">
        {(evs ?? []).map((e) => <div key={e.id} className="flex items-center justify-between gap-2 p-3"><span>{dateBR(e.starts_on)} · <b>{e.title}</b> <Badge tone="gray">{e.event_type}</Badge> {e.verified ? <Badge tone="green">verificado</Badge> : <Badge tone="orange">não verificado</Badge>}{e.recurs_yearly && <Badge tone="navy">anual</Badge>}</span>
          <form action={deleteCalendarEvent}><input type="hidden" name="id" value={e.id} /><ConfirmDelete question="Excluir esta data?" /></form></div>)}
      </Card>
    </>
  );
}
