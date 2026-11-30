import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Badge, Button, Card, EmptyState, PageHeader, Select } from "@/components/ui";
import { updateAlert } from "../actions";
import { dateBR } from "@/lib/format";

const LABEL: Record<string, string> = { download_rate_limit: "Limite de downloads atingido", bulk_downloads: "Muitos materiais distintos em 24h", many_devices: "Muitos dispositivos em 30 dias", frequent_grade_changes: "Trocas frequentes de série" };

export default async function Page() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("abuse_alerts").select("*, user:profiles!abuse_alerts_user_id_fkey(id,full_name,license_code)").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <PageHeader title="Alertas de uso" subtitle="Sinais para revisão humana — nunca bloqueiam automaticamente o professor." />
      {(data ?? []).length ? (
        <Card className="divide-y divide-line">
          {data!.map((a) => (
            <div key={a.id} className="flex flex-col gap-2 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div><b className="text-navy">{LABEL[a.alert_type] ?? a.alert_type}</b> · <Link href={`/admin/professores/${a.user?.id}`} className="underline">{a.user?.full_name}</Link> <span className="font-mono text-xs text-muted">{a.user?.license_code}</span>
                <p className="text-xs text-muted">{JSON.stringify(a.details)} · {dateBR(a.created_at)}</p></div>
              <form action={updateAlert} className="flex items-center gap-2"><input type="hidden" name="id" value={a.id} />
                <Badge tone={a.status === "open" ? "orange" : "gray"}>{a.status}</Badge>
                <Select name="status" defaultValue={a.status} className="h-9 w-36"><option value="open">Aberto</option><option value="reviewing">Em análise</option><option value="dismissed">Descartado</option><option value="actioned">Ação tomada</option></Select>
                <Button size="sm" variant="secondary">Salvar</Button></form>
            </div>
          ))}
        </Card>
      ) : <EmptyState title="Nenhum alerta" />}
    </>
  );
}
