import { requireAdmin } from "@/lib/session";
import { Badge, Card, PageHeader } from "@/components/ui";
import { brl, dateBR } from "@/lib/format";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const [{ data: pays }, { data: hooks }] = await Promise.all([
    supabase.from("payments").select("*, user:profiles!payments_user_id_fkey(full_name,license_code)").order("created_at", { ascending: false }).limit(200),
    supabase.from("webhook_events").select("event_type,event_id,received_at,processed_at,error").order("received_at", { ascending: false }).limit(30),
  ]);
  return (
    <>
      <PageHeader title="Financeiro" subtitle="Pagamentos conciliados a partir dos webhooks do gateway." actions={<a href="/api/admin/exportar?tipo=pagamentos" className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-navy">Exportar CSV</a>} />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-canvas text-left text-xs uppercase text-muted"><tr><th className="p-3">Professor</th><th className="p-3">Vencimento</th><th className="p-3">Valor</th><th className="p-3">Líquido</th><th className="p-3">Forma</th><th className="p-3">Status</th></tr></thead>
          <tbody className="divide-y divide-line">{(pays ?? []).map((p) => <tr key={p.id}><td className="p-3">{p.user?.full_name} <span className="font-mono text-xs text-muted">{p.user?.license_code}</span></td><td className="p-3">{dateBR(p.due_date)}</td><td className="p-3">{brl(p.amount_cents)}</td><td className="p-3">{p.net_amount_cents != null ? brl(p.net_amount_cents) : "—"}</td><td className="p-3">{p.billing_type ?? "—"}</td><td className="p-3"><Badge tone={["confirmed", "received"].includes(p.status) ? "green" : p.status === "overdue" ? "red" : "gray"}>{p.status}</Badge></td></tr>)}
          {!(pays ?? []).length && <tr><td colSpan={6} className="p-6 text-center text-muted">Nenhum pagamento registrado.</td></tr>}</tbody></table>
      </Card>
      <h2 className="mb-2 mt-8 font-extrabold text-navy">Últimos webhooks</h2>
      <Card className="divide-y divide-line text-sm">{(hooks ?? []).map((h) => <div key={h.event_id} className="flex justify-between gap-2 p-3"><span>{h.event_type} <span className="font-mono text-xs text-muted">{h.event_id}</span></span><span>{h.error ? <Badge tone="red">{h.error}</Badge> : h.processed_at ? <Badge tone="green">processado</Badge> : <Badge tone="gray">pendente</Badge>} {dateBR(h.received_at)}</span></div>)}
        {!(hooks ?? []).length && <p className="p-4 text-muted">Nenhum evento recebido.</p>}</Card>
    </>
  );
}
