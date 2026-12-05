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
