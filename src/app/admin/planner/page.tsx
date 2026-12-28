import { requireAdmin } from "@/lib/session";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { dateBR } from "@/lib/format";
import { CAPAS } from "@/lib/planner-lead";
import { excluirPedido, marcarEnviado } from "./actions";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const [{ data, error }, { count }, { count: pendentes }] = await Promise.all([
    supabase.from("leads_planner").select("*").order("enviado_em", { ascending: false, nullsFirst: true }).order("created_at").limit(200),
    supabase.from("leads_planner").select("id", { count: "exact", head: true }),
    supabase.from("leads_planner").select("id", { count: "exact", head: true }).is("enviado_em", null),
  ]);
  if (error) throw new Error("Não foi possível carregar os pedidos.");
  return (
    <>
      <PageHeader title="Planner 2027" />
      <p className="mb-4 text-sm text-muted">{count ?? 0} pedidos · {pendentes ?? 0} a enviar. A lista mostra até 200, primeiro os que faltam enviar. <a className="font-semibold text-navy underline" href="/api/admin/exportar?tipo=planner">Exportar CSV</a></p>
      {data?.length ? <div className="space-y-3">{data.map((l) => (
        <Card key={l.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div className="min-w-0">
            <b className="text-navy">{l.nome}</b> <Badge tone={l.enviado_em ? "gray" : "orange"}>{l.enviado_em ? `Enviado em ${dateBR(l.enviado_em)}` : "A enviar"}</Badge>
            <p>Capa {CAPAS[l.capa as keyof typeof CAPAS]} · {l.serie_2027}{l.turma ? ` ${l.turma}` : " (sem letra)"}</p>
            <p className="break-all text-xs text-muted"><a className="underline" href={`https://wa.me/55${l.whatsapp}`} target="_blank" rel="noopener noreferrer">{l.whatsapp}</a> · {l.email} · {dateBR(l.created_at)} · {l.aceite_novidades ? "aceita novidades" : "não aceita novidades"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3"><form action={marcarEnviado}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="enviado" value={l.enviado_em ? "0" : "1"} /><Button size="sm">{l.enviado_em ? "Desfazer" : "Marcar como enviado"}</Button></form>
            <details><summary className="cursor-pointer text-xs text-muted">Excluir dados</summary><form action={excluirPedido} className="mt-2"><input type="hidden" name="id" value={l.id} /><Button size="sm" variant="danger">Excluir definitivamente</Button></form></details></div>
        </Card>))}</div> : <EmptyState title="Nenhum pedido ainda" />}
    </>
  );
}
