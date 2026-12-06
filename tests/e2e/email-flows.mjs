// E-mails reais em produção: confirmação de cadastro e recuperação de senha (modelos em português).
// Uso: BASE_URL=https://pronto-profe-nu.vercel.app node tests/e2e/email-flows.mjs
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "https://pronto-profe-nu.vercel.app";
const MT = "https://api.mail.tm";
const J = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
const ok = (c, name, ev) => console.log(c ? "✓" : "✗", name, ev ? `— ${ev}` : "");

const domain = (await J(await fetch(`${MT}/domains`)))["hydra:member"][0].domain;
const address = `pp${Date.now().toString(36)}@${domain}`, mpw = `Mt${Date.now()}x`;
await fetch(`${MT}/accounts`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, password: mpw }) });
const { token } = await J(await fetch(`${MT}/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, password: mpw }) }));
const wait = async (re, after, ms = 180000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const list = (await J(await fetch(`${MT}/messages`, { headers: { authorization: `Bearer ${token}` } })))["hydra:member"] ?? [];
    const m = list.find((x) => re.test(x.subject ?? "") && new Date(x.createdAt).getTime() > after);
    if (m) return J(await fetch(`${MT}/messages/${m.id}`, { headers: { authorization: `Bearer ${token}` } }));
    await new Promise((r) => setTimeout(r, 4000));
  }
  return null;
};
const link = (m) => { const h = Array.isArray(m.html) ? m.html.join("") : m.html ?? ""; return [...h.matchAll(/href="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, "&")).find((u) => /verify/.test(u)); };

const browser = await chromium.launch();
const page = await (await browser.newContext({ baseURL: BASE })).newPage();
const PASS = "Senha1234ab", NEWPASS = "NovaSenha5678cd";

// 1) cadastro
let t0 = Date.now() - 5000;
await page.goto("/cadastrar");
await page.fill('input[name="name"]', "Teste E-mail Homologação"); await page.fill('input[name="email"]', address); await page.fill('input[name="password"]', PASS); await page.check('input[name="accept"]');
await page.click('button:has-text("Criar conta")');
await page.getByText(/Enviamos um link/).waitFor({ timeout: 60000 });
let m = await wait(/./, t0);
ok(!!m, "E-mail de confirmação chegou", m && `de "${m.from?.name} <${m.from?.address}>" · assunto "${m.subject}"`);
ok(m && /Confirme seu e-mail no ProntoProfe/.test(m.subject), "Assunto em português");
ok(m && /Confirmar meu e-mail/.test(Array.isArray(m.html) ? m.html.join("") : m.html), "Corpo com o modelo do ProntoProfe (botão 'Confirmar meu e-mail')");
await page.goto(link(m)); await page.waitForLoadState("networkidle").catch(() => {});
ok(new URL(page.url()).pathname === "/onboarding", "Link confirma e leva ao onboarding", page.url().replace(/\?.*/, ""));

// 2) recuperação de senha (pedida e aberta no mesmo navegador)
await page.context().clearCookies();
t0 = Date.now() - 5000;
await page.goto("/recuperar-senha"); await page.fill('input[name="email"]', address); await page.click('button:has-text("Enviar link")');
await page.getByText(/Se houver uma conta/).waitFor();
m = await wait(/senha/i, t0);
ok(!!m, "E-mail de recuperação chegou", m && `assunto "${m.subject}"`);
ok(m && /Crie uma nova senha no ProntoProfe/.test(m.subject), "Assunto em português");
await page.goto(link(m)); await page.waitForLoadState("networkidle").catch(() => {});
const onReset = new URL(page.url()).pathname === "/redefinir-senha";
ok(onReset, "Link abre a tela de nova senha", page.url().replace(/\?.*/, ""));
if (onReset) {
  await page.fill('input[name="password"]', NEWPASS); await page.fill('input[name="confirm"]', NEWPASS);
  await page.click('button:has-text("Salvar senha")'); await page.getByText("Senha atualizada com sucesso.").waitFor();
  const p2 = await (await browser.newContext({ baseURL: BASE })).newPage();
  await p2.goto("/entrar"); await p2.fill('input[name="email"]', address); await p2.fill('input[name="password"]', NEWPASS);
  await Promise.all([p2.waitForURL(/\/(app|onboarding)/, { timeout: 30000 }).catch(() => {}), p2.click('button:has-text("Entrar")')]);
  ok(/\/(app|onboarding)/.test(p2.url()), "Entra com a nova senha");
  await p2.goto("/entrar"); await p2.context().clearCookies(); await p2.goto("/entrar");
  await p2.fill('input[name="email"]', address); await p2.fill('input[name="password"]', PASS); await p2.click('button:has-text("Entrar")');
  await p2.getByText("E-mail ou senha incorretos.").waitFor({ timeout: 20000 }).then(() => ok(true, "Senha antiga deixou de funcionar"), () => ok(false, "Senha antiga deixou de funcionar"));
}
await browser.close();
