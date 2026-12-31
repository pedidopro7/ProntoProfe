import { Bell as Bell } from "lucide-react";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { SubmitButton } from "@/components/ui/client";
import { Card, EmptyState, PageHeader } from "@/components/ui";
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
      <PageHeader icon={<Bell />} title="Notificações" actions={(list ?? []).length ? <form action={markAllNotificationsRead}><SubmitButton variant="secondary" size="sm">Marcar todas como lidas</SubmitButton></form> : null} />
      {(list ?? []).length ? (
        <Card className="divide-y divide-line">
          {list!.map((n) => {
            const body = (
              <>
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${read.has(n.id) ? "bg-transparent" : "bg-orange"}`} aria-hidden />
                <span className="min-w-0 flex-1"><span className="block font-bold text-navy">{n.title}{!read.has(n.id) && <span className="sr-only"> (nova)</span>}</span>
                  {n.body && <span className="block text-[15px] text-muted">{n.body}</span>}<span className="mt-1 block text-xs text-muted">{dateBR(n.created_at)}</span></span>
              </>
            );
            // a linha inteira é o alvo do toque
            return n.link ? <Link key={n.id} href={n.link} className="flex gap-3 p-4 hover:bg-canvas">{body}</Link> : <div key={n.id} className="flex gap-3 p-4">{body}</div>;
          })}
        </Card>
      ) : <EmptyState title="Tudo em dia" text="Avisaremos aqui sobre novos materiais e sua conta — sem excesso." />}
    </>
  );
}
