// Captura do app em iPhone 13 (390×664 px CSS). Uso: node video/scripts/captura/capturar-celular.mjs video/public/ui
import { createRequire } from "module";
import { writeFileSync } from "fs";
const require = createRequire(new URL("../../../package.json", import.meta.url));
const { chromium, devices } = require("playwright");
const OUT = process.argv[2];
const G2 = "a1787f89-11f8-4d66-b015-b338e8f2dbf8", G3 = "62858e34-ef82-4a08-8b30-035e3bb15ddf";
const MAT = "61904728-0daf-46fd-8340-4b19766f1098";
const session = { access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJleHAiOjQxMDI0NDQ4MDAsInJvbGUiOiJhdXRoZW50aWNhdGVkIiwiYXVkIjoiYXV0aGVudGljYXRlZCJ9.x", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: "r", user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated" } };
const cookieVal = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3000" });
await ctx.addCookies([{ name: "sb-localhost-auth-token", value: cookieVal, url: "http://localhost:3000" }]);
await ctx.addInitScript(() => { try { localStorage.setItem("pp_tour_v1", "1"); } catch {} });
const page = await ctx.newPage();
const meta = { viewport: page.viewportSize(), shots: {} };
const list = [
  ["m1-ano3", `/app?ano=${G3}`, 0, { tab2: `section a:has-text("2º ano")` }],
  ["m2-ano2", `/app?ano=${G2}`, 0, { tab2: `section a:has-text("2º ano")` }],
  ["m2b-ano2-disc", `/app?ano=${G2}`, 400, { mat: `a[href*="disciplina=matematica"]` }],
  ["m3-mat", `/app/atividades?ano=${G2}&disciplina=matematica`, 0, {}],
  ["m3b-mat-card", `/app/atividades?ano=${G2}&disciplina=matematica`, 250, { card: `a[href*="${MAT}"]` }],
  ["m4-material", `/app/material/${MAT}`, 0, { preview: `img[src*="previews"]` }],
];
for (const [name, path, scroll, targets] of list) {
  await page.goto(path, { waitUntil: "load" }); await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.evaluate((y) => window.scrollTo(0, y), scroll); await page.waitForTimeout(600);
  const boxes = {};
  for (const [k, sel] of Object.entries(targets)) boxes[k] = await page.locator(sel).first().boundingBox();
  await page.screenshot({ path: `${OUT}/${name}.png` });
  meta.shots[name] = { scroll: await page.evaluate(() => window.scrollY), boxes };
  console.log(name, JSON.stringify(meta.shots[name]));
}
writeFileSync(`${OUT}/meta-mob.json`, JSON.stringify(meta, null, 1));
await browser.close();
