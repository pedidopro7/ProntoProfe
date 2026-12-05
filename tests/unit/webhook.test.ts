import { describe, it, expect } from "vitest";
import { processAsaasEvent, type BillingRepo, type SubRow, type AsaasPayload } from "@/lib/asaas-webhook";

function memRepo(sub: Partial<SubRow> = {}, fail: { payment?: boolean; sub?: boolean } = {}) {
  const state: { sub: SubRow; payments: Record<string, Record<string, unknown>>; notes: string[] } = {
    sub: { id: "11111111-1111-4111-8111-111111111111", user_id: "u1", status: "pending", provider_subscription_id: "sub_A", current_period_start: null, current_period_end: null, interval: "monthly", ...sub },
    payments: {}, notes: [],
  };
  const repo: BillingRepo = {
    findSubByProviderId: async (v) => (state.sub.provider_subscription_id === v ? { ...state.sub } : null),
    findSubById: async (v) => (state.sub.id === v ? { ...state.sub } : null),
    linkProvider: async (_id, pid) => { state.sub.provider_subscription_id = pid; },
    upsertPayment: async (row) => { if (fail.payment) throw new Error("gravar pagamento: timeout"); state.payments[String(row.provider_payment_id)] = row; },
    updateSub: async (_id, patch) => { if (fail.sub) throw new Error("atualizar assinatura: falha"); Object.assign(state.sub, patch); },
    notify: async (_u, t) => { state.notes.push(t); },
  };
  return { repo, state };
}
const pay = (event: string, id: string, dueDate: string, status = "CONFIRMED"): AsaasPayload => ({ event, payment: { id, subscription: "sub_A", value: 39.9, status, dueDate } });
const now = new Date("2026-12-05T12:00:00Z");

describe("webhook Asaas — ciclo de assinatura", () => {
  it("checkout → confirmação libera acesso por um ciclo", async () => {
    const { repo, state } = memRepo();
    const r = await processAsaasEvent(repo, pay("PAYMENT_CONFIRMED", "pay_1", "2026-12-05"), now);
    expect(r.outcome).toBe("processed");
    expect(state.sub.status).toBe("active");
    expect(state.sub.current_period_end!.slice(0, 10)).toBe("2027-01-05");
    expect(state.payments.pay_1.status).toBe("confirmed");
  });
  it("renovação estende o período a partir do novo vencimento", async () => {
    const { repo, state } = memRepo({ status: "active", current_period_end: "2027-01-05T12:00:00Z" });
    await processAsaasEvent(repo, pay("PAYMENT_RECEIVED", "pay_2", "2027-01-05", "RECEIVED"), new Date("2027-01-05T15:00:00Z"));
    expect(state.sub.current_period_end!.slice(0, 10)).toBe("2027-02-05");
  });
  it("atraso → past_due; pagamento posterior reativa", async () => {
    const { repo, state } = memRepo({ status: "active", current_period_end: "2027-01-05T12:00:00Z" });
    await processAsaasEvent(repo, pay("PAYMENT_OVERDUE", "pay_2", "2027-01-05", "OVERDUE"), new Date("2027-01-08T12:00:00Z"));
    expect(state.sub.status).toBe("past_due");
    await processAsaasEvent(repo, pay("PAYMENT_RECEIVED", "pay_2", "2027-01-05", "RECEIVED"), new Date("2027-01-09T12:00:00Z"));
    expect(state.sub.status).toBe("active");
  });
  it("cancelamento mantém o fim do período pago; estorno expira", async () => {
    const { repo, state } = memRepo({ status: "active", current_period_end: "2027-01-05T12:00:00Z" });
    await processAsaasEvent(repo, { event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_A" } }, now);
    expect(state.sub.status).toBe("canceled");
    expect(state.sub.current_period_end).toBe("2027-01-05T12:00:00Z");
    await processAsaasEvent(repo, pay("PAYMENT_REFUNDED", "pay_1", "2026-12-05", "REFUNDED"), now);
    expect(state.sub.status).toBe("expired");
  });
});

describe("webhook Asaas — robustez", () => {
  it("evento duplicado não estende o período duas vezes", async () => {
    const { repo, state } = memRepo();
    const ev = pay("PAYMENT_CONFIRMED", "pay_1", "2026-12-05");
    await processAsaasEvent(repo, ev, now);
    const r = await processAsaasEvent(repo, ev, now);
    expect(r.outcome).toBe("ignored");
    expect(state.sub.current_period_end!.slice(0, 10)).toBe("2027-01-05");
  });
  it("atraso antigo chegando depois do pagamento seguinte não derruba o acesso", async () => {
    const { repo, state } = memRepo({ status: "active", current_period_end: "2027-02-05T00:00:00Z" });
    const r = await processAsaasEvent(repo, pay("PAYMENT_OVERDUE", "pay_old", "2026-12-05", "OVERDUE"), now);
    expect(r.outcome).toBe("ignored");
    expect(state.sub.status).toBe("active");
  });
  it("confirmação antiga fora de ordem não encolhe o período", async () => {
    const { repo, state } = memRepo({ status: "active", current_period_end: "2027-02-05T00:00:00Z" });
    await processAsaasEvent(repo, pay("PAYMENT_CONFIRMED", "pay_old", "2026-12-05"), now);
    expect(state.sub.current_period_end).toBe("2027-02-05T00:00:00Z");
  });
  it("falha ao gravar pagamento LANÇA erro (rota responde 500 e o Asaas reenvia)", async () => {
    const { repo, state } = memRepo({}, { payment: true });
    await expect(processAsaasEvent(repo, pay("PAYMENT_CONFIRMED", "pay_1", "2026-12-05"), now)).rejects.toThrow(/gravar pagamento/);
    expect(state.sub.status).toBe("pending");
  });
  it("falha ao atualizar assinatura LANÇA erro", async () => {
    const { repo } = memRepo({}, { sub: true });
    await expect(processAsaasEvent(repo, pay("PAYMENT_CONFIRMED", "pay_1", "2026-12-05"), now)).rejects.toThrow(/atualizar assinatura/);
  });
  it("localiza pela referência externa quando o ID do Asaas ainda não foi gravado", async () => {
    const { repo, state } = memRepo({ provider_subscription_id: null });
    const ev = pay("PAYMENT_CONFIRMED", "pay_1", "2026-12-05");
    ev.payment!.externalReference = state.sub.id;
    expect((await processAsaasEvent(repo, ev, now)).outcome).toBe("processed");
    expect(state.sub.provider_subscription_id).toBe("sub_A");
  });
  it("assinatura desconhecida não é marcada como processada", async () => {
    const { repo } = memRepo({ provider_subscription_id: "outra" });
    expect((await processAsaasEvent(repo, pay("PAYMENT_CONFIRMED", "pay_x", "2026-12-05"), now)).outcome).toBe("unknown_subscription");
  });
});
