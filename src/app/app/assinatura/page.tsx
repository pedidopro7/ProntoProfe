import { CreditCard as CreditCard } from "lucide-react";
import { requireTeacher } from "@/lib/session";
import { Alert, Badge, Button, Card, PageHeader } from "@/components/ui";
import { CheckoutForm } from "@/components/checkout-form";
import { cancelMySubscription } from "./actions";
import { brl, dateBR } from "@/lib/format";
import { SUB_STATUS } from "@/lib/constants";

export const metadata = { title: "Assinatura" };

const PAY: Record<string, string> = { pending: "Pendente", confirmed: "Confirmado", received: "Recebido", overdue: "Vencido", refunded: "Estornado", failed: "Falhou", canceled: "Cancelado" };

export default async function Page({ searchParams }: { searchParams: Promise<{ motivo?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, user, subscription: sub } = ctx;
  const [{ data: plans }, { data: payments }] = await Promise.all([
    supabase.from("plans").select("id,name,description,price_cents,interval,max_grades,features").eq("is_active", true).eq("is_public", true).order("sort_order"),
    supabase.from("payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(24),
  ]);
  const live = sub && ["active", "trialing", "past_due"].includes(sub.status);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader icon={<CreditCard />} title="Assinatura" subtitle="Individual, pessoal e intransferível." />
      {sp.motivo === "download" && <Alert tone="warn">Para baixar materiais do seu ano escolar é preciso ter uma assinatura ativa.</Alert>}
      {sub && (
        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm text-muted">Plano</p><p className="text-xl font-extrabold text-navy">{sub.plan?.name}</p></div>
            <Badge tone={ctx.hasAccess ? "green" : sub.status === "past_due" ? "red" : "orange"}>{SUB_STATUS[sub.status as keyof typeof SUB_STATUS]}</Badge>
          </div>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">Valor</dt><dd className="font-semibold text-navy">{brl(sub.price_cents)}</dd></div>
            <div><dt className="text-muted">{sub.status === "canceled" ? "Acesso até" : "Próxima renovação"}</dt><dd className="font-semibold text-navy">{dateBR(sub.current_period_end)}</dd></div>
            <div><dt className="text-muted">Licença</dt><dd className="font-semibold text-navy">{ctx.profile.license_code}</dd></div>
          </dl>
          {sub.status === "past_due" && <div className="mt-4"><Alert tone="error">Identificamos um pagamento em atraso. Regularize pela fatura enviada ao seu e-mail para manter o acesso.</Alert></div>}
          {(live || sub.status === "pending") && (
            <form action={cancelMySubscription} className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-sm text-muted">Ao cancelar, você mantém o acesso até o fim do período já pago. Sem multa.</p>
              <Button variant="danger" size="sm">Cancelar assinatura</Button>
            </form>
          )}
        </Card>
      )}
      {!live && (
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-extrabold text-navy">{sub ? "Assinar novamente" : "Escolha seu plano"}</h2>
          <CheckoutForm plans={(plans ?? []) as never} gradesCount={ctx.grades.length || 1} />
        </Card>
      )}
      <Card className="p-6">
        <h2 className="text-lg font-extrabold text-navy">Histórico de pagamentos</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {(payments ?? []).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>{dateBR(p.due_date)} · {brl(p.amount_cents)}</span>
              <span className="flex items-center gap-2"><Badge tone={["confirmed", "received"].includes(p.status) ? "green" : p.status === "overdue" ? "red" : "gray"}>{PAY[p.status]}</Badge>
                {p.invoice_url && <a href={p.invoice_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">Fatura</a>}</span>
            </li>
          ))}
          {!(payments ?? []).length && <li className="py-2 text-muted">Nenhum pagamento registrado.</li>}
        </ul>
      </Card>
    </div>
  );
}
