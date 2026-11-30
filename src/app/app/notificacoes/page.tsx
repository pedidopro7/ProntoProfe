import { Bell as Bell } from "lucide-react";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { markAllNotificationsRead } from "../actions";
import { dateBR } from "@/lib/format";

export const metadata = { title: "Notificações" };

export default async function Page() {
  const { supabase, user } = await requireTeacher();
  const [{ data: list }, { data: reads }] = await Promise.all([
    supabase.from("notifications").select("id,title,body,link,created_at,category").order("created_at", { ascending: false }).limit(50),
    supabase.from("notification_reads").select("notification_id").eq("user_id", user.id),
  ]);
  const read = new Set((reads ?? []).map((r) => r.notification_id));
  return (
    <>
      <PageHeader icon={<Bell />} title="Notificações" actions={(list ?? []).length ? <form action={markAllNotificationsRead}><Button variant="secondary" size="sm">Marcar todas como lidas</Button></form> : null} />
      {(list ?? []).length ? (
        <Card className="divide-y divide-line">
          {list!.map((n) => (
            <div key={n.id} className="flex gap-3 p-4">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${read.has(n.id) ? "bg-transparent" : "bg-orange"}`} />
              <div className="flex-1"><p className="font-bold text-navy">{n.link ? <Link href={n.link} className="hover:text-orange">{n.title}</Link> : n.title}</p>
                {n.body && <p className="text-sm text-muted">{n.body}</p>}<p className="mt-1 text-xs text-muted">{dateBR(n.created_at)}</p></div>
            </div>
          ))}
        </Card>
      ) : <EmptyState title="Tudo em dia" text="Avisaremos aqui sobre novos materiais e sua conta — sem excesso." />}
    </>
  );
}
