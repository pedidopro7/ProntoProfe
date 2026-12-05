/**
 * Processamento de eventos do Asaas, independente de framework (testável com repositório em memória).
 * Regras:
 *  - Qualquer falha de gravação LANÇA erro → a rota responde 500, o evento fica sem processed_at e o Asaas reenvia.
 *  - Eventos fora de ordem não regridem a assinatura (atraso antigo não derruba quem já pagou; período nunca encolhe).
 *  - Assinatura localizada pelo ID do Asaas ou, como reserva, pelo externalReference (ID interno), vinculando o ID.
 */
import { addCycle } from "./billing-events";
import { mapPaymentStatus } from "./asaas-status";

export type AsaasPayload = {
  id?: string; event: string;
  payment?: { id: string; subscription?: string; externalReference?: string; value: number; netValue?: number; billingType?: string; status: string; dueDate?: string; paymentDate?: string; confirmedDate?: string; invoiceUrl?: string };
  subscription?: { id: string; externalReference?: string };
};

export type SubRow = {
  id: string; user_id: string; status: string; provider_subscription_id: string | null;
  current_period_start: string | null; current_period_end: string | null; interval: "monthly" | "yearly";
};

export interface BillingRepo {
  findSubByProviderId(providerId: string): Promise<SubRow | null>;
  findSubById(id: string): Promise<SubRow | null>;
  linkProvider(subId: string, providerId: string): Promise<void>;
  upsertPayment(row: Record<string, unknown>): Promise<void>;
  updateSub(subId: string, patch: Record<string, unknown>): Promise<void>;
  notify(userId: string, title: string, body: string): Promise<void>;
}

export type ProcessResult = { outcome: "processed" | "ignored" | "unknown_subscription"; detail?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day = (iso: string) => new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso).getTime();

export function eventKey(body: AsaasPayload) {
  return body.id ?? `${body.event}:${body.payment?.id ?? body.subscription?.id}:${body.payment?.status ?? ""}`;
}

export async function processAsaasEvent(repo: BillingRepo, body: AsaasPayload, now = new Date()): Promise<ProcessResult> {
  const providerSubId = body.payment?.subscription ?? body.subscription?.id;
  const extRef = body.payment?.externalReference ?? body.subscription?.externalReference;
  let sub = providerSubId ? await repo.findSubByProviderId(providerSubId) : null;
  if (!sub && extRef && UUID.test(extRef)) {
    sub = await repo.findSubById(extRef);
    if (sub && providerSubId && !sub.provider_subscription_id) { await repo.linkProvider(sub.id, providerSubId); sub.provider_subscription_id = providerSubId; }
  }
  if (!sub) return { outcome: "unknown_subscription", detail: `assinatura não encontrada (${providerSubId ?? extRef ?? "sem referência"})` };

  const p = body.payment;
  if (p) {
    const status = mapPaymentStatus(p.status);
    await repo.upsertPayment({
      provider: "asaas", provider_payment_id: p.id, subscription_id: sub.id, user_id: sub.user_id,
      amount_cents: Math.round(p.value * 100), net_amount_cents: p.netValue != null ? Math.round(p.netValue * 100) : null,
      billing_type: p.billingType ?? null, status, due_date: p.dueDate ?? null,
      paid_at: ["confirmed", "received"].includes(status) ? new Date(p.confirmedDate ?? p.paymentDate ?? now.toISOString()).toISOString() : null,
      invoice_url: p.invoiceUrl ?? null,
    });
  }

  const today = now.toISOString().slice(0, 10);
  const curEnd = sub.current_period_end ? day(sub.current_period_end) : 0;

  switch (body.event) {
    case "PAYMENT_CONFIRMED":
    case "PAYMENT_RECEIVED": {
      if (sub.status === "expired") return { outcome: "ignored", detail: "assinatura expirada (estorno)" };
      const base = p?.dueDate && p.dueDate > today ? p.dueDate : today;
      const newEnd = addCycle(base, sub.interval);
      // período nunca encolhe (evento antigo chegando depois de um mais novo)
      if (curEnd && day(newEnd) <= curEnd && sub.status === "active") return { outcome: "ignored", detail: "pagamento já refletido no período" };
      const patch: Record<string, unknown> = { current_period_end: day(newEnd) > curEnd ? newEnd : sub.current_period_end };
      if (sub.status !== "canceled") { patch.status = "active"; patch.current_period_start = new Date(base + "T00:00:00Z").toISOString(); }
      await repo.updateSub(sub.id, patch);
      if (sub.status !== "active") await repo.notify(sub.user_id, "Pagamento confirmado", "Sua assinatura está ativa. Bom trabalho!");
      return { outcome: "processed" };
    }
    case "PAYMENT_OVERDUE": {
      if (!["active", "trialing", "pending"].includes(sub.status)) return { outcome: "ignored", detail: `status atual ${sub.status}` };
      // atraso de uma cobrança cujo período já foi pago (evento fora de ordem) não derruba o acesso
      if (p?.dueDate && curEnd && curEnd > day(p.dueDate) + 864e5) return { outcome: "ignored", detail: "cobrança já coberta por pagamento posterior" };
      await repo.updateSub(sub.id, { status: "past_due" });
      await repo.notify(sub.user_id, "Pagamento em atraso", "Regularize a fatura para manter seu acesso.");
      return { outcome: "processed" };
    }
    case "PAYMENT_REFUNDED":
    case "PAYMENT_CHARGEBACK_REQUESTED":
      await repo.updateSub(sub.id, { status: "expired" });
      return { outcome: "processed" };
    case "SUBSCRIPTION_DELETED":
    case "SUBSCRIPTION_INACTIVATED":
      if (["canceled", "expired"].includes(sub.status)) return { outcome: "ignored", detail: "já cancelada" };
      await repo.updateSub(sub.id, { status: "canceled", canceled_at: now.toISOString() });
      return { outcome: "processed" };
    default:
      return { outcome: p ? "processed" : "ignored", detail: p ? "pagamento registrado" : "evento sem efeito" };
  }
}
