import "server-only";

/**
 * Cliente mínimo da API do Mercado Pago.
 * - Cartão recorrente: Assinaturas sem plano associado (/preapproval), o professor autoriza no checkout do MP.
 * - Pix avulso: Checkout Pro (/checkout/preferences) restrito a Pix, uma preferência por vencimento.
 * Dados de cartão nunca passam pelo ProntoProfe. Toda criação usa X-Idempotency-Key.
 */
const API = () => process.env.MP_API_URL || "https://api.mercadopago.com";

export function mpConfigured() { return Boolean(process.env.MP_ACCESS_TOKEN); }
export function mpEnv(): "sandbox" | "production" { return process.env.MP_ENV === "production" ? "production" : "sandbox"; }
/** Cobrança real só com MP_ENV=production E app_settings.billing.charge_real_payments = true. */
export function mpChargingAllowed(chargeRealPayments: boolean) { return mpEnv() === "sandbox" || chargeRealPayments === true; }

export class MpError extends Error { constructor(msg: string, public status: number) { super(msg); } }

async function call<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const { idempotencyKey, ...rest } = init;
  const res = await fetch(API() + path, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
      ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {}),
      ...(rest.headers || {}),
    },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new MpError(body?.message || body?.error || `Mercado Pago HTTP ${res.status}`, res.status);
  return body as T;
}

export type MpPreapproval = { id: string; status: string; init_point?: string; external_reference?: string; payer_email?: string; auto_recurring?: { transaction_amount: number } };
export type MpPayment = { id: number | string; status: string; status_detail?: string; transaction_amount: number; external_reference?: string; date_approved?: string | null; payment_type_id?: string; metadata?: Record<string, unknown> };
export type MpAuthorizedPayment = { id: number | string; preapproval_id: string; status: string; transaction_amount: number; payment?: { id: number | string; status: string } | null };
export type MpPreference = { id: string; init_point: string; sandbox_init_point?: string };

export function createPreapproval(i: { subscriptionId: string; reason: string; amount: number; payerEmail: string; backUrl: string; yearly?: boolean }) {
  return call<MpPreapproval>("/preapproval", {
    method: "POST", idempotencyKey: `sub-${i.subscriptionId}`,
    body: JSON.stringify({
      reason: i.reason, external_reference: `sub:${i.subscriptionId}`, payer_email: i.payerEmail, back_url: i.backUrl, status: "pending",
      auto_recurring: { frequency: i.yearly ? 12 : 1, frequency_type: "months", transaction_amount: i.amount, currency_id: "BRL" },
    }),
  });
}
export const getPreapproval = (id: string) => call<MpPreapproval>(`/preapproval/${encodeURIComponent(id)}`);
export const cancelPreapproval = (id: string) =>
  call<MpPreapproval>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
export const getPayment = (id: string) => call<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);
/** Pagamentos com a nossa referência (charge:… ou sub:…): conferência de reserva quando um aviso do Mercado Pago não chega. */
export const searchPayments = async (ref: string) =>
  (await call<{ results?: MpPayment[] }>(`/v1/payments/search?sort=date_created&criteria=desc&range=date_created&begin_date=NOW-30DAYS&end_date=NOW&limit=30&external_reference=${encodeURIComponent(ref)}`)).results ?? [];
export const getAuthorizedPayment = (id: string) => call<MpAuthorizedPayment>(`/authorized_payments/${encodeURIComponent(id)}`);

export function createPixPreference(i: { chargeId: string; title: string; amount: number; payerEmail: string; notificationUrl: string; backUrl: string; expiresAt: Date }) {
  return call<MpPreference>("/checkout/preferences", {
    method: "POST", idempotencyKey: `charge-${i.chargeId}`,
    body: JSON.stringify({
      items: [{ id: i.chargeId, title: i.title, quantity: 1, unit_price: i.amount, currency_id: "BRL" }],
      payer: { email: i.payerEmail },
      external_reference: `charge:${i.chargeId}`,
      notification_url: i.notificationUrl,
      back_urls: { success: i.backUrl, pending: i.backUrl, failure: i.backUrl }, auto_return: "approved",
      payment_methods: { excluded_payment_types: [{ id: "credit_card" }, { id: "debit_card" }, { id: "ticket" }, { id: "atm" }, { id: "prepaid_card" }], installments: 1 },
      expires: true, expiration_date_to: i.expiresAt.toISOString(), date_of_expiration: i.expiresAt.toISOString(),
      statement_descriptor: "PRONTOPROFE",
    }),
  });
}
