import { describe, it, expect } from "vitest";
import { pageList } from "@/lib/pages";
import { greeting } from "@/lib/format";

describe("paginação numerada", () => {
  it("poucas páginas aparecem todas", () => expect(pageList(2, 4)).toEqual([1, 2, 3, 4]));
  it("primeira, atual e última sempre aparecem, em no máximo 5 posições", () => {
    for (let n = 1; n <= 30; n++) for (let p = 1; p <= n; p++) {
      const l = pageList(p, n);
      expect(l.length).toBeLessThanOrEqual(5); expect(l).toContain(p); expect(l).toContain(1); expect(l).toContain(n);
    }
  });
});
describe("saudação no horário de São Paulo", () => {
  it.each([["2027-02-01T03:30:00Z", "Boa noite"], ["2027-02-01T06:00:00Z", "Boa noite"], ["2027-02-01T10:00:00Z", "Bom dia"], ["2027-02-01T15:00:00Z", "Boa tarde"], ["2027-02-01T21:00:00Z", "Boa noite"]])("%s → %s", (d, g) => expect(greeting(new Date(d))).toBe(g));
});
