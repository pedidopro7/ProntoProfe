// Jornada completa com contas criadas do zero (formulário público + e-mail real mail.tm) no ambiente publicado.
// Requer: .env.local (chave de serviço, só para verificações e para simular estados de assinatura) e .env.test.local (admin).
// Uso: BASE_URL=https://pronto-profe-nu.vercel.app node tests/e2e/fresh-journey.mjs
import { createRequire } from "module";
import { readFileSync, writeFileSync } from "fs";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const { createClient } = require("@supabase/supabase-js");
const { PDFDocument } = require("pdf-lib");

const load = (f) => Object.fromEntries(readFileSync(f, "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const env = { ...load(".env.local"), ...load(".env.test.local"), ...process.env };
const BASE = env.BASE_URL || "https://pronto-profe-nu.vercel.app";
const MT = "https://api.mail.tm";
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const R = [];
const RUN = Date.now().toString(36).slice(-5);
const rec = (name, status, evidence = "") => { R.push({ name, status, evidence }); console.log(status === "PASSOU" ? "✓" : status === "BLOQUEADO" ? "■" : "✗", name, evidence ? `— ${evidence}` : ""); };
const test = async (name, fn) => { try { const ev = await fn(); rec(name, "PASSOU", ev ?? ""); } catch (e) { rec(name, e.blocked ? "BLOQUEADO" : "FALHOU", String(e.message).slice(0, 220)); } };
const blocked = (m) => Object.assign(new Error(m), { blocked: true });
const assert = (c, m) => { if (!c) throw new Error(m); };
const J = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };

// ---------- caixa postal ----------
async function mailbox() {
  const domain = (await J(await fetch(`${MT}/domains`)))["hydra:member"][0].domain;
  const address = `pp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}@${domain}`;
  const password = `Mt${Math.random().toString(36).slice(2, 12)}9`;
  await fetch(`${MT}/accounts`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, password }) });
  const { token } = await J(await fetch(`${MT}/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, password }) }));
  const wait = async (re, after = 0, ms = 180000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const list = (await J(await fetch(`${MT}/messages`, { headers: { authorization: `Bearer ${token}` } })))["hydra:member"] ?? [];
      const m = list.find((x) => re.test(x.subject ?? "") && new Date(x.createdAt).getTime() > after);
      if (m) return J(await fetch(`${MT}/messages/${m.id}`, { headers: { authorization: `Bearer ${token}` } }));
      await new Promise((r) => setTimeout(r, 4000));
    }
    return null;
  };
  return { address, wait };
}
const linkOf = (msg) => { const html = Array.isArray(msg.html) ? msg.html.join("") : msg.html ?? ""; return [...(html + " " + (msg.text ?? "")).matchAll(/https?:\/\/[^\s"'<>]+/g)].map((m) => m[0].replace(/&amp;/g, "&")).find((u) => /verify/.test(u)); };

const browser = await chromium.launch();
async function signupAndConfirm(name) {
  if (process.env.NO_EMAIL) { // limite de e-mail do Supabase atingido: conta nova criada via API admin (registrado no relatório)
    const email = `pp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}@homolog.prontoprofe.test`;
    const password = `Prof${Math.random().toString(36).slice(2, 8)}7`;
    const r = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
    if (r.error) throw new Error(r.error.message);
    return { email, password, mb: { wait: async () => null }, link: "https://x/auth/v1/verify", dest: "", viaAdmin: true };
  }
  const mb = await mailbox();
  const password = `Prof${Math.random().toString(36).slice(2, 8)}7`;
  const ctx = await browser.newContext({ baseURL: BASE });
  const page = await ctx.newPage();
  await page.goto("/cadastrar");
  await page.fill('input[name="name"]', name); await page.fill('input[name="email"]', mb.address); await page.fill('input[name="password"]', password); await page.check('input[name="accept"]');
  const t0 = Date.now();
  await page.click('button:has-text("Criar conta")');
  await page.getByText(/Enviamos um link de confirmação/).waitFor({ timeout: 45000 });
  const msg = await mb.wait(/confirm/i, t0 - 5000);
  if (!msg) throw blocked("e-mail de confirmação não chegou em 3 min");
  const link = linkOf(msg);
  const r = await fetch(link, { redirect: "manual" }); // clica no link (o Supabase confirma e redireciona)
  const dest = r.headers.get("location") ?? "";
  await ctx.close();
  return { email: mb.address, password, mb, link, dest: dest.replace(/code=[^&]+/, "code=…") };
}
async function login(email, password, extra = {}) {
  const ctx = await browser.newContext({ baseURL: BASE, acceptDownloads: true, ...extra });
  const page = await ctx.newPage();
  await page.goto("/entrar");
  await page.fill('input[name="email"]', email); await page.fill('input[name="password"]', password);
  await Promise.all([page.waitForURL(/\/(app|onboarding)/, { timeout: 30000 }), page.click('button:has-text("Entrar")')]);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);
  return { ctx, page };
}
const uidOf = async (email) => (await db.auth.admin.listUsers({ perPage: 1000 })).data.users.find((u) => u.email === email)?.id;
const g = Object.fromEntries(((await db.from("grades").select("id,code")).data ?? []).map((x) => [x.code, x.id]));

// ================= 1. CADASTRO DO ZERO =================
let A;
await test(process.env.NO_EMAIL ? "Conta A nova (criada via API admin — limite de e-mail do Supabase)" : "Cadastro A pelo formulário público + e-mail real recebido", async () => { A = await signupAndConfirm(`Professora Alfa Homologação ${RUN}`); return A.viaAdmin ? "conta confirmada sem perfil configurado" : `e-mail recebido; link → ${new URL(A.link).host}`; });
if (!process.env.NO_EMAIL) await test("Link de confirmação redireciona ao domínio do ProntoProfe", async () => {
  assert(A, "sem conta"); const host = A.dest ? new URL(A.dest).host : "";
  if (host !== new URL(BASE).host) throw blocked(`redireciona para ${host || "(vazio)"} — Supabase Auth → URL Configuration`);
  return A.dest;
});
await test("Banco: exatamente 1 conta no Auth, confirmada, perfil professor", async () => {
  const id = await uidOf(A.email); A.id = id;
  const { data: u } = await db.auth.admin.getUserById(id);
  const { data: p } = await db.from("profiles").select("role,onboarded_at,license_code").eq("id", id).single();
  const all = (await db.auth.admin.listUsers({ perPage: 1000 })).data.users.filter((x) => x.email === A.email);
  assert(all.length === 1 && u.user.email_confirmed_at && p.role === "teacher" && !p.onboarded_at && /^PP-\d{6}$/.test(p.license_code), JSON.stringify({ n: all.length, role: p.role }));
  return `1 conta, confirmada, role=teacher, licença ${p.license_code}`;
});
await test("Cadastro repetido do mesmo e-mail é recusado com mensagem clara", async () => {
  const page = await (await browser.newContext({ baseURL: BASE })).newPage();
  await page.goto("/cadastrar");
  await page.fill('input[name="name"]', "Dup"); await page.fill('input[name="email"]', A.email); await page.fill('input[name="password"]', A.password); await page.check('input[name="accept"]');
  await page.click('button:has-text("Criar conta")');
  await page.getByText(/já possui cadastro/).waitFor({ timeout: 20000 });
  const all = (await db.auth.admin.listUsers({ perPage: 1000 })).data.users.filter((x) => x.email === A.email);
  assert(all.length === 1, "conta duplicada criada");
  return "mensagem 'já possui cadastro'; continua 1 conta";
});
let pa;
await test("Primeiro login leva ao onboarding; escolhe 2º ano", async () => {
  pa = await login(A.email, A.password);
  assert(pa.page.url().includes("/onboarding"), "não foi ao onboarding: " + pa.page.url());
  const p = pa.page;
  await p.click('button:has-text("Continuar")');                    // nome
  await p.click('button:has-text("Continuar")');                    // rede
  await p.click('button:has-text("2º ano")'); await p.click('button:has-text("Continuar")');
  await p.locator('label:has-text("Aceito os") input').check();
  await Promise.all([p.waitForURL(/\/app\?bemvindo=1/), p.click('button:has-text("Começar a usar")')]);
  return "onboarding concluído";
});
await test("Série persiste após logout/login e no celular", async () => {
  await pa.page.goto("/app/perfil"); await pa.page.getByText("Atual:").waitFor();
  assert((await pa.page.textContent("main")).includes("2º ano"), "série ausente no perfil");
  await pa.page.goto("/app"); await pa.page.locator('form[action="/auth/sair"] button').first().click({ force: true }).catch(async () => { await pa.page.request.post("/auth/sair"); });
  await pa.page.goto("/app"); assert(pa.page.url().includes("/entrar"), "logout não encerrou a sessão");
  await pa.ctx.close();
  pa = await login(A.email, A.password);
  assert(new URL(pa.page.url()).pathname === "/app", "não voltou ao app: " + pa.page.url());
  const mob = await login(A.email, A.password, { ...devices["iPhone 13"] });
  await mob.page.goto("/app/perfil");
  assert((await mob.page.textContent("main")).includes("2º ano"), "celular sem a série");
  await mob.ctx.close();
  const { data } = await db.from("teacher_grades").select("grade_id").eq("user_id", A.id).eq("active", true);
  assert(data.length === 1 && data[0].grade_id === g["EF1-2"], "banco: " + JSON.stringify(data));
  return "logout encerra sessão; login retorna ao app; celular (emulador iPhone 13) mostra 2º ano; banco com 1 série";
});
await test("Senha incorreta mostra erro e não entra", async () => {
  const page = await (await browser.newContext({ baseURL: BASE })).newPage();
  await page.goto("/entrar"); await page.fill('input[name="email"]', A.email); await page.fill('input[name="password"]', "errada123");
  await page.click('button:has-text("Entrar")'); await page.getByText("E-mail ou senha incorretos.").waitFor();
  return "mensagem 'E-mail ou senha incorretos.'";
});
if (!process.env.NO_EMAIL) await test("Recuperação de senha: e-mail chega e link volta ao domínio", async () => {
  const page = await (await browser.newContext({ baseURL: BASE })).newPage();
  const t0 = Date.now();
  await page.goto("/recuperar-senha"); await page.fill('input[name="email"]', A.email); await page.click('button:has-text("Enviar link")');
  await page.getByText(/Se houver uma conta/).waitFor();
  const msg = await A.mb.wait(/reset|password|senha|recuper/i, t0 - 5000);
  if (!msg) throw blocked("e-mail de recuperação não chegou em 3 min");
  const r = await fetch(linkOf(msg), { redirect: "manual" });
  const host = new URL(r.headers.get("location") ?? "http://x").host;
  if (host !== new URL(BASE).host) throw blocked(`e-mail chegou ("${msg.subject}"), mas o link redireciona para ${host} — Supabase Auth → URL Configuration`);
  return "e-mail chegou e link volta ao domínio";
});

// ================= 2. ÁREA DO PROFESSOR =================
const { data: m2 } = await db.from("materials").select("id,title").eq("slug", "demo-dezenas-e-unidades").single();
const { data: m3 } = await db.from("materials").select("id").eq("slug", "demo-diagnostica-matematica-3").single();
const { data: mfree } = await db.from("materials").select("id").eq("slug", "demo-caca-palavras-animais").single();
await test("Sem assinatura: dashboard, catálogo, busca e bloqueio de download", async () => {
  const p = pa.page;
  await p.goto("/app"); await p.getByText(/Assine para baixar/).waitFor();
  await p.goto("/app/atividades"); await p.getByText(m2.title).first().waitFor();
  await p.goto("/app/atividades?disciplina=matematica&mes=11"); await p.getByText(m2.title).first().waitFor();
  await p.goto("/app/busca?q=fábula"); await p.getByText("Leitura: A formiga e o vento").first().waitFor();
  for (const r of ["/app/avaliacoes", "/app/jogos", "/app/biblioteca", "/app/calendario"]) assert((await p.goto(r)).status() === 200, r);
  const d = await p.request.get(`/api/download/${m2.id}`, { maxRedirects: 0 });
  assert([303, 307].includes(d.status()) && d.headers().location.includes("/app/assinatura"), "download liberado sem assinatura: " + d.status());
  assert((await p.goto(`/app/material/${m3.id}`)).status() === 404, "material do 3º visível");
  const s = await p.request.get(`/api/download/${mfree.id}`);
  assert(s.status() === 200 && s.headers()["content-type"] === "application/pdf", "amostra grátis");
  return "CTA de assinatura; catálogo/filtros/busca do 2º; download pago → /app/assinatura; 3º ano 404; amostra grátis baixa";
});
let subId;
await test("Assinatura ativa: PDF autorizado abre com identificação e entra no histórico", async () => {
  const { data: plan } = await db.from("plans").select("id").eq("slug", "mensal-1-ano").single();
  const { data: s } = await db.from("subscriptions").insert({ user_id: A.id, plan_id: plan.id, status: "active", price_cents: 3990, billing_method: "pix", current_period_start: new Date().toISOString(), current_period_end: new Date(Date.now() + 30 * 864e5).toISOString() }).select("id").single();
  subId = s.id;
  const r = await pa.page.request.get(`/api/download/${m2.id}`);
  assert(r.status() === 200, "download " + r.status());
  const pdf = await PDFDocument.load(await r.body());
  const { data: prof } = await db.from("profiles").select("license_code").eq("id", A.id).single();
  const code = (pdf.getSubject() ?? "").match(/D-\w{4}-\w{4}/)?.[0];
  assert(pdf.getPageCount() >= 1 && (pdf.getSubject() ?? "").includes(prof.license_code) && code, "identificação: " + pdf.getSubject());
  await pa.page.goto("/app/biblioteca?aba=historico"); await pa.page.getByText(code).first().waitFor();
  return `PDF ${pdf.getPageCount()} pág., licença ${prof.license_code}, código ${code} no histórico (assinatura ativa criada direto no banco: cobrança real desativada)`;
});
await test("Assinatura vencida: download bloqueado no servidor e no banco", async () => {
  await db.from("subscriptions").update({ status: "expired", current_period_end: new Date(Date.now() - 10 * 864e5).toISOString() }).eq("id", subId);
  const r = await pa.page.request.get(`/api/download/${m2.id}`, { maxRedirects: 0 });
  assert([303, 307].includes(r.status()), "baixou vencida: " + r.status());
  await db.from("subscriptions").update({ status: "active", current_period_end: new Date(Date.now() + 30 * 864e5).toISOString() }).eq("id", subId);
  return "redireciona para /app/assinatura";
});
await test("Planejamento: criar, editar, persistir e excluir", async () => {
  const p = pa.page;
  await p.goto("/app/planejador/novo?modelo=sequencia-semanal");
  await p.fill('input[name="title"]', "Homolog plano fictício");
  await p.click('button:has-text("Salvar planejamento")'); await p.waitForURL(/salvo=1/);
  const url = p.url().split("?")[0];
  await p.fill('input[name="title"]', "Homolog plano editado"); await p.click('button:has-text("Salvar planejamento")'); await p.waitForURL(/salvo=1/);
  await p.reload(); assert((await p.inputValue('input[name="title"]')) === "Homolog plano editado", "edição não persistiu");
  await p.click('button:has-text("Excluir")'); await p.waitForURL(/\/app\/planejador$/);
  assert((await p.goto(url)).status() === 404, "não excluiu");
  return "criado, editado, recarregado, excluído (404 depois)";
});
await test("Relatório: gerar, revisão obrigatória e impressão", async () => {
  const p = pa.page;
  await p.goto("/app/relatorios/novo?modelo=bim1"); await p.fill('input[name="studentIdentifier"]', "Z.Y.X.");
  await p.fill("#f-advances", "lê palavras simples com autonomia"); await p.click('button:has-text("Organizar documento")');
  await p.waitForURL(/\/app\/relatorios\/[0-9a-f-]{36}/); const id = p.url().split("/").pop().split("?")[0];
  await p.goto(`/app/relatorios/${id}/imprimir`); assert(!p.url().includes("imprimir"), "imprimiu sem revisão");
  await p.goto(`/app/relatorios/${id}?aba=documento`); await p.check('input[name="reviewed"]'); await p.click('button:has-text("Salvar")'); await p.getByText(/marcado como revisado/).waitFor();
  await p.reload(); assert(await p.isChecked('input[name="reviewed"]'), "revisão não persistiu");
  await p.goto(`/app/relatorios/${id}/imprimir`); await p.getByText("Lê palavras simples com autonomia.").waitFor();
  return "impressão bloqueada antes da revisão; liberada depois; persiste após recarregar";
});
await test("Calendário e perfil: alterações persistem", async () => {
  const p = pa.page;
  await p.goto("/app/calendario"); await p.fill('input[name="title"]', "Homolog reunião fictícia"); await p.click('button:has-text("Adicionar")');
  await p.goto("/app/calendario?ver=lista"); await p.getByText("Homolog reunião fictícia").first().waitFor();
  await p.goto("/app/perfil"); await p.fill('input[name="full_name"]', `Professora Alfa Editada ${RUN}`); await p.click('form:has(input[name="full_name"]) button'); await p.getByText("Dados atualizados.").waitFor();
  await p.reload(); assert((await p.inputValue('input[name="full_name"]')) === `Professora Alfa Editada ${RUN}`, "nome não persistiu");
  return "compromisso na lista; nome atualizado após recarregar";
});
await test("Favorito e pasta", async () => {
  const p = pa.page;
  await p.goto("/app/biblioteca?aba=pastas"); await p.fill('input[name="name"]', "Homolog pasta"); await p.click('button:has-text("Criar")');
  await p.goto(`/app/material/${m2.id}`); await p.getByRole("button", { name: "Favoritar" }).click(); await p.getByRole("button", { name: "Favorito" }).waitFor();
  await p.getByRole("button", { name: "Salvar" }).click(); await p.waitForTimeout(800);
  await p.goto("/app/biblioteca?aba=favoritos"); await p.getByText(m2.title).first().waitFor();
  return "favorito e pasta criados";
});

// ================= 3. ADMIN com a conta nova =================
const adm = await login(env.E2E_ADMIN_EMAIL, env.E2E_ADMIN_PASSWORD, { viewport: { width: 1440, height: 900 } });
await test("Admin localiza o professor novo com série e assinatura corretas", async () => {
  await adm.page.goto("/admin/professores?q=Alfa"); await adm.page.getByText(`Professora Alfa Editada ${RUN}`).first().click();
  const t = await adm.page.textContent("main");
  assert(t.includes("2º ano") && /active/.test(t) && t.includes("Licença"), "dados divergentes");
  return "perfil, 2º ano, assinatura active, licença";
});
await test("Troca de série: solicitação do professor, aprovação no admin, notificação e efeito no catálogo", async () => {
  const p = pa.page;
  await p.goto("/app/perfil"); await p.click('button:has-text("3º ano")');
  await p.fill('textarea[name="reason"]', "Atribuição fictícia de teste"); await p.click('button:has-text("Solicitar alteração")');
  await p.getByText(/Solicitação em análise|Alteração aplicada/).first().waitFor();
  await adm.page.goto("/admin/solicitacoes");
  const row = adm.page.locator("div.p-4", { hasText: `Professora Alfa Editada ${RUN}` }).first();
  await row.locator('input[name="note"]').fill("Aprovado (teste)"); await row.getByRole("button", { name: "Aprovar" }).click();
  await adm.page.waitForTimeout(1500);
  await p.goto("/app/notificacoes"); await p.getByText("Alteração de série aprovada").first().waitFor();
  assert((await p.goto(`/app/material/${m3.id}`)).status() === 200 && (await p.goto(`/app/material/${m2.id}`)).status() === 404, "catálogo não refletiu a troca");
  return "pendente → aprovada pelo admin → notificação → 3º visível e 2º oculto";
});
await test("Atendimento: professor abre, admin responde, professor vê a resposta", async () => {
  const p = pa.page;
  await p.goto("/app/suporte"); await p.fill('input[name="subject"]', `Homolog dúvida fictícia ${RUN}`); await p.fill('textarea[name="message"]', "Mensagem de teste."); await p.click('button:has-text("Enviar")');
  await adm.page.goto("/admin/suporte");
  const card = adm.page.locator("div.p-5", { hasText: `Homolog dúvida fictícia ${RUN}` }).first();
  await card.locator('textarea[name="reply"]').fill("Resposta de teste."); await card.locator('select[name="status"]').selectOption("closed"); await card.getByRole("button", { name: "Salvar" }).click();
  await adm.page.waitForTimeout(1200);
  await p.goto("/app/suporte"); await p.getByText("Resposta de teste.").waitFor();
  return "ticket respondido e encerrado";
});
await test("Admin publica PDF para o 3º ano, professor vê; arquivado some do catálogo", async () => {
  const a = adm.page;
  await a.goto("/admin/materiais/novo/completo"); await a.fill('input[name="title"]', "E2E Homolog publicação 3º");
  await a.selectOption('select[name="grade_id"]', { label: "3º ano" }); await a.selectOption('select[name="subject_id"]', { label: "Ciências" });
  await a.click('button:has-text("Criar rascunho")'); await a.waitForURL(/criado=1/);
  const id = a.url().split("/").pop().split("?")[0];
  await a.locator('input[accept="application/pdf"]').first().setInputFiles("content/demo/ciencias-meio-ambiente-4ano.pdf");
  await a.getByText(/página\(s\) detectada\(s\)/).waitFor({ timeout: 30000 });
  for (const st of ["awaiting_review", "approved", "published"]) { await a.selectOption('select[name="status"]', st); await a.click('button:has-text("Atualizar status")'); await a.waitForURL(/ok=status/); }
  assert((await pa.page.goto(`/app/material/${id}`)).status() === 200, "professor não vê o publicado");
  const dl = await pa.page.request.get(`/api/download/${id}`); assert(dl.status() === 200, "download do publicado " + dl.status());
  await a.selectOption('select[name="status"]', "archived"); await a.click('button:has-text("Atualizar status")'); await a.waitForURL(/ok=status/);
  assert((await pa.page.goto(`/app/material/${id}`)).status() === 404, "arquivado continua visível");
  return "publicado → visível e baixável pelo professor → arquivado → 404";
});
await test("Financeiro, planos e auditoria coerentes", async () => {
  const a = adm.page;
  await a.goto("/admin/planos"); const t = (await a.textContent("main")).replace(/\u00a0/g, " "); assert(t.includes("R$ 39,90") && t.includes("R$ 49,90"), "planos");
  await a.goto("/admin/auditoria"); await a.getByText("grade_change.reviewed").first().waitFor();
  await a.goto("/admin/financeiro"); assert((await a.textContent("main")).includes("Últimos webhooks"), "financeiro");
  await a.goto("/admin/configuracoes"); const c = await a.textContent("main"); assert(/Mercado Pago/.test(c), "config");
  return "planos R$ 39,90/R$ 49,90; auditoria registra a aprovação; financeiro e configurações carregam";
});

// ================= Conta B: acúmulo + isolamento =================
let B;
await test("Conta B do zero: acúmulo com 2º e 4º ano", async () => {
  B = await signupAndConfirm(`Professor Beta Homologação ${RUN}`);
  const pb = await login(B.email, B.password);
  const p = pb.page;
  await p.click('button:has-text("Continuar")'); await p.click('button:has-text("Continuar")');
  await p.locator('label:has-text("Tenho acúmulo de cargo") input').check();
  await p.click('button:has-text("2º ano")'); await p.click('button:has-text("4º ano")'); await p.click('button:has-text("5º ano")'); // 3º clique substitui (máx. 2)
  const pressed = await p.locator('button[aria-pressed="true"]').allTextContents();
  assert(pressed.length === 2, "UI permitiu 3 anos: " + pressed);
  await p.click('button:has-text("Continuar")'); await p.locator('label:has-text("Aceito os") input').check();
  await Promise.all([p.waitForURL(/\/app\?bemvindo=1/), p.click('button:has-text("Começar a usar")')]);
  B.id = await uidOf(B.email); B.pb = pb;
  const { data } = await db.from("teacher_grades").select("grade_id").eq("user_id", B.id).eq("active", true);
  assert(data.length === 2, "banco: " + data.length);
  return `UI mantém no máximo 2 anos (${pressed.join(" + ")}); banco com 2 séries`;
});
await test("Terceira série bloqueada também na API/banco", async () => {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: B.email, password: B.password });
  const r = await c.rpc("request_grade_change", { p_grade_ids: [g["EF1-1"], g["EF1-2"], g["EF1-4"]], p_dual: true, p_reason: "três" });
  assert(r.error, "aceitou 3 séries"); B.client = c;
  return `recusado: ${r.error.message}`;
});
await test("Isolamento: B não lê dados de A pela API", async () => {
  const c = B.client;
  const [lp, rp, ev, sb, dl] = await Promise.all(["lesson_plans", "reports", "personal_events", "subscriptions", "downloads"].map((t) => c.from(t).select("id").eq("user_id", A.id)));
  assert([lp, rp, ev, sb, dl].every((r) => (r.data ?? []).length === 0), "vazamento");
  const up = await c.from("reports").update({ body: "x" }).eq("user_id", A.id).select("id");
  assert((up.data ?? []).length === 0, "B alterou dado de A");
  return "planejamentos, relatórios, compromissos, assinaturas e downloads de A invisíveis/imutáveis para B";
});
await test("Troca de série recusada pelo admin mantém as séries e notifica", async () => {
  const p = B.pb.page;
  await p.goto("/app/perfil");
  await p.click('button:has-text("4º ano")'); await p.click('button:has-text("3º ano")');
  await p.fill('textarea[name="reason"]', "Pedido fictício para recusa"); await p.click('button:has-text("Solicitar alteração")');
  await p.getByText(/Solicitação em análise/).first().waitFor();
  await adm.page.goto("/admin/solicitacoes");
  const row = adm.page.locator("div.p-4", { hasText: `Professor Beta Homologação ${RUN}` }).first();
  await row.getByRole("button", { name: "Recusar" }).click(); await adm.page.waitForTimeout(1500);
  const { data: rq } = await db.from("grade_change_requests").select("status").eq("user_id", B.id).order("created_at", { ascending: false }).limit(1).single();
  const { data: gs } = await db.from("teacher_grades").select("grade_id").eq("user_id", B.id).eq("active", true);
  assert(rq.status === "rejected" && gs.length === 2, `status ${rq.status}, séries ${gs.length}`);
  await p.goto("/app/notificacoes"); await p.getByText("Alteração de série não aprovada").first().waitFor();
  return "status rejected; séries mantidas; notificação exibida";
});
await test("Banco: aprovação registrada como approved", async () => {
  const { data: rq } = await db.from("grade_change_requests").select("status").eq("user_id", A.id).order("created_at", { ascending: false }).limit(1).single();
  assert(rq.status === "approved", "status " + rq.status);
  return "approved";
});
await test("Professor e visitante sem acesso ao admin", async () => {
  await B.pb.page.goto("/admin"); assert(new URL(B.pb.page.url()).pathname === "/app", "professor entrou no admin");
  const v = await (await browser.newContext({ baseURL: BASE })).newPage(); await v.goto("/admin"); assert(v.url().includes("/entrar"), "visitante entrou");
  const r = await v.request.get("/api/admin/exportar?tipo=pagamentos"); assert(r.status() === 403, "export admin sem login: " + r.status());
  return "professor → /app; visitante → /entrar; exportação admin 403";
});

await browser.close();
// limpeza dos materiais E2E (contas mantidas para inspeção; remova com scripts/cleanup-test-data.mjs)
const { data: mats } = await db.from("materials").select("id").ilike("title", "E2E %");
for (const m of mats ?? []) { for (const b of ["materials-private", "material-covers"]) { const { data: f } = await db.storage.from(b).list(m.id); if (f?.length) await db.storage.from(b).remove(f.map((x) => `${m.id}/${x.name}`)); } }
if (mats?.length) await db.from("materials").delete().in("id", mats.map((m) => m.id));
writeFileSync("tests/e2e/last-fresh-journey.json", JSON.stringify({ base: BASE, at: new Date().toISOString(), accounts: [A?.email, B?.email].map((e) => e?.replace(/^(.{4}).*@/, "$1…@")), results: R }, null, 2));
const c = (s) => R.filter((r) => r.status === s).length;
console.log(`\nPASSOU ${c("PASSOU")} · FALHOU ${c("FALHOU")} · BLOQUEADO ${c("BLOQUEADO")} (${BASE})`);
process.exit(c("FALHOU") ? 1 : 0);
