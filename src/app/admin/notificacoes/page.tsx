import { requireStaff } from "@/lib/session";
import { Button, Card, Field, Input, PageHeader, Select } from "@/components/ui";
import { broadcast } from "../actions";
import { dateBR } from "@/lib/format";

export default async function Page() {
  const { supabase } = await requireStaff();
  const [{ data: nets }, { data: list }] = await Promise.all([supabase.from("networks").select("id,short_name"), supabase.from("notifications").select("*").is("user_id", null).order("created_at", { ascending: false }).limit(50)]);
  return (
    <>
      <PageHeader title="Notificações" subtitle="Avisos gerais para professores. Use com moderação." />
      <Card className="mb-5 p-5">
        <form action={broadcast} className="grid gap-3 sm:grid-cols-2">
          <Field label="Título"><Input name="title" required maxLength={120} /></Field>
          <Field label="Rede"><Select name="network_id"><option value="">Todas</option>{(nets ?? []).map((n) => <option key={n.id} value={n.id}>{n.short_name}</option>)}</Select></Field>
          <Field label="Texto" className="sm:col-span-2"><Input name="body" maxLength={300} /></Field>
          <Field label="Link interno"><Input name="link" placeholder="/app/atividades" /></Field>
          <Field label="Categoria"><Select name="category"><option value="materials">Novos materiais</option><option value="calendar">Calendário</option><option value="general">Geral</option></Select></Field>
          <Button size="sm">Enviar</Button>
        </form>
      </Card>
      <Card className="divide-y divide-line text-sm">{(list ?? []).map((n) => <div key={n.id} className="p-3"><b>{n.title}</b> <span className="text-muted">· {dateBR(n.created_at)}</span><p className="text-muted">{n.body}</p></div>)}</Card>
    </>
  );
}
