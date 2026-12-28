import { requireAdmin } from "@/lib/session";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { brl, dateBR } from "@/lib/format";
import { CAPAS } from "@/lib/planner-lead";
import { excluirPedido, marcarEnviado } from "./actions";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const total = () => supabase.from("leads_planner").select("id", { count: "exact", head: true });
  const [{ data, error }, { count }, { count: pendentes }, simPagaria, naoPagaria, simPreco, naoPreco] = await Promise.all([
    supabase.from("leads_planner").select("*").order("enviado_em", { ascending: false, nullsFirst: true }).order("created_at").limit(200),
    total(),
    total().is("enviado_em", null),
    total().is("pesquisa_pagaria", true), total().is("pesquisa_pagaria", false), total().is("pesquisa_preco", true), total().is("pesquisa_preco", false),
  ]);
  if (error) throw new Error("Não foi possível carregar os pedidos.");
  return (
    <>
      <PageHeader title="Planner 2027" />
      <p className="mb-4 text-sm text-muted">{count ?? 0} pedidos · {pendentes ?? 0} a enviar. A lista mostra até 200, primeiro os que faltam enviar. <a className="font-semibold text-navy underline" href="/api/admin/exportar?tipo=planner">Exportar CSV</a></p>
      <Card className="mb-4 p-4 text-sm"><b className="text-navy">Pesquisa</b>
        <p>Pagaria por atividades prontas: <b>{simPagaria.count ?? 0}</b> sim · <b>{naoPagaria.count ?? 0}</b> não</p>
        <p>Aceitaria o preço mensal mostrado: <b>{simPreco.count ?? 0}</b> sim · <b>{naoPreco.count ?? 0}</b> não</p></Card>
      {data?.length ? <div className="space-y-3">{data.map((l) => (
        <Card key={l.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div className="min-w-0">
            <b className="text-navy">{l.nome}</b> <Badge tone={l.enviado_em ? "gray" : "orange"}>{l.enviado_em ? `Enviado em ${dateBR(l.enviado_em)}` : "A enviar"}</Badge>
            <p>Capa {CAPAS[l.capa as keyof typeof CAPAS]} · {l.serie_2027}{l.turma ? ` ${l.turma}` : " (sem letra)"}</p>
            <p className="break-all text-xs text-muted"><a className="underline" href={`https://wa.me/55${l.whatsapp}`} target="_blank" rel="noopener noreferrer">{l.whatsapp}</a> · {l.email} · {dateBR(l.created_at)} · {l.aceite_novidades ? "aceita novidades" : "não aceita novidades"}</p>
            {l.pesquisa_em && <p className="mt-1 text-xs">Pesquisa: {l.pesquisa_pagaria ? "pagaria" : "não pagaria"}{l.pesquisa_preco !== null && ` · ${l.pesquisa_preco ? "aceita" : "não aceita"} ${l.pesquisa_preco_cents ? brl(l.pesquisa_preco_cents) : "o preço"}/mês`}</p>}
            {l.pesquisa_dificuldade && <p className="mt-1 whitespace-pre-line break-words">“{l.pesquisa_dificuldade}”</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3"><form action={marcarEnviado}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="enviado" value={l.enviado_em ? "0" : "1"} /><Button size="sm">{l.enviado_em ? "Desfazer" : "Marcar como enviado"}</Button></form>
            <details><summary className="cursor-pointer text-xs text-muted">Excluir dados</summary><form action={excluirPedido} className="mt-2"><input type="hidden" name="id" value={l.id} /><Button size="sm" variant="danger">Excluir definitivamente</Button></form></details></div>
        </Card>))}</div> : <EmptyState title="Nenhum pedido ainda" />}
    </>
  );
}
