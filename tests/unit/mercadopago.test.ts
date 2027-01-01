import { describe, it, expect } from "vitest";
import { verifyMpSignature, signMpForTest } from "@/lib/mp-signature";
import { processMpNotification, notificationKey, reconcile, type BillingRepo, type MpApi, type Sub } from "@/lib/mp-webhook";

const SECRET = "segredo-de-teste";
describe("assinatura do webhook (x-signature)", () => {
  const ts = String(Date.now());
  it("aceita assinatura válida e rejeita adulterada, ausente ou antiga", () => {
    const sig = signMpForTest("123456", "req-1", ts, SECRET);
    expect(verifyMpSignature({ signature: sig, requestId: "req-1", dataId: "123456", secret: SECRET, maxAgeSeconds: 60 })).toBe(true);
    expect(verifyMpSignature({ signature: sig, requestId: "req-2", dataId: "123456", secret: SECRET })).toBe(false);
    expect(verifyMpSignature({ signature: sig, requestId: "req-1", dataId: "999", secret: SECRET })).toBe(false);
    expect(verifyMpSignature({ signature: sig, requestId: "req-1", dataId: "123456", secret: "outro" })).toBe(false);
    expect(verifyMpSignature({ signature: null, requestId: "req-1", dataId: "123456", secret: SECRET })).toBe(false);
    const old = signMpForTest("1", "r", String(Date.now() - 3 * 864e5), SECRET);
    expect(verifyMpSignature({ signature: old, requestId: "r", dataId: "1", secret: SECRET, maxAgeSeconds: 86400 })).toBe(false);
  });
  it("id alfanumérico é comparado em minúsculas", () => {
    const sig = signMpForTest("ABC123", "r", ts, SECRET);
    expect(verifyMpSignature({ signature: sig, requestId: "r", dataId: "ABC123", secret: SECRET })).toBe(true);
  });
});

function fixture(opts: { payStatus?: string; amount?: number; ext?: string; preStatus?: string; failApply?: boolean } = {}) {
  const sub: Sub = { id: "11111111-1111-4111-8111-111111111111", user_id: "u", status: "pending", price_cents: 3990, provider_subscription_id: "pre_1" };
  const charge = { id: "22222222-2222-4222-8222-222222222222", subscription_id: sub.id, amount_cents: 3990, status: "pending" };
  const applied: string[] = []; const calls: Record<string, unknown>[] = [];
  let canceled = false;
  const api: MpApi = {
    getPayment: async (id) => ({ id, status: opts.payStatus ?? "approved", transaction_amount: opts.amount ?? 39.9, external_reference: opts.ext ?? `sub:${sub.id}`, date_approved: "2026-12-05T10:00:00Z" }),
    getAuthorizedPayment: async (id) => ({ id, preapproval_id: "pre_1", status: "processed", transaction_amount: 39.9, payment: { id: "pay_card_1", status: "approved" } }),
    getPreapproval: async (id) => ({ id, status: opts.preStatus ?? "authorized", external_reference: `sub:${sub.id}` }),
  };
  const repo: BillingRepo = {
    subById: async (id) => (id === sub.id ? sub : null),
    subByPreapproval: async (id) => (id === sub.provider_subscription_id ? sub : null),
    chargeById: async (id) => (id === charge.id ? charge : null),
    linkPreapproval: async () => {},
    applyPayment: async (a) => {
      calls.push(a);
      if (opts.failApply) throw new Error("aplicar pagamento: timeout");
      if (a.status !== "approved") return "recorded";
      if (applied.includes(a.paymentId)) return "duplicate"; // espelha applied_at do banco
      applied.push(a.paymentId); return "applied";
    },
    markCanceledByProvider: async () => { canceled = true; },
  };
  return { api, repo, applied, calls, sub, charge, get canceled() { return canceled; } };
}

describe("processamento de notificações", () => {
  it("cartão: pagamento aprovado da assinatura libera acesso", async () => {
    const f = fixture();
    expect((await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pay_1" } })).outcome).toBe("applied");
  });
  it("notificação duplicada não renova em dobro", async () => {
    const f = fixture();
    await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pay_1" } });
    expect((await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pay_1" } })).outcome).toBe("duplicate");
    expect(f.applied).toEqual(["pay_1"]);
  });
  it("mesmo pagamento via payment e via authorized_payment conta uma vez", async () => {
    const f = fixture();
    await processMpNotification(f.api, f.repo, { type: "subscription_authorized_payment", data: { id: "ap_1" } });
    const f2 = await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pay_card_1" } });
    expect(f2.outcome).toBe("duplicate");
  });
  it("Pix: pagamento da cobrança aplica com a cobrança vinculada", async () => {
    const f = fixture({ ext: "charge:22222222-2222-4222-8222-222222222222" });
    expect((await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pix_1" } })).outcome).toBe("applied");
    expect(f.calls[0]).toMatchObject({ method: "pix", chargeId: "22222222-2222-4222-8222-222222222222" });
  });
  it("valor pago menor que o cobrado não libera acesso", async () => {
    const f = fixture({ amount: 1 });
    expect((await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pay_1" } })).outcome).toBe("amount_mismatch");
    expect(f.applied).toEqual([]);
  });
  it("pagamento pendente/recusado só registra", async () => {
    const f = fixture({ payStatus: "rejected" });
    expect((await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pay_1" } })).outcome).toBe("recorded");
  });
  it("preapproval cancelada no Mercado Pago marca cancelamento (acesso até o fim do período)", async () => {
    const f = fixture({ preStatus: "cancelled" });
    expect((await processMpNotification(f.api, f.repo, { type: "subscription_preapproval", data: { id: "pre_1" } })).outcome).toBe("canceled");
    expect(f.canceled).toBe(true);
  });
  it("falha de gravação propaga erro (rota responde 500 e o MP reenvia)", async () => {
    const f = fixture({ failApply: true });
    await expect(processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pay_1" } })).rejects.toThrow(/aplicar pagamento/);
  });
  it("referência desconhecida não é marcada como processada", async () => {
    const f = fixture({ ext: "pedido-de-outra-loja" });
    expect((await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "x" } })).outcome).toBe("unknown_subscription");
  });
  it("chave de evento estável para deduplicação", () => {
    expect(notificationKey({ type: "payment", action: "payment.updated", data: { id: 5 } })).toBe("payment:5:payment.updated");
  });
});

describe("conferência de reserva (aviso que não chegou)", () => {
  const ref = "charge:22222222-2222-4222-8222-222222222222";
  const found = (...p: [string, string][]) => async () => p.map(([id, status]) => ({ id, status }));
  it("aplica só pagamentos aprovados, uma única vez", async () => {
    const f = fixture({ ext: ref });
    const api = { ...f.api, searchPayments: found(["pix_1", "approved"], ["pix_2", "pending"], ["pix_3", "rejected"]) };
    expect(await reconcile(api, f.repo, ref)).toBe(1);
    expect(f.applied).toEqual(["pix_1"]);
    expect(await reconcile(api, f.repo, ref)).toBe(0); // repetir não renova em dobro
  });
  it("não conta o que já veio pelo aviso nem valor menor que o cobrado", async () => {
    const f = fixture({ ext: ref });
    await processMpNotification(f.api, f.repo, { type: "payment", data: { id: "pix_1" } });
    expect(await reconcile({ ...f.api, searchPayments: found(["pix_1", "approved"]) }, f.repo, ref)).toBe(0);
    const low = fixture({ ext: ref, amount: 1 });
    expect(await reconcile({ ...low.api, searchPayments: found(["pix_9", "approved"]) }, low.repo, ref)).toBe(0);
    expect(low.applied).toEqual([]);
  });
  it("sem pagamento encontrado, nada muda", async () => {
    const f = fixture();
    expect(await reconcile({ ...f.api, searchPayments: async () => [] }, f.repo, ref)).toBe(0);
    expect(f.calls).toEqual([]);
  });
});
