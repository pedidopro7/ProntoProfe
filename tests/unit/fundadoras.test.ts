import { describe, expect, it } from "vitest";
import { mensagemConvite } from "@/lib/fundadoras";

describe("fundadoras", () => {
  it("convite traz o e-mail da compra, o link e a data", () => {
    const m = mensagemConvite("Ana Souza", "ana@x.com", "https://site", "01/02/2027");
    for (const t of ["Olá, Ana!", "ana@x.com", "https://site/cadastrar", "01/02/2027"]) expect(m).toContain(t);
  });
});
