/** Regras puras de conciliação (testáveis): evento do gateway → efeito na assinatura. */
export type SubUpdate = { status?: "active" | "past_due" | "canceled" | "expired"; periodStart?: string; periodEnd?: string } | null;

export function addCycle(dateIso: string, cycle: "monthly" | "yearly") {
  const d = new Date(dateIso + "T12:00:00Z");
  if (cycle === "yearly") d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString();
}

export function subscriptionEffect(event: string, payment: { dueDate?: string } | undefined, cycle: "monthly" | "yearly", today = new Date()): SubUpdate {
  switch (event) {
    case "PAYMENT_CONFIRMED":
    case "PAYMENT_RECEIVED": {
      const base = payment?.dueDate && payment.dueDate > today.toISOString().slice(0, 10) ? payment.dueDate : today.toISOString().slice(0, 10);
      return { status: "active", periodStart: new Date(base + "T00:00:00Z").toISOString(), periodEnd: addCycle(base, cycle) };
    }
    case "PAYMENT_OVERDUE":
      return { status: "past_due" };
    case "PAYMENT_REFUNDED":
    case "PAYMENT_CHARGEBACK_REQUESTED":
      return { status: "expired" };
    case "SUBSCRIPTION_DELETED":
    case "SUBSCRIPTION_INACTIVATED":
      return { status: "canceled" };
    default:
      return null;
  }
}
