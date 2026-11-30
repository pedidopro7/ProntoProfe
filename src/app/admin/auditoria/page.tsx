import { requireAdmin } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { dateBR } from "@/lib/format";
export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("audit_logs").select("*, actor:profiles!audit_logs_actor_id_fkey(full_name)").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <PageHeader title="Auditoria" actions={<a href="/api/admin/exportar?tipo=auditoria" className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-navy">Exportar CSV</a>} />
      <Card className="divide-y divide-line text-sm">{(data ?? []).map((l) => <div key={l.id} className="p-3"><b>{l.action}</b> · {l.actor?.full_name ?? "sistema"} · {l.entity} {l.entity_id} <span className="text-muted">· {dateBR(l.created_at, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span></div>)}</Card>
    </>
  );
}
