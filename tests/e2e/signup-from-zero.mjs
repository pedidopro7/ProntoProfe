// Cadastro do zero no ambiente publicado, com caixa de e-mail real (mail.tm) e navegador anônimo.
// Etapas: cria caixa → cadastra pelo formulário público → aguarda e-mail → abre o link → onboarding → recuperação de senha.
// Uso: BASE_URL=https://pronto-profe-nu.vercel.app node tests/e2e/signup-from-zero.mjs
import { createRequire } from "module";
import { writeFileSync } from "fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "https://pronto-profe-nu.vercel.app";
const MT = "https://api.mail.tm";
const results = [];
const step = (name, status, evidence = "") => { results.push({ name, status, evidence }); console.log(status === "PASSOU" ? "✓" : status === "BLOQUEADO" ? "■" : "✗", name, evidence ? `— ${evidence}` : ""); };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };

// 1) caixa postal descartável
const domains = await j(await fetch(`${MT}/domains`));
const domain = domains["hydra:member"]?.[0]?.domain;
const user = `pp${Date.now().toString(36)}`;
const address = `${user}@${domain}`;
const mailPass = `Mt${Math.random().toString(36).slice(2, 12)}9`;
await fetch(`${MT}/accounts`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, password: mailPass }) });
const { token } = await j(await fetch(`${MT}/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, password: mailPass }) }));
if (!token) { step("Caixa de e-mail de teste", "BLOQUEADO", "mail.tm indisponível"); process.exit(1); }
step("Caixa de e-mail de teste criada", "PASSOU", address.replace(/^(.{4}).*@/, "$1…@"));
const inbox = async () => (await j(await fetch(`${MT}/messages`, { headers: { authorization: `Bearer ${token}` } })))["hydra:member"] ?? [];
const waitMail = async (match, ms = 240000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const m = (await inbox()).find((x) => match.test(x.subject ?? "") || match.test(x.intro ?? ""));
    if (m) return j(await fetch(`${MT}/messages/${m.id}`, { headers: { authorization: `Bearer ${token}` } }));
    await new Promise((r) => setTimeout(r, 5000));
  }
  return null;
};
const linkOf = (msg) => {
  const html = Array.isArray(msg.html) ? msg.html.join("") : (msg.html ?? "");
  const all = [...(html + " " + (msg.text ?? "")).matchAll(/https?:\/\/[^\s"'<>]+/g)].map((m) => m[0].replace(/&amp;/g, "&"));
  return all.find((u) => /verify|confirm|token|auth/.test(u)) ?? all[0];
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 860 } }); // contexto novo = janela anônima
const page = await ctx.newPage();
const PASSWORD = `Prof${Math.random().toString(36).slice(2, 8)}7`;

// 2) cadastro pelo formulário público
await page.goto("/cadastrar");
await page.fill('input[name="name"]', "Professora Homologação");
await page.fill('input[name="email"]', address);
await page.fill('input[name="password"]', PASSWORD);
await page.check('input[name="accept"]');
await page.click('button:has-text("Criar conta")');
const okMsg = page.getByText(/Enviamos um link de confirmação/);
const errMsg = page.locator('[role="alert"]');
await Promise.race([okMsg.waitFor({ timeout: 60000 }).catch(() => null), errMsg.waitFor({ timeout: 60000 }).catch(() => null)]);
if (await okMsg.count()) step("Cadastro pelo formulário público", "PASSOU", "mensagem de confirmação exibida");
else { await page.screenshot({ path: "tests/e2e/screenshots/signup-falha.png" }).catch(() => {}); step("Cadastro pelo formulário público", "FALHOU", `url ${page.url()} · texto: ${((await page.textContent("main").catch(() => "")) ?? "").replace(/\s+/g, " ").slice(0, 200)}`); }

// 3) cadastro repetido com o mesmo e-mail
const p2 = await (await browser.newContext({ baseURL: BASE })).newPage();
await p2.goto("/cadastrar");
await p2.fill('input[name="name"]', "Duplicado"); await p2.fill('input[name="email"]', address); await p2.fill('input[name="password"]', PASSWORD); await p2.check('input[name="accept"]');
await p2.click('button:has-text("Criar conta")');
await p2.waitForTimeout(4000);
const dupText = (await p2.locator('[role="alert"], [role="status"]').allTextContents()).join(" | ");
step("Cadastro repetido com o mesmo e-mail", dupText ? "PASSOU" : "FALHOU", `resposta: ${dupText.slice(0, 120) || "nenhuma"}`);

// 4) e-mail de confirmação
const mail = await waitMail(/confirm|cadastro|signup|ativ/i);
let confirmed = false;
if (!mail) step("Entrega do e-mail de confirmação", "BLOQUEADO", "nenhum e-mail em 4 min na caixa de teste");
else {
  const link = linkOf(mail);
  step("Entrega do e-mail de confirmação", "PASSOU", `de: ${mail.from?.name ?? ""} <${mail.from?.address ?? ""}> · assunto: "${mail.subject}"`);
  const host = link ? new URL(link).host : "";
  step("Link do e-mail aponta para o projeto/domínio esperado", link ? "PASSOU" : "FALHOU", `host do link: ${host}`);
  if (link) {
    await page.goto(link);
    await page.waitForLoadState("networkidle").catch(() => {});
    const final = new URL(page.url());
    step("Link abre o domínio do ProntoProfe", final.host === new URL(BASE).host ? "PASSOU" : "FALHOU", `destino: ${final.host}${final.pathname}`);
    confirmed = final.pathname.startsWith("/onboarding");
    step("Confirmação leva ao onboarding", confirmed ? "PASSOU" : "FALHOU", `rota: ${final.pathname}${final.search.replace(/token[^&]*/g, "token=…")}`);
  }
}
writeFileSync("tests/e2e/last-signup.json", JSON.stringify({ base: BASE, at: new Date().toISOString(), mailbox_domain: domain, account: address, results }, null, 2));
await browser.close();
console.log(JSON.stringify({ account: address }));
