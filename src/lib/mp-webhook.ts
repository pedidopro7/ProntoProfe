/**
 * Processamento de notificações do Mercado Pago (independente de framework, testável).
 * A notificação só traz o ID: o estado real é SEMPRE consultado na API do Mercado Pago antes de qualquer efeito.
 * A aplicação do pagamento é idempotente no banco (billing_apply_payment): duplicatas e reentregas não renovam em dobro.
 * Falhas de API ou de gravação LANÇAM erro → a rota responde 500 e o Mercado Pago reenvia.
 */
export type MpNotification = { type?: string; topic?: string; action?: string; data?: { id?: string | number } };

export interface MpApi {
  getPayment(id: string): Promise<{ id: number | string; status: string; transaction_amount: number; external_reference?: string; date_approved?: string | null; metadata?: Record<string, unknown> }>;
  getAuthorizedPayment(id: string): Promise<{ id: number | string; preapproval_id: string; status: string; transaction_amount: number; payment?: { id: number | string; status: string } | null }>;
  getPreapproval(id: string): Promise<{ id: string; status: string; external_reference?: string }>;
}
export type Sub = { id: string; user_id: string; status: string; price_cents: number; provider_subscription_id: string | null };
export type Charge = { id: string; subscription_id: string; amount_cents: number; status: string };
export interface BillingRepo {
  subById(id: string): Promise<Sub | null>;
  subByPreapproval(id: string): Promise<Sub | null>;
  chargeById(id: string): Promise<Charge | null>;
  linkPreapproval(subId: string, preapprovalId: string): Promise<void>;
  applyPayment(a: { subscriptionId: string; paymentId: string; status: string; amountCents: number; method: "card" | "pix"; paidAt: string | null; chargeId: string | null }): Promise<string>;
  markCanceledByProvider(subId: string): Promise<void>;
}
export type Outcome = { outcome: string; detail?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cents = (v: number) => Math.round(Number(v) * 100);

export function notificationTopic(n: MpNotification) {
  return (n.type ?? n.topic ?? "").replace(/^subscription_preapproval_plan$/, "ignored");
}
export function notificationKey(n: MpNotification) {
  return `${notificationTopic(n)}:${n.data?.id ?? "?"}:${n.action ?? ""}`;
}

async function applyMpPayment(api: MpApi, repo: BillingRepo, paymentId: string, hintSub?: Sub | null): Promise<Outcome> {
  const p = await api.getPayment(paymentId);
  const ext = p.external_reference ?? "";
  let sub: Sub | null = hintSub ?? null;
  let charge: Charge | null = null;
  let method: "card" | "pix" = "card";
  if (ext.startsWith("charge:") && UUID.test(ext.slice(7))) {
    charge = await repo.chargeById(ext.slice(7));
    if (!charge) return { outcome: "unknown_charge", detail: ext };
    sub = await repo.subById(charge.subscription_id);
    method = "pix";
  } else if (ext.startsWith("sub:") && UUID.test(ext.slice(4))) {
    sub = await repo.subById(ext.slice(4));
  } else if (!sub && typeof p.metadata?.preapproval_id === "string") {
    sub = await repo.subByPreapproval(p.metadata.preapproval_id);
  }
  if (!sub) return { outcome: "unknown_subscription", detail: ext || String(p.id) };
  const expected = charge ? charge.amount_cents : sub.price_cents;
  // valor menor que o cobrado não libera acesso (proteção contra manipulação)
  if (p.status === "approved" && cents(p.transaction_amount) < expected) {
    await repo.applyPayment({ subscriptionId: sub.id, paymentId: String(p.id), status: "pending_review", amountCents: cents(p.transaction_amount), method, paidAt: null, chargeId: charge?.id ?? null });
    return { outcome: "amount_mismatch", detail: `${cents(p.transaction_amount)} < ${expected}` };
  }
  const r = await repo.applyPayment({ subscriptionId: sub.id, paymentId: String(p.id), status: p.status, amountCents: cents(p.transaction_amount), method, paidAt: p.date_approved ?? null, chargeId: charge?.id ?? null });
  return { outcome: r };
}

export async function processMpNotification(api: MpApi, repo: BillingRepo, n: MpNotification): Promise<Outcome> {
  const id = n.data?.id != null ? String(n.data.id) : "";
  if (!id) return { outcome: "ignored", detail: "sem data.id" };
  switch (notificationTopic(n)) {
    case "payment":
      return applyMpPayment(api, repo, id);
    case "subscription_authorized_payment": {
      const ap = await api.getAuthorizedPayment(id);
      const sub = await repo.subByPreapproval(ap.preapproval_id);
      if (!sub) return { outcome: "unknown_subscription", detail: ap.preapproval_id };
      if (!ap.payment?.id) return { outcome: "recorded", detail: `fatura ${ap.status} sem pagamento` };
      return applyMpPayment(api, repo, String(ap.payment.id), sub);
    }
    case "subscription_preapproval": {
      const pre = await api.getPreapproval(id);
      let sub = await repo.subByPreapproval(pre.id);
      const ext = pre.external_reference ?? "";
      if (!sub && ext.startsWith("sub:") && UUID.test(ext.slice(4))) {
        sub = await repo.subById(ext.slice(4));
        if (sub && !sub.provider_subscription_id) await repo.linkPreapproval(sub.id, pre.id);
      }
      if (!sub) return { outcome: "unknown_subscription", detail: pre.id };
      if (pre.status === "cancelled" && !["canceled", "expired"].includes(sub.status)) {
        await repo.markCanceledByProvider(sub.id);
        return { outcome: "canceled" };
      }
      return { outcome: "recorded", detail: `preapproval ${pre.status}` };
    }
    default:
      return { outcome: "ignored", detail: `tópico ${notificationTopic(n) || "desconhecido"}` };
  }
}

/**
 * Conferência de reserva: procura no Mercado Pago pagamentos aprovados da referência e aplica pelo mesmo caminho do aviso.
 * Repetir é seguro (billing_apply_payment é idempotente). Devolve quantos pagamentos novos foram aplicados.
 */
export async function reconcile(api: MpApi & { searchPayments(ref: string): Promise<{ id: number | string; status: string }[]> }, repo: BillingRepo, ref: string) {
  let applied = 0;
  for (const p of await api.searchPayments(ref)) {
    if (p.status !== "approved") continue;
    const { outcome } = await applyMpPayment(api, repo, String(p.id));
    if (outcome === "applied" || outcome === "reactivated") applied++;
  }
  return applied;
}
