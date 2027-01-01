import { requireTeacher } from "@/lib/session";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { Alert, Badge, Card, Disclosure, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/ui/client";
import { withLimit } from "@/lib/public-plans";
import { CheckoutForm } from "@/components/checkout-form";
import { CancelSubscription } from "@/components/cancel-subscription";
import { checkPix, payPixNow } from "./actions";
import { brl, dateBR } from "@/lib/format";
import { FAQ } from "@/lib/faq";
import { SUB_STATUS } from "@/lib/constants";
import { CreditCard, QrCode } from "lucide-react";

export const metadata = { title: "Assinatura" };

const PAY: Record<string, string> = { pending: "Pendente", confirmed: "Autorizado", received: "Pago", overdue: "Vencido", refunded: "Estornado", failed: "Recusado", canceled: "Cancelado" };

export default async function Page({ searchParams }: { searchParams: Promise<{ motivo?: string; retorno?: string; erro?: string; cancelada?: string; conferido?: string; plano?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, user, subscription: sub } = ctx;
  const [{ data: plans }, { data: payments }, { data: charges }, { data: limit }] = await Promise.all([
    supabase.from("plans").select("id,name,description,price_cents,interval,max_grades,features").eq("is_active", true).eq("is_public", true).order("sort_order"),
    supabase.from("payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(24),
    supabase.from("charges").select("*").eq("user_id", user.id).order("due_date", { ascending: false }).limit(12),
    supabase.rpc("activities_per_month"),
  ]);
  const CHARGE: Record<string, [string, "orange" | "green" | "gray" | "red"]> = { creating: ["Gerando", "gray"], pending: ["Pendente", "orange"], paid: ["Paga", "green"], expired: ["Vencida", "red"], canceled: ["Cancelada", "gray"], failed: ["Falhou", "red"] };
  // ?plano=<slug>: plano oculto de teste interno (somente slugs listados em billing.test_plans)
  let allPlans = plans ?? [];
  if (sp.plano && hasServiceRole()) {
    const admin = createAdminClient();
    const { data: cfg } = await admin.from("app_settings").select("value").eq("key", "billing").single();
    const allowed = ((cfg?.value as { test_plans?: string[] })?.test_plans ?? []).includes(sp.plano);
    if (allowed) {
      const { data: hidden } = await admin.from("plans").select("id,name,description,price_cents,interval,max_grades,features").eq("slug", sp.plano).eq("is_active", true).maybeSingle();
      if (hidden) allPlans = [hidden, ...allPlans];
    }
  }
  const live = sub && ["active", "trialing", "past_due", "pending"].includes(sub.status);
  const pix = sub?.billing_method === "pix";
  const manual = sub?.provider === "manual" && sub.plan?.interval === "yearly"; // liberada pelo admin (fundadoras): sem renovação automática
  const notStarted = !!live && !ctx.hasAccess && !!sub.current_period_start && new Date(sub.current_period_start) > new Date();
  const openCharge = (charges ?? []).filter((c) => ["pending", "creating"].includes(c.status)).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const canceledWithAccess = sub?.status === "canceled" && !!sub.current_period_end && new Date(sub.current_period_end) > new Date();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader icon={<CreditCard />} title="Assinatura" subtitle="Individual, pessoal e intransferível." />
      {sp.motivo === "download" && <Alert tone="warn">Para baixar materiais do seu ano escolar é preciso ter uma assinatura ativa.</Alert>}
      {sp.retorno && <Alert tone="info">Recebemos o retorno do Mercado Pago. Assim que o pagamento for confirmado, seu acesso é liberado automaticamente (geralmente em instantes).</Alert>}
      {sp.cancelada === "pendente" && <Alert tone="success">Assinatura cancelada. Nenhuma cobrança foi feita.</Alert>}
      {sp.cancelada === "1" && !canceledWithAccess && <Alert tone="success">Assinatura cancelada. Não haverá novas cobranças.</Alert>}
      {sp.conferido === "pago" && <Alert tone="success">Pagamento confirmado. Seu acesso está liberado.</Alert>}
      {sp.conferido === "aguarde" && <Alert tone="info">O Mercado Pago ainda não confirmou o pagamento. O Pix costuma levar alguns instantes; confira de novo daqui a pouco.</Alert>}
      {sp.erro && <Alert tone="error">Não foi possível abrir a cobrança agora. Tente novamente em instantes.</Alert>}

      {!sub && (
        <Card className="p-4 sm:p-6">
          <p className="text-sm text-muted">Seu plano hoje</p>
          <p className="text-xl font-extrabold text-navy">{ctx.isStaff ? "Conta da equipe" : "Conta gratuita"}</p>
          <p className="mt-1 text-sm text-muted">{ctx.isStaff ? "Acesso liberado a todo o acervo, sem cobrança." : "Você vê o acervo e baixa as amostras grátis. Para baixar as outras atividades, escolha um plano abaixo."}</p>
        </Card>
      )}
      {sub && (
        <Card className="p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm text-muted">Plano</p><p className="text-xl font-extrabold text-navy">{sub.plan?.name}</p></div>
            <Badge tone={ctx.hasAccess ? "green" : sub.status === "past_due" ? "red" : "orange"}>{notStarted ? "Vaga garantida" : SUB_STATUS[sub.status as keyof typeof SUB_STATUS]}</Badge>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-muted">Valor</dt><dd className="font-semibold text-navy">{brl(sub.price_cents)}{sub.plan?.interval === "yearly" ? "/ano" : "/mês"}</dd></div>
            <div><dt className="text-muted">Forma</dt><dd className="flex items-center gap-1 font-semibold text-navy">{manual ? "Paga" : pix ? <><QrCode className="h-4 w-4" />Pix</> : <><CreditCard className="h-4 w-4" />Cartão</>}</dd></div>
            <div><dt className="text-muted">{sub.status === "canceled" || manual ? "Acesso até" : pix ? "Próximo vencimento" : "Próxima renovação"}</dt><dd className="font-semibold text-navy">{dateBR(sub.current_period_end)}</dd></div>
            <div><dt className="text-muted">Licença</dt><dd className="font-semibold text-navy">{ctx.profile.license_code}</dd></div>
          </dl>

          {notStarted && <div className="mt-4"><Alert tone="info">Sua vaga está garantida. O acesso ao acervo começa em {dateBR(sub.current_period_start)}.</Alert></div>}
          {pix && live && (
            <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-orange-soft p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-navy">{openCharge ? `Cobrança Pix — vencimento ${dateBR(openCharge.due_date)}` : "Pagamento por Pix"}</p>
                <p className="text-sm text-muted">{openCharge ? `${brl(openCharge.amount_cents)} · pague pelo Mercado Pago; a liberação é automática.` : "A cobrança do próximo mês aparece aqui alguns dias antes do vencimento."}</p>
              </div>
              {(openCharge || sub.status !== "active") && <form action={payPixNow}><SubmitButton className="w-full sm:w-auto" pendingText="Abrindo..."><QrCode className="h-4 w-4" />Pagar com Pix</SubmitButton></form>}
              {openCharge && <form action={checkPix}><SubmitButton variant="secondary" className="w-full sm:w-auto" pendingText="Conferindo...">Já paguei</SubmitButton></form>}
            </div>
          )}
          {sub.status === "pending" && !pix && sub.checkout_url && (
            <div className="mt-5 rounded-2xl bg-orange-soft p-4 text-sm"><p className="font-bold text-navy">Falta autorizar o cartão no Mercado Pago.</p><a href={sub.checkout_url} className="mt-2 inline-block font-semibold text-navy underline">Continuar no Mercado Pago</a></div>
          )}
          {canceledWithAccess && <div className="mt-4"><Alert tone="info">Assinatura cancelada. Você mantém o acesso até {dateBR(sub.current_period_end)} e não haverá novas cobranças.</Alert></div>}
          {sub.status === "past_due" && <div className="mt-4"><Alert tone={manual ? "warn" : "error"}>{manual ? "Seu período de 12 meses terminou. Fale com o atendimento para renovar." : "Identificamos um pagamento em atraso. Regularize para manter o acesso."}</Alert></div>}
          {live && !manual && <div className="mt-5 border-t border-line pt-4"><CancelSubscription card={!pix} /></div>}
        </Card>
      )}
      {!live && !canceledWithAccess && (
        <Card className="p-4 sm:p-6">
          <h2 className="mb-4 text-lg font-extrabold text-navy">{sub ? "Assinar novamente" : "Escolha seu plano"}</h2>
          <CheckoutForm plans={withLimit(allPlans, limit) as never} gradesCount={ctx.allYears ? 1 : ctx.grades.length || 1} />
        </Card>
      )}
      {(charges ?? []).length > 0 && (
        <Card className="p-4 sm:p-6">
          <h2 className="text-lg font-extrabold text-navy">Cobranças Pix</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {charges!.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>Vencimento {dateBR(c.due_date)} · {brl(c.amount_cents)}</span>
                <Badge tone={CHARGE[c.status]?.[1] ?? "gray"}>{CHARGE[c.status]?.[0] ?? c.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="p-4 sm:p-6">
        <h2 className="text-lg font-extrabold text-navy">Histórico de pagamentos</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {(payments ?? []).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>{dateBR(p.paid_at ?? p.created_at)} · {brl(p.amount_cents)} · {p.billing_type === "pix" ? "Pix" : "Cartão"}</span>
              <Badge tone={["confirmed", "received"].includes(p.status) ? "green" : ["overdue", "failed"].includes(p.status) ? "red" : "gray"}>{PAY[p.status]}</Badge>
            </li>
          ))}
          {!(payments ?? []).length && <li className="py-2 text-muted">Nenhum pagamento registrado.</li>}
        </ul>
      </Card>
      <section className="space-y-2" aria-labelledby="duvidas-assinatura">
        <h2 id="duvidas-assinatura" className="text-lg font-extrabold text-navy">Dúvidas sobre a assinatura</h2>
        {FAQ.filter(([p]) => /cancelar|pagamento|trocar|duas escolas/i.test(p)).map(([p, r]) => <Disclosure key={p} title={p}><p className="text-[15px] leading-relaxed text-ink">{r}</p></Disclosure>)}
      </section>
    </div>
  );
}
