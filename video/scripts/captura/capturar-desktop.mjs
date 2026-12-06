// Captura da interface real (código do app rodando em http://localhost:3000 contra scripts/captura/mock.mjs).
// Uso: node video/scripts/captura/capturar-desktop.mjs video/public/ui
import { createRequire } from "module";
import { writeFileSync, mkdirSync } from "fs";
const require = createRequire(new URL("../../../package.json", import.meta.url));
const { chromium } = require("playwright");
const OUT = process.argv[2]; mkdirSync(OUT, { recursive: true });
const G2 = "a1787f89-11f8-4d66-b015-b338e8f2dbf8", G3 = "62858e34-ef82-4a08-8b30-035e3bb15ddf";
const MAT = "61904728-0daf-46fd-8340-4b19766f1098", MAT2 = "3e34d132-0239-485d-bbed-c4bd69623a26";
const session = { access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJleHAiOjQxMDI0NDQ4MDAsInJvbGUiOiJhdXRoZW50aWNhdGVkIiwiYXVkIjoiYXV0aGVudGljYXRlZCJ9.x", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: "r", user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "demo@prontoprofe.test" } };
const cookieVal = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
const browser = await chromium.launch();
const meta = {};
async function shoot(label, ctxOpts, shots) {
  const ctx = await browser.newContext({ ...ctxOpts, baseURL: "http://localhost:3000" });
  await ctx.addCookies([{ name: "sb-localhost-auth-token", value: cookieVal, url: "http://localhost:3000" }]);
  await ctx.addInitScript(() => { try { localStorage.setItem("pp_tour_v1", "1"); } catch {} });
  const page = await ctx.newPage();
  meta[label] = { viewport: page.viewportSize(), shots: {} };
  for (const [name, path, targets] of shots) {
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" });
    await page.mouse.move(-10, -10);
    await page.waitForTimeout(300);
    const boxes = {};
    for (const [k, sel] of Object.entries(targets ?? {})) {
      const loc = page.locator(sel).first();
      boxes[k] = await loc.boundingBox().catch(() => null);
    }
    await page.screenshot({ path: `${OUT}/${label}-${name}.png`, fullPage: true });
    meta[label].shots[name] = { url: page.url(), boxes };
    console.log(label, name, page.url(), JSON.stringify(boxes));
  }
  await ctx.close();
}
const shots = () => [
  ["d1-ano3", `/app?ano=${G3}`, { tab2: `section a:has-text("2º ano")`, tab3: `section a:has-text("3º ano")` }],
  ["d2-ano2", `/app?ano=${G2}`, { tab2: `section a:has-text("2º ano")`, mat: `a[href*="disciplina=matematica"]`, todas: `a:has-text("Todas as atividades")` }],
  ["d3-mat", `/app/atividades?ano=${G2}&disciplina=matematica`, { card: `a[href*="${MAT}"]`, chip: `a[href*="disciplina=matematica"]` }],
  ["d4-material", `/app/material/${MAT}`, { preview: `img[src*="previews"]`, title: "h1" }],
  ["d5-material2", `/app/material/${MAT2}`, { preview: `img[src*="previews"]`, title: "h1" }],
];
await shoot("desk", { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 }, shots());
writeFileSync(`${OUT}/meta.json`, JSON.stringify(meta, null, 1));
await browser.close();
