import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext (redirecionamento após login)", () => {
  it("aceita caminhos internos", () => {
    expect(safeNext("/app/atividades?ano=1")).toBe("/app/atividades?ano=1");
    expect(safeNext("/onboarding")).toBe("/onboarding");
  });
  it("recusa destinos externos e variações normalizadas pelo navegador", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\\/evil.com", "https://evil.com", "evil.com", "/ /evil.com", "\\\\evil.com", "", null])
      expect(safeNext(bad as string | null)).toBe("/app");
  });
});

import { todaySP } from "@/lib/format";
describe("todaySP", () => {
  it("usa o fuso de São Paulo, não UTC", () => {
    expect(todaySP(new Date("2026-12-10T01:30:00Z"))).toBe("2026-12-09"); // 22h30 em SP
    expect(todaySP(new Date("2026-12-10T12:00:00Z"))).toBe("2026-12-10");
  });
});

import { deviceName } from "@/lib/format";
describe("deviceName", () => {
  it("resume o user-agent", () => {
    expect(deviceName("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36")).toBe("Chrome · Windows");
    expect(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")).toBe("Safari · iPhone");
    expect(deviceName(null)).toBe("Dispositivo");
  });
});
