import "server-only";

/**
 * Integração Asaas (gateway brasileiro: assinaturas recorrentes, Pix, boleto e cartão).
 * Os dados de cartão são digitados na fatura hospedada do Asaas — nunca passam pelo ProntoProfe.
 */
const API = () => process.env.ASAAS_API_URL || "https://api-sandbox.asaas.com/v3";

export function asaasConfigured() {
  return Boolean(process.env.ASAAS_API_KEY);
}
export function asaasIsSandbox() {
  return API().includes("sandbox");
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API() + path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "ProntoProfe",
      access_token: process.env.ASAAS_API_KEY!,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.errors?.map((e: { description: string }) => e.description).join("; ") || `Asaas HTTP ${res.status}`;
    throw new Error(msg);
  }
  return body as T;
}

export type AsaasCustomer = { id: string };
export type AsaasSubscription = { id: string; status: string; nextDueDate: string };
export type AsaasPayment = { id: string; invoiceUrl: string; status: string; dueDate: string; value: number };

export function createCustomer(input: { name: string; email: string; cpfCnpj: string; externalReference: string }) {
  return call<AsaasCustomer>("/customers", { method: "POST", body: JSON.stringify({ ...input, notificationDisabled: false }) });
}

export function createSubscription(input: {
  customer: string; value: number; cycle: "MONTHLY" | "YEARLY"; description: string; externalReference: string; nextDueDate: string;
}) {
  return call<AsaasSubscription>("/subscriptions", {
    method: "POST",
    body: JSON.stringify({ ...input, billingType: "UNDEFINED" }),
  });
}

export function listSubscriptionPayments(subscriptionId: string) {
  return call<{ data: AsaasPayment[] }>(`/subscriptions/${subscriptionId}/payments`);
}

export function cancelSubscription(subscriptionId: string) {
  return call<{ deleted: boolean }>(`/subscriptions/${subscriptionId}`, { method: "DELETE" });
}

export function updateSubscriptionValue(subscriptionId: string, value: number, description: string) {
  return call<AsaasSubscription>(`/subscriptions/${subscriptionId}`, {
    method: "PUT", body: JSON.stringify({ value, description, updatePendingPayments: true }),
  });
}

/** Mapeia status de cobrança do Asaas para o status interno. */
export function mapPaymentStatus(s: string) {
  switch (s) {
    case "CONFIRMED": return "confirmed";
    case "RECEIVED": case "RECEIVED_IN_CASH": return "received";
    case "OVERDUE": return "overdue";
    case "REFUNDED": case "REFUND_REQUESTED": case "CHARGEBACK_REQUESTED": return "refunded";
    case "DELETED": return "canceled";
    default: return "pending";
  }
}
