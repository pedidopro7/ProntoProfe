import { requireStaff } from "@/lib/session";
import { Badge, Button, Card, EmptyState, PageHeader, Select, Textarea } from "@/components/ui";
import { replyTicket } from "../actions";
import { dateBR } from "@/lib/format";

export default async function Page() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("support_tickets").select("*, user:profiles!support_tickets_user_id_fkey(full_name,license_code)").order("status").order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <PageHeader title="Atendimento" />
      {(data ?? []).length ? <div className="space-y-3">{data!.map((t) => (
        <Card key={t.id} className="p-5 text-sm">
          <div className="flex justify-between"><b className="text-navy">{t.subject}</b><Badge tone={t.status === "closed" ? "gray" : "orange"}>{t.status}</Badge></div>
          <p className="text-xs text-muted">{t.user?.full_name} · {t.user?.license_code} · {t.email} · {dateBR(t.created_at)}</p>
          <p className="mt-2 whitespace-pre-line">{t.message}</p>
          <form action={replyTicket} className="mt-3 space-y-2"><input type="hidden" name="id" value={t.id} />
            <Textarea name="reply" defaultValue={t.admin_reply ?? ""} placeholder="Resposta ao professor" className="min-h-20" />
            <div className="flex gap-2"><Select name="status" defaultValue={t.status} className="h-9 w-44"><option value="open">Aberto</option><option value="in_progress">Em atendimento</option><option value="closed">Encerrado</option></Select><Button size="sm">Salvar</Button></div>
          </form>
        </Card>))}</div> : <EmptyState title="Nenhum atendimento" />}
    </>
  );
}
