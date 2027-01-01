import { scheduleISO } from "@/lib/format";
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { readFile } from "fs/promises";
import { isValidCpf } from "@/lib/cpf";
import { finalPrice, couponUsable } from "@/lib/pricing";
import { abbreviateName, slugify, brl, firstName } from "@/lib/format";
import { personalizePdf, footerText } from "@/lib/watermark";
import { subscriptionEffect, addCycle } from "@/lib/billing-events";
import { composeReport, clinicalTermsFound } from "@/lib/report-composer";
import { hmac, downloadCode, timingSafeEqualStr } from "@/lib/security";

const plan = { id: "p", price_cents: 4990, max_grades: 2, dual_position_addon_cents: 0, interval: "monthly" };
const coupon = (o: object = {}) => ({ percent_off: null, amount_off_cents: null, is_active: true, valid_from: null, valid_until: null, max_redemptions: null, redemptions: 0, ...o });

describe("CPF", () => {
  it("valida CPFs corretos e rejeita inválidos", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });
});

describe("preço", () => {
  it("aplica adicional de acúmulo configurável", () => {
    expect(finalPrice({ ...plan, dual_position_addon_cents: 1000 }, 2, null)).toBe(5990);
    expect(finalPrice({ ...plan, dual_position_addon_cents: 1000 }, 1, null)).toBe(4990);
  });
  it("aplica cupom percentual e fixo, nunca negativo", () => {
    expect(finalPrice(plan, 1, coupon({ percent_off: 20 }))).toBe(3992);
    expect(finalPrice(plan, 1, coupon({ amount_off_cents: 999999 }))).toBe(0);
  });
  it("ignora cupom expirado, inativo ou esgotado", () => {
    expect(couponUsable(coupon({ valid_until: "2000-01-01" }))).toBe(false);
    expect(couponUsable(coupon({ is_active: false }))).toBe(false);
    expect(couponUsable(coupon({ max_redemptions: 1, redemptions: 1 }))).toBe(false);
    expect(finalPrice(plan, 1, coupon({ percent_off: 50, is_active: false }))).toBe(4990);
  });
});

describe("formatação", () => {
  it("abrevia nomes sem expor sobrenomes completos", () => {
    expect(abbreviateName("Maria Aparecida Souza")).toBe("Maria A. S.");
    expect(abbreviateName("")).toBe("");
  });
  it("gera slugs sem acentos", () => expect(slugify("Leitura: A formiga e o vento!")).toBe("leitura-a-formiga-e-o-vento"));
  it("primeiro nome para a saudação", () => { expect(firstName(" ana paula")).toBe("Ana"); expect(firstName(null)).toBe("professor(a)"); });
  it("formata moeda em BRL", () => expect(brl(3990).replace(/\s/g, " ")).toBe("R$ 39,90"));
});

describe("identificação dos PDFs", () => {
  it("carimba todas as páginas e grava metadados de licença", async () => {
    const original = new Uint8Array(await readFile("content/demo/lp-fabula-formiga-vento.pdf"));
    const out = await personalizePdf(original, { holder: "Maria A. S.", licenseCode: "PP-008427", downloadCode: "D-ABCD-EFGH", date: "30/11/2026" });
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getSubject()).toContain("PP-008427");
    expect(doc.getKeywords()).toContain("D-ABCD-EFGH");
    expect(out.length).toBeGreaterThan(original.length);
  });
  it("rodapé contém licença e aviso, sem e-mail/CPF", () => {
    const t = footerText({ holder: "Maria A. S.", licenseCode: "PP-008427", downloadCode: "D-1", date: "x" });
    expect(t).toContain("PP-008427");
    expect(t).toContain("Redistribuição proibida");
    expect(t).not.toMatch(/@|\d{3}\.\d{3}\.\d{3}/);
  });
});

describe("conciliação de pagamentos", () => {
  const today = new Date("2026-11-30T12:00:00Z");
  it("pagamento confirmado ativa e estende o período", () => {
    const e = subscriptionEffect("PAYMENT_CONFIRMED", { dueDate: "2026-11-30" }, "monthly", today)!;
    expect(e.status).toBe("active");
    expect(e.periodEnd!.slice(0, 10)).toBe("2026-12-30");
  });
  it("atraso → past_due; estorno → expired; exclusão → canceled; evento desconhecido → nada", () => {
    expect(subscriptionEffect("PAYMENT_OVERDUE", undefined, "monthly", today)?.status).toBe("past_due");
    expect(subscriptionEffect("PAYMENT_REFUNDED", undefined, "monthly", today)?.status).toBe("expired");
    expect(subscriptionEffect("SUBSCRIPTION_DELETED", undefined, "monthly", today)?.status).toBe("canceled");
    expect(subscriptionEffect("PAYMENT_CREATED", undefined, "monthly", today)).toBeNull();
  });
  it("ciclo anual", () => expect(addCycle("2026-01-31", "yearly").slice(0, 10)).toBe("2027-01-31"));
});

describe("relatórios", () => {
  it("usa somente as observações informadas", () => {
    const body = composeReport("Parecer descritivo individual", { studentIdentifier: "M.A.S.", period: "1º bimestre", advances: "lê palavras simples; reconhece sílabas" });
    expect(body).toContain("M.A.S.");
    expect(body).toContain("Lê palavras simples.");
    expect(body).not.toContain("Aspectos em desenvolvimento");
  });
  it("detecta termos clínicos para alertar o professor", () => {
    expect(clinicalTermsFound({ difficulties: "acho que tem TDAH" })).toBe(true);
    expect(clinicalTermsFound({ difficulties: "precisa de apoio na leitura" })).toBe(false);
  });
});

describe("segurança", () => {
  it("hash estável e não reversível; códigos de download únicos", () => {
    expect(hmac("1.2.3.4")).toBe(hmac("1.2.3.4"));
    expect(hmac("1.2.3.4")).not.toContain("1.2.3.4");
    const codes = new Set(Array.from({ length: 500 }, downloadCode));
    expect(codes.size).toBe(500);
    expect(timingSafeEqualStr("abc", "abc")).toBe(true);
    expect(timingSafeEqualStr("abc", "abd")).toBe(false);
  });
});

describe("agendamento de publicação por dia", () => {
  const now = new Date("2027-01-02T02:00:00Z"); // ainda 01/01 às 23h em São Paulo
  it("vale a meia-noite de São Paulo e só a partir de amanhã", () => {
    expect(scheduleISO("2027-01-02", now)).toBe("2027-01-02T00:00:00-03:00");
    expect(scheduleISO("2027-01-01", now)).toBeNull();
    expect(scheduleISO("02/01/2027", now)).toBeNull();
    expect(scheduleISO("", now)).toBeNull();
  });
});
