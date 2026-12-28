import { describe, expect, it } from "vitest";
import { leadSchema, normalizaWhatsapp } from "@/lib/planner-lead";

const ok = { capa: "lousa", nome: " Ana ", serie_2027: "2º ano", whatsapp: "(11) 99999-0000", email: "ANA@exemplo.com", aceite_contato: "on" };
describe("pedido do planner", () => {
  it("normaliza telefone e e-mail", () => {
    expect(normalizaWhatsapp("+55 (11) 99999-0000")).toBe("11999990000");
    expect(normalizaWhatsapp("(55) 99999-0000")).toBe("55999990000"); // DDD 55 não é código do país
    expect(leadSchema.parse(ok)).toMatchObject({ nome: "Ana", email: "ana@exemplo.com", whatsapp: "11999990000", aceite_contato: true, aceite_novidades: false, origem: null });
  });
  it("recusa sem aceite, capa inválida ou telefone curto", () => {
    for (const x of [{ aceite_contato: undefined }, { capa: "x" }, { whatsapp: "119" }, { email: "ana" }]) expect(leadSchema.safeParse({ ...ok, ...x }).success).toBe(false);
  });
});
