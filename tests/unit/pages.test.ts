import { describe, it, expect } from "vitest";
import { pageList } from "@/lib/pages";
import { getQuota, activityKey } from "@/lib/quota";
import { typeLabel } from "@/lib/constants";

describe("paginação numerada", () => {
  it("poucas páginas aparecem todas", () => expect(pageList(2, 4)).toEqual([1, 2, 3, 4]));
  it("primeira, atual e última sempre aparecem, em no máximo 5 posições", () => {
    for (let n = 1; n <= 30; n++) for (let p = 1; p <= n; p++) {
      const l = pageList(p, n);
      expect(l.length).toBeLessThanOrEqual(5); expect(l).toContain(p); expect(l).toContain(1); expect(l).toContain(n);
    }
  });
});
describe("limite de atividades do mês", () => {
  const db = (data: unknown, error: unknown = null) => ({ rpc: async () => ({ data, error }) }) as never;
  it("mostra quanto falta e o mês certo, inclusive na virada do ano", async () => {
    expect(await getQuota(db({ limit: 10, used: 3, resets_on: "2027-01-01" }))).toMatchObject({ left: 7, month: "dezembro" });
    expect(await getQuota(db({ limit: 10, used: 12, resets_on: "2027-02-01" }))).toMatchObject({ left: 0, month: "janeiro" });
  });
  it("sem limite não tem saldo; falha na consulta não inventa número", async () => {
    expect((await getQuota(db({ limit: null, used: 3, resets_on: "2027-02-01" })))?.left).toBeNull();
    expect(await getQuota(db(null, { message: "x" }))).toBeNull();
  });
  it("letra comum e MAIÚSCULA são a mesma atividade", () => {
    expect(activityKey({ code: "PP-M-01-02-B-01-V1-MAI", id: "a" })).toBe("PP-M-01-02-B-01-V1");
    expect(activityKey({ code: null, id: "a" })).toBe("a");
  });
  it("os tipos da tela de início têm nome", () => expect([typeLabel("caca-palavras"), typeLabel("cruzadinha"), typeLabel("diagnostica"), typeLabel(null)]).toEqual(["Caça-palavras", "Cruzadinha", "Diagnóstica", undefined]));
});
