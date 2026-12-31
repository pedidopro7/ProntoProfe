import { describe, it, expect } from "vitest";
import { readdirSync } from "fs";

describe("navegação da área logada", () => {
  // Next 15.5: loading.tsx + troca só de ?parâmetros trava o filtro (medido em 31/12/2026: ~40% dos toques sem efeito).
  it("não usa loading.tsx em páginas com filtros na URL (ver nav-progress.tsx)", () => {
    const files = readdirSync("src/app/app", { recursive: true }).map(String);
    expect(files.length).toBeGreaterThan(10);
    expect(files.filter((f) => /loading\.(tsx|jsx|ts|js)$/.test(f))).toEqual([]);
  });
});
