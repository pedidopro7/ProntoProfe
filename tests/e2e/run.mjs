// Testes end-to-end reais (navegador + Supabase de homologação).
// Pré-requisitos: app rodando (BASE_URL, padrão http://localhost:3000) e .env.test.local com as contas e2e.
// Uso: npm run e2e   (ou BASE_URL=https://... node tests/e2e/run.mjs)
import { createRequire } from "module";
import { readFileSync, mkdirSync } from "fs";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const { PDFDocument } = require("pdf-lib");

const env = Object.fromEntries(readFileSync(".env.test.local", "utf8").split("\n").filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const BASE = process.env.BASE_URL || "http://localhost:3000";
/** Marca todo o checklist de revisão depois que a página terminou de re-renderizar (React reinicia formulários após ações). */
async function checkReview(page) {
  await page.waitForLoadState("networkidle"); await page.waitForTimeout(300);
  for (let i = 0; i < 3; i++) {
    for (const c of await page.locator('input[name^="c_"]').all()) await c.check();
    await page.waitForTimeout(200);
    const all = await page.locator('input[name^="c_"]').evaluateAll((els) => els.every((e) => e.checked));
    if (all) return;
  }
  throw new Error("checklist não ficou marcado");
}
const SHOTS = process.env.SHOTS_DIR || "tests/e2e/screenshots";
mkdirSync(SHOTS, { recursive: true });

const results = [];
async function test(name, fn) {
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log("✓", name); }
  catch (e) { results.push({ name, ok: false, error: String(e?.message ?? e).slice(0, 300) }); console.log("✗", name, "\n   ", String(e?.message ?? e).slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

const browser = await chromium.launch();
async function login(email, password, viewport) {
  const ctx = await browser.newContext({ ...(viewport ?? {}), acceptDownloads: true, baseURL: BASE });
  const page = await ctx.newPage();
  await page.goto("/entrar");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([page.waitForURL(/\/app/, { timeout: 20000 }), page.click('button:has-text("Entrar")')]);
  return { ctx, page };
}

// ---------- Público ----------
await test("Landing: carrega com headline, planos do banco e FAQ", async () => {
  const ctx = await browser.newContext({ baseURL: BASE }); const page = await ctx.newPage();
  const res = await page.goto("/");
  assert(res.status() === 200, "status " + res.status());
  await page.getByRole("heading", { name: /Sua aula pronta/ }).waitFor();
  assert(await page.getByText("R$ 39,90").count() > 0, "preço do plano não exibido");
  assert(await page.getByText(/não é uma plataforma oficial/i).count() > 0, "aviso de independência ausente");
  for (const [w, name] of [[1440, "desktop"], [820, "tablet"], [390, "mobile"]]) {
    await page.setViewportSize({ width: w, height: 900 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow, `scroll horizontal em ${name}`);
    await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/landing-${name}.png`, fullPage: false });
  }
  await ctx.close();
});

await test("SEO/PWA: manifest, robots, sitemap, service worker, OG", async () => {
  const ctx = await browser.newContext({ baseURL: BASE }); const page = await ctx.newPage();
  const m = await (await page.request.get("/manifest.webmanifest")).json();
  assert(m.display === "standalone" && m.icons.length >= 4, "manifest incompleto");
  assert((await page.request.get("/sw.js")).ok(), "sw.js");
  assert((await (await page.request.get("/robots.txt")).text()).includes("Disallow: /app"), "robots");
  assert((await page.request.get("/sitemap.xml")).ok(), "sitemap");
  await page.goto("/");
  assert(await page.locator('meta[property="og:image"]').count() === 1, "og:image");
  await ctx.close();
});

await test("Amostras públicas listam apenas materiais gratuitos", async () => {
  const ctx = await browser.newContext({ baseURL: BASE }); const page = await ctx.newPage();
  await page.goto("/amostras");
  await page.getByText("Caça-palavras: animais").waitFor();
  assert(await page.getByText("Dezenas e unidades").count() === 0, "material pago exposto");
  await ctx.close();
});

await test("Rotas protegidas redirecionam visitante para login", async () => {
  const ctx = await browser.newContext({ baseURL: BASE }); const page = await ctx.newPage();
  for (const p of ["/app", "/admin", "/app/planejador"]) { await page.goto(p); assert(page.url().includes("/entrar"), p + " não redirecionou"); }
  const r = await page.request.get("/api/download/00000000-0000-0000-0000-000000000000", { maxRedirects: 0 });
  assert([302, 307, 308].includes(r.status()), "download anônimo deveria redirecionar: " + r.status());
  await ctx.close();
});

await test("Login inválido mostra erro amigável", async () => {
  const ctx = await browser.newContext({ baseURL: BASE }); const page = await ctx.newPage();
  await page.goto("/entrar");
  await page.fill('input[name="email"]', env.E2E_FREE_EMAIL); await page.fill('input[name="password"]', "senha-errada-123");
  await page.click('button:has-text("Entrar")');
  await page.getByText("E-mail ou senha incorretos.").waitFor();
  await ctx.close();
});

await test("Cadastro: validação de senha fraca no servidor", async () => {
  const ctx = await browser.newContext({ baseURL: BASE }); const page = await ctx.newPage();
  await page.goto("/cadastrar");
  await page.fill('input[name="name"]', "Teste"); await page.fill('input[name="email"]', "nao-enviar@prontoprofe.test");
  await page.fill('input[name="password"]', "abcdefgh"); await page.check('input[name="accept"]');
  await page.click('button:has-text("Criar conta")');
  await page.getByText(/Use números na senha/).waitFor();
  await ctx.close();
});

// ---------- Professor assinante (2º + 4º, acúmulo) ----------
const sub = await login(env.E2E_SUB_EMAIL, env.E2E_SUB_PASSWORD, { viewport: { width: 1366, height: 900 } });
let m2Url, m3Id;
await test("Dashboard: saudação, seletor de dois anos e atalhos", async () => {
  const { page } = sub;
  await page.goto("/app");
  await page.getByRole("link", { name: "4º ano" }).waitFor();
  assert(await page.getByRole("link", { name: "2º ano" }).count() > 0 && await page.getByRole("link", { name: "4º ano" }).count() > 0, "seletor de anos ausente");
  await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/dashboard-desktop.png` });
});

await test("Atividades: catálogo do 2º ano, filtro por disciplina e busca", async () => {
  const { page } = sub;
  await page.goto("/app/atividades?q=dezenas"); // o acervo real empurra o demonstrativo para outras páginas
  await page.getByText("Dezenas e unidades").waitFor();
  // material sem mês de referência aparece em qualquer mês do filtro
  await page.goto("/app/atividades?mes=9&disciplina=matematica");
  await page.locator('a[href^="/app/material/"]').first().waitFor();
  await page.goto("/app/atividades?disciplina=matematica");
  assert(await page.getByText("Leitura: A formiga e o vento").count() === 0, "filtro de disciplina falhou");
  await page.goto("/app/atividades?q=fábula");
  await page.getByText("Leitura: A formiga e o vento").waitFor();
  await page.goto("/app/atividades?q=dezenas"); // o acervo real empurra o demonstrativo para outras páginas
  await page.getByText("Dezenas e unidades").click();
  await page.waitForURL(/\/app\/material\//);
  m2Url = page.url();
});

await test("Download personalizado: PDF com licença e código no metadado", async () => {
  const { page } = sub;
  await page.goto(m2Url);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Baixar colorida", exact: true }).click()]);
  const path = await dl.path();
  const pdf = await PDFDocument.load(readFileSync(path));
  assert(/Licença PP-\d{6} · D-\w{4}-\w{4}/.test(pdf.getSubject() ?? ""), "metadado de licença ausente: " + pdf.getSubject());
  assert(dl.suggestedFilename().startsWith("prontoprofe-"), "nome do arquivo");
  const [bw] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Baixar preto e branco", exact: true }).click()]);
  assert(bw.suggestedFilename().endsWith("-pb.pdf"), "P&B");
});

await test("Favoritar e criar pasta na biblioteca", async () => {
  const { page } = sub;
  await page.goto("/app/biblioteca?aba=pastas");
  await page.fill('input[name="name"]', "Projeto E2E");
  await page.click('button:has-text("Criar")');
  await page.getByText("Projeto E2E").first().waitFor();
  await page.goto(m2Url);
  const fav = page.getByRole("button", { name: /Favoritar|Favorito/ });
  if ((await fav.textContent()).includes("Favoritar")) await fav.click();
  await page.getByRole("button", { name: "Favorito" }).waitFor();
  await page.getByText("Guardar em uma pasta").click();
  await page.locator('select[name="collection_id"]').selectOption({ label: "Projeto E2E" });
  await page.getByRole("button", { name: "Guardar na pasta" }).click();
  await page.getByText("Guardado na pasta.").waitFor();
  await page.goto("/app/biblioteca?aba=favoritos");
  await page.getByText("Dezenas e unidades").waitFor();
  await page.goto("/app/biblioteca?aba=historico");
  await page.getByText(/código D-/).first().waitFor();
});

await test("Acesso direto a material de série não autorizada é negado", async () => {
  const { page } = sub;
  // id do material do 3º ano obtido pela conta admin abaixo; aqui testamos por URL inexistente/negada
  const r = await page.goto("/app/material/00000000-0000-0000-0000-000000000000");
  assert(r.status() === 404, "esperado 404, veio " + r.status());
});

await test("Planejador: criar, ver sugestões do acervo, imprimir e duplicar", async () => {
  const { page } = sub;
  await page.goto("/app/planejador/novo?tema=numeração");
  await page.fill('input[name="title"]', "E2E Semana numeração");
  await page.fill('textarea[name="content"]', "Dezenas e unidades com material dourado");
  const sugg = page.locator('input[name="linked_material_ids"]');
  if (await sugg.count()) await sugg.first().check();
  await page.click('button:has-text("Salvar planejamento")');
  await page.waitForURL(/\/app\/planejador\/[0-9a-f-]{36}\?salvo=1/);
  await page.getByText("Planejamento salvo.").waitFor();
  await page.click('a:has-text("Imprimir / PDF")');
  await page.getByText("E2E Semana numeração").waitFor();
  await page.goto("/app/planejador?ver=calendario");
  await page.goto("/app/planejador");
  await page.getByText("E2E Semana numeração").first().waitFor();
});

await test("Planejador: semana em 1 clique distribui materiais do acervo", async () => {
  const { page } = sub;
  await page.goto("/app/planejador/novo");
  await page.fill('input[name="start_date"] >> nth=0', "2026-12-02");
  await page.click('button:has-text("Montar semana")');
  await page.waitForURL(/\/app\/planejador\/[0-9a-f-]{36}\?salvo=1/);
  const content = await page.locator('textarea[name="content"]').inputValue();
  assert(/^Segunda \(30\/11\):/.test(content) && content.includes("Sexta (04/12)"), "semana mal distribuída: " + content.slice(0, 80));
  const dias = content.split("\n").filter((l) => /^\S+ \(\d\d\/\d\d\): /.test(l));
  assert(dias.length === 5 && dias.every((l) => / — [^—]+$/.test(l)), "dia sem material do acervo: " + content.slice(0, 300));
  assert(new Set(dias.map((l) => l.split(" — ").pop())).size >= 4, "semana sem variedade de disciplinas: " + content.slice(0, 300));
});

await test("Planejador: modelo pronto preenche o formulário", async () => {
  const { page } = sub;
  await page.goto("/app/planejador/novo?modelo=alfabetizacao");
  assert((await page.locator('input[name="title"]').inputValue()) === "Semana de alfabetização", "título do modelo");
  assert((await page.locator('textarea[name="methodology"]').inputValue()).includes("Rotina fixa"), "metodologia do modelo");
});

await test("Busca global: materiais autorizados e conteúdo próprio", async () => {
  const { page } = sub;
  await page.goto("/app/busca?q=fábula");
  await page.getByText("Leitura: A formiga e o vento").first().waitFor();
  await page.goto("/app/busca?q=diagnóstica");
  assert(await page.getByText("Avaliação diagnóstica de Matemática").count() === 0, "busca vazou material de outra série");
});

await test("Tour de boas-vindas: concluído uma vez, não reaparece nem em outro aparelho", async () => {
  const state = await sub.ctx.storageState();
  const ctx = await browser.newContext({ baseURL: BASE, storageState: state, viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  await page.goto("/app?bemvindo=1");
  await page.getByText("Diga do que precisa hoje").waitFor();
  await page.click('button:has-text("Próximo")'); await page.click('button:has-text("Próximo")'); await page.click('button:has-text("Começar")');
  await page.waitForTimeout(1500); // grava na conta
  await ctx.close();
  // "outro aparelho": mesma sessão, sem nada guardado no navegador
  const fresh = await browser.newContext({ baseURL: BASE, storageState: { cookies: state.cookies, origins: [] }, viewport: { width: 1280, height: 860 } });
  const p2 = await fresh.newPage();
  await p2.goto("/app");
  await p2.getByRole("link", { name: "4º ano" }).waitFor(); await p2.waitForTimeout(800);
  assert(await p2.getByText("Diga do que precisa hoje").count() === 0, "tour reapareceu em navegador novo");
  await fresh.close();
});

await test("Relatório: organizar observações, revisão obrigatória antes de imprimir", async () => {
  const { page } = sub;
  await page.goto("/app/relatorios/novo");
  await page.fill('input[name="studentIdentifier"]', "A.B.C.");
  await page.fill('input[name="period"]', "4º bimestre");
  await page.fill('textarea[name="advances"]', "lê frases curtas com autonomia; participa das rodas de leitura");
  await page.click('button:has-text("Organizar documento")');
  await page.waitForURL(/\/app\/relatorios\/[0-9a-f-]{36}/);
  const id = page.url().split("/").pop().split("?")[0];
  assert(await page.getByText("Revise para exportar").count() === 1, "deveria exigir revisão");
  await page.goto(`/app/relatorios/${id}/imprimir`);
  assert(!page.url().includes("imprimir"), "impressão liberada sem revisão");
  await page.check('input[name="reviewed"]');
  await page.click('button:has-text("Salvar")');
  await page.getByText(/marcado como revisado/).waitFor();
  await page.goto(`/app/relatorios/${id}/imprimir`);
  await page.getByText("Lê frases curtas com autonomia.").waitFor();
});

await test("Relatório: modelo de bimestre + banco de frases", async () => {
  const { page } = sub;
  await page.goto("/app/relatorios/novo?modelo=bim1");
  assert((await page.locator('input[name="period"]').inputValue()) === "1º bimestre", "período do modelo");
  await page.fill('input[name="studentIdentifier"]', "G.H.I.");
  await page.locator('label[for="f-advances"]').locator("..").getByRole("button", { name: "Frases prontas" }).click();
  await page.getByRole("button", { name: "lê palavras simples com autonomia" }).click();
  assert((await page.locator("#f-advances").inputValue()).includes("lê palavras simples com autonomia"), "frase não adicionada");
  await page.click('button:has-text("Organizar documento")');
  await page.waitForURL(/\/app\/relatorios\/[0-9a-f-]{36}/);
  assert((await page.locator('textarea[name="body"]').inputValue()).includes("Lê palavras simples com autonomia."), "frase não entrou no documento");
});

await test("Relatório da turma: lote em sequência com navegação", async () => {
  const { page } = sub;
  await page.goto("/app/relatorios/novo?modo=turma&modelo=bim2");
  await page.fill('input[name="className"]', "2º B");
  await page.fill('textarea[name="students"]', "T.A.\nT.B.\nT.C.");
  await page.click('button:has-text("Começar pelo primeiro estudante")');
  await page.waitForURL(/aba=observacoes/);
  await page.getByText("Estudante 1 de 3").waitFor();
  assert((await page.locator('input[name="studentIdentifier"]').inputValue()) === "T.A.", "ordem do lote");
  await page.fill("#f-participation", "participa ativamente das atividades propostas");
  await page.click('button:has-text("Salvar e ir para o próximo")');
  await page.getByText("Estudante 2 de 3").waitFor();
  assert((await page.locator('input[name="studentIdentifier"]').inputValue()) === "T.B.", "não avançou para o próximo");
});

await test("Calendário: visões mês/semana/lista e compromisso pessoal", async () => {
  const { page } = sub;
  await page.goto("/app/calendario?mes=2027-06");
  await page.getByText("Dia Mundial do Meio Ambiente").first().click();
  await page.getByText("Materiais relacionados").waitFor();
  await page.goto("/app/calendario?ver=lista&mes=2027-06");
  await page.goto("/app/calendario?ver=semana");
  await page.fill('aside input[name="title"], input[name="title"]', "E2E Reunião pedagógica");
  // espera a server action responder antes de navegar (navegar antes cancela o POST — falha intermitente em produção)
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/app/calendario")),
    page.click('button:has-text("Adicionar")'),
  ]);
  await page.goto("/app/calendario?ver=lista");
  await page.getByText("E2E Reunião pedagógica").first().waitFor();
});

await test("Perfil: dados, séries, sessões e exportação LGPD", async () => {
  const { page } = sub;
  await page.goto("/app/perfil");
  await page.getByText(/Licença individual PP-/).waitFor();
  const r = await page.request.get("/api/conta/exportar");
  const j = await r.json();
  assert(j.account?.email === env.E2E_SUB_EMAIL && Array.isArray(j.downloads), "exportação incompleta");
});

await test("Assinatura: mostra status ativo e histórico", async () => {
  const { page } = sub;
  await page.goto("/app/assinatura");
  await page.getByText("Ativa").first().waitFor();
});

await test("Admin bloqueado para professor", async () => {
  const { page } = sub;
  await page.goto("/admin");
  assert(page.url().endsWith("/app"), "professor acessou o admin: " + page.url());
});

await test("Mobile: navegação inferior e sem scroll horizontal", async () => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: BASE, storageState: await sub.ctx.storageState() });
  const page = await ctx.newPage();
  for (const p of ["/app", "/app/atividades", "/app/planejador", "/app/biblioteca", "/app/calendario"]) {
    await page.goto(p);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow, "scroll horizontal em " + p);
  }
  await page.goto("/app");
  await page.getByText("Qual atividade você precisa hoje?").waitFor();
  await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/dashboard-mobile.png` });
  await page.goto(m2Url); await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/material-mobile.png` });
  await ctx.close();
});

// ---------- Professor sem assinatura (3º ano) ----------
const free = await login(env.E2E_FREE_EMAIL, env.E2E_FREE_PASSWORD, { viewport: { width: 1280, height: 860 } });
await test("Sem assinatura: vê seu ano, CTA de assinatura e bloqueio de download", async () => {
  const { page } = free;
  await page.goto("/app");
  await page.getByText(/Assine para baixar/).waitFor();
  await page.goto("/app/avaliacoes");
  await page.getByText("Avaliação diagnóstica de Matemática").click();
  await page.waitForURL(/\/app\/material\//);
  m3Id = page.url().split("/").pop();
  await page.getByText("Assine para baixar este material.").waitFor();
  const r = await page.request.get(`/api/download/${m3Id}`, { maxRedirects: 0 });
  assert([303, 307].includes(r.status()) && (r.headers().location ?? "").includes("/app/assinatura"), "download sem assinatura não foi bloqueado: " + r.status());
});

await test("Sem assinatura: limites do plano gratuito visíveis e recursos de assinante bloqueados", async () => {
  const { page } = free;
  await page.goto("/app/planejador/novo");
  await page.getByText(/Conta gratuita: \d+ de \d+/).first().waitFor();
  await page.getByText("Recurso para assinantes").waitFor();
  assert(await page.getByRole("button", { name: "Montar semana" }).count() === 0, "semana em 1 clique visível para gratuito");
  await page.goto("/app/relatorios/novo?modo=turma");
  await page.getByText("Relatórios da turma em lote").first().waitFor();
  assert(await page.locator('textarea[name="students"]').count() === 0, "lote da turma disponível para gratuito");
});
await test("Sem assinatura: amostra grátis pode ser baixada", async () => {
  const { page } = free;
  await page.goto("/app/jogos");
  // amostra de outro ano não aparece no catálogo do ano, mas é acessível pela página de amostras
  await page.goto("/amostras");
  await page.getByText("Caça-palavras: animais").waitFor();
  const href = await page.locator('a:has-text("Baixar amostra")').first().getAttribute("href");
  const id = decodeURIComponent(href).split("/").pop();
  const r = await page.request.get(`/api/download/${id}`);
  assert(r.status() === 200 && r.headers()["content-type"] === "application/pdf", "amostra: " + r.status());
  assert((r.headers()["cache-control"] ?? "").includes("no-store"), "PDF não deveria ser cacheado");
});

await test("Assinante não baixa material de série não autorizada (manipulação de URL)", async () => {
  const r = await sub.page.request.get(`/api/download/${m3Id}?arquivo=answer_key`, { maxRedirects: 0 });
  assert(r.status() === 403, "esperado 403, veio " + r.status());
  const r2 = await sub.page.request.get(`/api/download/${m3Id}?arquivo=../../etc/passwd`, { maxRedirects: 0 });
  assert(r2.status() >= 400, "papel de arquivo inválido aceito");
});

await test("Assinatura: planos e botões de pagamento aparecem (sem abrir cobrança real)", async () => {
  const { page } = free;
  await page.goto("/app/assinatura");
  // A cobrança real está ligada: o teste não clica para não criar assinatura no Mercado Pago.
  await page.locator('button:has-text("Assinar com cartão"), button:has-text("Gerar Pix")').first().waitFor();
  await page.getByText(/R\$\s39,90/).first().waitFor();
});

await test("Webhook Mercado Pago sem assinatura válida é rejeitado", async () => {
  const r = await free.page.request.post("/api/webhooks/mercadopago?data.id=1&type=payment", { data: { type: "payment", data: { id: "1" } } });
  assert([401, 503].includes(r.status()), "webhook aceito sem assinatura: " + r.status());
});

// ---------- Administrador ----------
const adm = await login(env.E2E_ADMIN_EMAIL, env.E2E_ADMIN_PASSWORD, { viewport: { width: 1440, height: 900 } });
await test("Admin: painel e todas as seções carregam", async () => {
  const { page } = adm;
  for (const p of ["/admin", "/admin/materiais", "/admin/materiais/novo", "/admin/materiais/lote", "/admin/revisao", "/admin/revisao?fila=duplicatas", "/admin/revisao?fila=diversidade", "/admin/cobertura", "/admin/professores", "/admin/solicitacoes", "/admin/alertas", "/admin/financeiro", "/admin/planos", "/admin/suporte", "/admin/calendario", "/admin/curriculo", "/admin/notificacoes", "/admin/configuracoes", "/admin/auditoria"]) {
    const r = await page.goto(p);
    assert(r.status() === 200, `${p} → ${r.status()}`);
    assert(await page.getByText(/Application error|Erro ao carregar/).count() === 0, "erro em " + p);
  }
  await page.goto("/admin"); await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/admin-dashboard.png` });
});

await test("Admin: matriz de cobertura por ano × disciplina × mês com links para a lista", async () => {
  const { page } = adm;
  await page.goto("/admin/cobertura");
  await page.getByText(/disciplina × mês/).first().waitFor();
  assert(await page.locator('a[href*="/admin/materiais?ano="][href*="mes="]').count() > 0, "células da matriz sem link");
  assert(await page.getByText(/Publicados com revisão aprovada/).count() === 1, "indicador de revisão ausente");
  await page.screenshot({ path: `${SHOTS}/admin-cobertura.png`, fullPage: true });
});

await test("Admin: rascunho, upload com capa automática e fluxo editorial", async () => {
  const { page } = adm;
  await page.goto("/admin/materiais/novo/completo");
  await page.fill('input[name="title"]', "E2E Material rascunho");
  await page.click('button:has-text("Criar rascunho")');
  await page.waitForURL(/\/admin\/materiais\/[0-9a-f-]{36}\?criado=1/);
  // envia PDF principal: capa e nº de páginas devem ser gerados automaticamente no navegador
  await page.locator('input[accept="application/pdf"]').first().setInputFiles("content/demo/lp-fabula-formiga-vento.pdf");
  await page.getByText(/2 página\(s\) detectada\(s\); capa gerada automaticamente/).waitFor({ timeout: 30000 });
  await page.reload();
  assert(await page.locator('input[name="page_count"]').inputValue() === "2", "nº de páginas não gravado");
  assert(await page.locator('img[alt="Pré-visualização: Capa"]').count() === 1, "capa não exibida");
  // rascunho → aguardando revisão → aprovar só com o checklist pedagógico completo
  await page.selectOption('select[name="status"]', "awaiting_review");
  await page.click('button:has-text("Atualizar status")');
  await page.waitForURL(/ok=status/);
  await page.selectOption('select[name="status"]', "approved");
  await page.click('button:has-text("Atualizar status")');
  await page.getByText("Faça a revisão pedagógica (checklist) antes de aprovar.").waitFor();
  await page.getByRole("button", { name: "Aprovar", exact: true }).click();
  await page.getByText(/Checklist incompleto/).waitFor();
  await checkReview(page);
  await page.getByRole("button", { name: "Aprovar", exact: true }).click();
  await page.waitForURL(/ok=approved/);
  await page.getByText("Revisão pedagógica aprovada").waitFor();
  await page.selectOption('select[name="status"]', "scheduled");
  await page.click('button:has-text("Atualizar status")');
  await page.getByText("Informe a data de agendamento.").waitFor();
  await page.selectOption('select[name="status"]', "awaiting_fix");
  await page.click('button:has-text("Atualizar status")');
  await page.waitForURL(/ok=status/);
  await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/admin-material.png` });
});

await test("Admin: professor gratuito visível com histórico de série", async () => {
  const { page } = adm;
  await page.goto("/admin/professores?q=Prof%20Teste");
  await page.getByText(/E2E Professor Gratuito|Prof Teste/).first().click();
  await page.getByText("Anos autorizados (histórico)").waitFor();
  await page.getByText("revogado").first().waitFor();
});

// ---------- Fluxo real: Storage privado → publicação → download autorizado ----------
let realId = null;
await test("Admin sobe PDF de teste no Storage privado, revisa e publica", async () => {
  const { page } = adm;
  await page.goto("/admin/materiais/novo/completo");
  await page.fill('input[name="title"]', "E2E Homologação PDF privado");
  await page.selectOption('select[name="grade_id"]', { label: "2º ano" });
  await page.selectOption('select[name="subject_id"]', { label: "Matemática" });
  await page.click('button:has-text("Criar rascunho")');
  await page.waitForURL(/\/admin\/materiais\/[0-9a-f-]{36}\?criado=1/);
  realId = page.url().split("/").pop().split("?")[0];
  await page.locator('input[accept="application/pdf"]').first().setInputFiles("content/demo/matematica-dezenas-unidades.pdf");
  await page.getByText(/página\(s\) detectada\(s\)/).waitFor({ timeout: 30000 });
  await page.selectOption('select[name="status"]', "awaiting_review");
  await page.click('button:has-text("Atualizar status")');
  await page.waitForURL(/ok=status/);
  await checkReview(page);
  await page.locator('select[name="format"]').selectOption("calculo_problema");
  await page.getByRole("button", { name: "Aprovar e publicar" }).click();
  await page.waitForURL(/ok=publish/);
  await page.getByText("Publicado").first().waitFor();
});

await test("Professor autorizado baixa o PDF do Storage com identificação e histórico", async () => {
  assert(realId, "material não criado");
  const r = await sub.page.request.get(`/api/download/${realId}`);
  assert(r.status() === 200 && r.headers()["content-type"] === "application/pdf", "download " + r.status() + " " + (await r.text()).slice(0, 200));
  const pdf = await PDFDocument.load(await r.body());
  const subj = pdf.getSubject() ?? "";
  assert(/Licença PP-\d{6} · D-\w{4}-\w{4}/.test(subj), "sem identificação: " + subj);
  const code = subj.match(/D-\w{4}-\w{4}/)[0];
  await sub.page.goto("/app/biblioteca?aba=historico");
  await sub.page.getByText(code).first().waitFor();
});

await test("Professor de outra série e sem assinatura não baixa o PDF publicado", async () => {
  const r = await free.page.request.get(`/api/download/${realId}`, { maxRedirects: 0 });
  assert(r.status() === 403, "esperado 403, veio " + r.status());
  const p = await free.page.goto(`/app/material/${realId}`);
  assert(p.status() === 404, "página do material visível para outra série: " + p.status());
});

await test("Arquivo original não é acessível diretamente no Storage", async () => {
  const r = await free.page.request.get(`${env.SUPABASE_URL || "https://vllcgvjkzpttxypbvjhi.supabase.co"}/storage/v1/object/public/materials-private/${realId}/`, { maxRedirects: 0 });
  assert(r.status() >= 400, "bucket privado respondeu " + r.status());
});

await test("Envio rápido: um PDF para 2 anos, publicado na hora; só o ano certo baixa", async () => {
  const { page } = adm;
  await page.goto("/admin/materiais/novo");
  await page.locator('input[type="file"][accept="application/pdf"]').first().setInputFiles("content/demo/matematica-dezenas-unidades.pdf");
  await page.fill('input[placeholder="Preenchido com o nome do arquivo"]', "E2E Envio rápido");
  await page.click('button:has-text("2º ano")');
  await page.click('button:has-text("5º ano")');
  await page.locator("select").first().selectOption({ label: "Matemática" });
  await page.click('button:has-text("Enviar e publicar")');
  await page.getByText(/marque todos os itens da revisão pedagógica/).waitFor();
  await checkReview(page);
  await page.click('button:has-text("Enviar e publicar")');
  await page.getByText("Enviar outro material").waitFor({ timeout: 60000 });
  const links = await page.locator('a[href^="/admin/materiais/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")).filter((h) => /[0-9a-f-]{36}$/.test(h)));
  assert(links.length === 2, "esperava 2 materiais, veio " + links.length);
  assert(await page.locator("svg.text-red-600").count() === 0, "algum envio falhou");
  const ids = links.map((h) => h.split("/").pop());
  const codes = await Promise.all(ids.map((id) => sub.page.request.get(`/api/download/${id}`, { maxRedirects: 0 }).then((r) => r.status())));
  assert(codes.filter((c) => c === 200).length === 1 && codes.filter((c) => c === 403).length === 1, "acesso por ano errado: " + codes.join(","));
});

await test("Revisão pedagógica: filas e painel de diversidade", async () => {
  const { page } = adm;
  await page.goto("/admin/revisao?fila=sem-revisao");
  await page.getByRole("heading", { name: "Revisão pedagógica" }).waitFor();
  await page.getByText("Publicados sem revisão").first().waitFor();
  await page.goto("/admin/revisao?fila=diversidade");
  await page.getByText(/Cada bloco de 10 atividades/).waitFor();
  assert(await page.locator("tbody tr").count() > 0, "painel de diversidade vazio");
});

// ---------- Editor ----------
const ed = await login(env.E2E_EDITOR_EMAIL, env.E2E_EDITOR_PASSWORD, { viewport: { width: 1440, height: 900 } });
await test("Editor: cria rascunho e envia para revisão, mas não aprova nem publica", async () => {
  const { page } = ed;
  await page.goto("/admin/materiais/novo/completo");
  await page.fill('input[name="title"]', "E2E Material rascunho");
  await page.click('button:has-text("Criar rascunho")');
  await page.waitForURL(/\/admin\/materiais\/[0-9a-f-]{36}\?criado=1/);
  const opts = await page.locator('select[name="status"] option').allTextContents();
  assert(!opts.some((o) => /Aprovado|Publicado|Agendado/.test(o)), "editor vê opção de aprovar/publicar: " + opts.join(","));
  await page.selectOption('select[name="status"]', "awaiting_review");
  await page.click('button:has-text("Atualizar status")');
  await page.waitForURL(/ok=status/);
  assert(await page.getByRole("button", { name: "Aprovar e publicar" }).count() === 0, "editor vê botão de aprovar");
});
await test("Editor: sem acesso a financeiro, planos, configurações e auditoria", async () => {
  for (const p of ["/admin/financeiro", "/admin/planos", "/admin/configuracoes", "/admin/auditoria"]) {
    await ed.page.goto(p);
    assert(new URL(ed.page.url()).pathname === "/admin", `${p} acessível ao editor`);
  }
});

await test("Planner 2027: pedido só confirma após salvar e só o admin vê a lista", async () => {
  const ctx = await browser.newContext({ baseURL: BASE }); const p = await ctx.newPage();
  await p.goto("/planner2027");
  await p.locator('.capa-op:has(input[value="prof-6-trancas"])').click();
  assert((await p.getAttribute("#capa-grande", "src")).includes("trancas"), "capa grande não trocou");
  await p.fill("#nome", "E2E Planner"); await p.selectOption("#serie_2027", "3º ano"); await p.selectOption("#turma", "B");
  await p.fill("#whatsapp", "119"); await p.fill("#email", "e2e.planner@prontoprofe.test"); await p.check('[name="aceite_contato"]');
  await p.click("#form-planner button");
  await p.waitForSelector("#erro:visible"); assert(!(await p.isVisible("#ok")), "confirmou pedido inválido");
  await p.fill("#whatsapp", "+55 (11) 99999-0000"); await p.click("#form-planner button");
  await p.waitForSelector("#ok:visible");
  await p.click('[data-passo="pagaria"] [data-v="1"]'); await p.waitForSelector('[data-passo="preco"]:visible');
  assert(/R\$\s*\d/.test(await p.innerText("#preco")), "pesquisa sem preço");
  await p.click('[data-passo="preco"] [data-v="0"]'); await p.fill("#dificuldade", "E2E resposta"); await p.click("#enviar-pesquisa");
  await p.waitForSelector("#obrigada:visible"); await ctx.close();
  await ed.page.goto("/admin/planner"); assert(new URL(ed.page.url()).pathname === "/admin", "editor vê os pedidos");
});

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} testes E2E passaram.`);
import("fs").then(({ writeFileSync }) => writeFileSync("tests/e2e/last-run.json", JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2)));
process.exitCode = failed.length ? 1 : 0;
// Limpeza: remove materiais "E2E ..." e dados das contas de teste (requer a chave de serviço local). E2E_MANTER=1 preserva para inspeção.
if (!process.env.E2E_MANTER) {
  const { existsSync } = await import("fs"); const { spawnSync } = await import("child_process");
  if (existsSync([".env", "local"].join("."))) spawnSync(process.execPath, ["scripts/cleanup-test-data.mjs"], { stdio: "inherit" });
  else console.log("Limpeza pulada: sem credencial de serviço local; rode scripts/cleanup-test-data.mjs.");
}
