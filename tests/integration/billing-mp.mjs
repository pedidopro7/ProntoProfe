// Homologação do Mercado Pago (cartão recorrente + Pix por vencimento) com:
//  - app Next real (BASE_URL) configurado com MP_API_URL apontando para o simulador abaixo;
//  - navegador real (Playwright) para cliques; banco Supabase real; webhooks assinados (x-signature).
// O simulador imita os endpoints usados (preapproval, preferences, payments, authorized_payments), inclusive idempotência.
// Uso: iniciar o app com MP_API_URL=http://localhost:4010 MP_ACCESS_TOKEN=teste MP_ENV=sandbox e rodar:
//      node tests/integration/billing-mp.mjs
import { createRequire } from "module";
import { readFileSync, writeFileSync } from "fs";
import http from "http";
import { createHmac, randomUUID } from "crypto";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");
const { chromium } = require("playwright");

const load = (f) => Object.fromEntries(readFileSync(f, "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const env = { ...load(".env.local"), ...load(".env.test.local"), ...process.env };
const BASE = env.BASE_URL || "http://localhost:3000";
const MOCK_PORT = 4010, MOCK = `http://localhost:${MOCK_PORT}`;
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// ---------------- simulador da API do Mercado Pago ----------------
const mp = { preapprovals: new Map(), preferences: new Map(), payments: new Map(), authorized: new Map(), idem: new Map(), failCancel: false, calls: [] };
const server = http.createServer(async (req, res) => {
  let raw = ""; for await (const c of req) raw += c;
  const body = raw ? JSON.parse(raw) : {};
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  const url = new URL(req.url, MOCK); const path = url.pathname;
  mp.calls.push(`${req.method} ${path}`);
  if (req.headers.authorization !== `Bearer ${env.MP_ACCESS_TOKEN}`) return send(401, { message: "invalid token" });
  const idem = req.headers["x-idempotency-key"];
  if (req.method === "GET" && path.startsWith("/checkout/")) { res.writeHead(200, { "content-type": "text/html" }); return res.end("<h1>Mercado Pago (simulado)</h1>"); }
  if (req.method === "POST" && path === "/preapproval") {
    if (idem && mp.idem.has(idem)) return send(201, mp.idem.get(idem));
    const id = "pre_" + randomUUID().slice(0, 8);
    const o = { id, status: "pending", init_point: `${MOCK}/checkout/preapproval/${id}`, external_reference: body.external_reference, auto_recurring: body.auto_recurring };
    mp.preapprovals.set(id, o); if (idem) mp.idem.set(idem, o); return send(201, o);
  }
  let m;
  if ((m = path.match(/^\/preapproval\/(.+)$/))) {
    const o = mp.preapprovals.get(m[1]); if (!o) return send(404, { message: "not found" });
    if (req.method === "PUT") { if (mp.failCancel) return send(500, { message: "internal error" }); Object.assign(o, body); }
    return send(200, o);
  }
  if (req.method === "POST" && path === "/checkout/preferences") {
    if (idem && mp.idem.has(idem)) return send(201, mp.idem.get(idem));
    const id = "pref_" + randomUUID().slice(0, 8);
    const o = { id, init_point: `${MOCK}/checkout/pix/${id}`, external_reference: body.external_reference, items: body.items, payment_methods: body.payment_methods };
    mp.preferences.set(id, o); if (idem) mp.idem.set(idem, o); return send(201, o);
  }
  if (path === "/v1/payments/search") { const ref = url.searchParams.get("external_reference"); return send(200, { results: [...mp.payments.values()].filter((p) => p.external_reference === ref) }); }
  if ((m = path.match(/^\/v1\/payments\/(.+)$/))) { const o = mp.payments.get(m[1]); return o ? send(200, o) : send(404, { message: "not found" }); }
  if ((m = path.match(/^\/authorized_payments\/(.+)$/))) { const o = mp.authorized.get(m[1]); return o ? send(200, o) : send(404, { message: "not found" }); }
  send(404, { message: "rota não simulada" });
});
await new Promise((r) => server.listen(MOCK_PORT, r));

// ---------------- utilitários ----------------
const results = [];
const test = async (name, fn) => { try { await fn(); results.push({ name, ok: true }); console.log("✓", name); } catch (e) { results.push({ name, ok: false, error: e.message }); console.log("✗", name, "\n   ", e.message); } };
const assert = (c, m) => { if (!c) throw new Error(m); };
const sign = (dataId, reqId) => { const ts = String(Date.now()); return `ts=${ts},v1=${createHmac("sha256", env.MP_WEBHOOK_SECRET).update(`id:${String(dataId).toLowerCase()};request-id:${reqId};ts:${ts};`).digest("hex")}`; };
const hookIds = new Set(); // ids simulados enviados ao webhook: só os eventos deles são apagados ao final
const hook = (type, id, { badSig = false } = {}) => {
  hookIds.add(String(id));
  const reqId = randomUUID();
  return fetch(`${BASE}/api/webhooks/mercadopago?data.id=${id}&type=${type}`, {
    method: "POST", headers: { "content-type": "application/json", "x-request-id": reqId, "x-signature": badSig ? "ts=1,v1=" + "0".repeat(64) : sign(id, reqId) },
    body: JSON.stringify({ type, action: `${type}.updated`, data: { id } }),
  });
};
const { data: profile } = await admin.from("profiles").select("id").eq("full_name", "E2E Cobranca").single();
const UID = profile.id;
const { data: m2 } = await admin.from("materials").select("id").eq("slug", "demo-dezenas-e-unidades").single();
const reset = async () => {
  const { data: subs } = await admin.from("subscriptions").select("id").eq("user_id", UID);
  for (const s of subs ?? []) { await admin.from("payments").delete().eq("subscription_id", s.id); await admin.from("charges").delete().eq("subscription_id", s.id); }
  await admin.from("subscriptions").delete().eq("user_id", UID);
};
await reset();
const teacher = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
await teacher.auth.signInWithPassword({ email: env.E2E_COB_EMAIL, password: env.E2E_COB_PASSWORD });
const canDownload = async () => { const r = await teacher.rpc("register_download", { p_material: m2.id, p_file_role: "main" }); return !r.error ? true : r.error.message; };
const liveSubs = async () => (await admin.from("subscriptions").select("*").eq("user_id", UID).in("status", ["pending", "active", "past_due", "trialing"])).data ?? [];
const sub = async (id) => (await admin.from("subscriptions").select("*").eq("id", id).single()).data;
const days = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);

const browser = await chromium.launch();
const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await page.goto("/entrar");
await page.fill('input[name="email"]', env.E2E_COB_EMAIL); await page.fill('input[name="password"]', env.E2E_COB_PASSWORD);
await Promise.all([page.waitForURL(/\/app/), page.click('button:has-text("Entrar")')]);
const subscribe = async (method) => {
  await page.goto("/app/assinatura");
  if (method === "pix") await page.locator('label:has-text("Pix")').first().click();
  const btn = page.getByRole("button", { name: method === "pix" ? "Gerar Pix" : "Assinar com cartão" });
  await Promise.all([page.waitForURL(new RegExp(`${MOCK}/checkout/`), { timeout: 30000 }), btn.dblclick()]);
};

// ================= CARTÃO =================
let cardSub;
await test("Cartão: clique duplo cria UMA assinatura e UMA preapproval; abre o checkout do MP", async () => {
  await subscribe("card");
  const live = await liveSubs();
  assert(live.length === 1 && live[0].status === "pending" && live[0].billing_method === "card" && live[0].provider_subscription_id, "assinaturas: " + JSON.stringify(live.map((s) => s.status)));
  assert(mp.preapprovals.size === 1, "preapprovals criadas: " + mp.preapprovals.size);
  const pre = [...mp.preapprovals.values()][0];
  assert(pre.auto_recurring.transaction_amount === 39.9 && pre.auto_recurring.frequency === 1, "valor/frequência: " + JSON.stringify(pre.auto_recurring));
  cardSub = live[0];
});
await test("Cartão: voltar ao painel reaproveita o mesmo link (sem nova cobrança)", async () => {
  await page.goto("/app/assinatura");
  const href = await page.getByRole("link", { name: "Continuar no Mercado Pago" }).getAttribute("href");
  assert(href === cardSub.checkout_url, "link diferente: " + href);
  assert(mp.preapprovals.size === 1 && (await liveSubs()).length === 1, "duplicou");
});
await test("Cartão pendente: sem acesso ao download", async () => assert((await canDownload()) === "ASSINATURA_NECESSARIA", "liberou antes do pagamento"));
await test("Webhook com assinatura inválida → 401", async () => assert((await hook("payment", "x", { badSig: true })).status === 401, "aceitou"));
await test("Cartão: 1º pagamento aprovado (confirmado na API) libera acesso por 1 mês", async () => {
  mp.payments.set("pc1", { id: "pc1", status: "approved", transaction_amount: 39.9, external_reference: `sub:${cardSub.id}`, date_approved: new Date().toISOString() });
  const r = await hook("payment", "pc1"); assert(r.status === 200, "status " + r.status);
  const s = await sub(cardSub.id);
  assert(s.status === "active" && Math.abs(days(s.current_period_end, new Date()) - 30) <= 2, "período: " + s.current_period_end);
  assert((await canDownload()) === true, "acesso não liberado");
});
await test("Cartão: webhook duplicado não renova em dobro", async () => {
  const before = (await sub(cardSub.id)).current_period_end;
  await hook("payment", "pc1"); await hook("payment", "pc1");
  assert((await sub(cardSub.id)).current_period_end === before, "período mudou");
});
await test("Cartão: 5 webhooks simultâneos da renovação aplicam UMA vez", async () => {
  const before = (await sub(cardSub.id)).current_period_end;
  mp.payments.set("pc2", { id: "pc2", status: "approved", transaction_amount: 39.9, external_reference: `sub:${cardSub.id}`, date_approved: new Date().toISOString() });
  mp.authorized.set("ap2", { id: "ap2", preapproval_id: cardSub.provider_subscription_id, status: "processed", transaction_amount: 39.9, payment: { id: "pc2", status: "approved" } });
  const rs = await Promise.all([hook("payment", "pc2"), hook("payment", "pc2"), hook("subscription_authorized_payment", "ap2"), hook("payment", "pc2"), hook("subscription_authorized_payment", "ap2")]);
  assert(rs.every((r) => r.status === 200), "status: " + rs.map((r) => r.status));
  const after = (await sub(cardSub.id)).current_period_end;
  const d = days(after, before); assert(d >= 28 && d <= 31, `estendeu ${d} dias`);
  const { count } = await admin.from("payments").select("id", { count: "exact", head: true }).eq("provider_payment_id", "pc2");
  assert(count === 1, "pagamentos gravados: " + count);
});
await test("Cartão: pagamento com valor menor não libera nem estende", async () => {
  const before = (await sub(cardSub.id)).current_period_end;
  mp.payments.set("pc3", { id: "pc3", status: "approved", transaction_amount: 1, external_reference: `sub:${cardSub.id}` });
  await hook("payment", "pc3");
  assert((await sub(cardSub.id)).current_period_end === before, "estendeu com valor menor");
});
await test("Cartão: falha do MP no cancelamento → erro na tela e nada muda", async () => {
  mp.failCancel = true;
  await page.goto("/app/assinatura"); page.once("dialog", (d) => d.accept());
  await page.click('button:has-text("Cancelar assinatura")');
  await page.getByText(/Não foi possível cancelar no Mercado Pago/).waitFor();
  assert((await sub(cardSub.id)).status === "active", "marcou cancelada sem confirmação");
  mp.failCancel = false;
});
await test("Cartão: cancelamento confirmado no MP interrompe cobranças e mantém acesso até o fim do período", async () => {
  const before = (await sub(cardSub.id)).current_period_end;
  await page.goto("/app/assinatura"); page.once("dialog", (d) => d.accept());
  await page.click('button:has-text("Cancelar assinatura")');
  await page.getByText(/Assinatura cancelada\. Você mantém o acesso até/).waitFor();
  assert(mp.preapprovals.get(cardSub.provider_subscription_id).status === "cancelled", "não cancelou no MP");
  assert(mp.calls.some((c) => c === `GET /preapproval/${cardSub.provider_subscription_id}`), "não confirmou pela API");
  const s = await sub(cardSub.id);
  assert(s.status === "canceled" && s.current_period_end === before, "período alterado");
  assert((await canDownload()) === true, "perdeu acesso antes do fim");
});
await test("Cartão: após o fim do período, cron expira e bloqueia", async () => {
  await admin.from("subscriptions").update({ current_period_end: new Date(Date.now() - 864e5).toISOString() }).eq("id", cardSub.id);
  const r = await fetch(`${BASE}/api/cron/publicar`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
  assert(r.status === 200, "cron " + r.status);
  assert((await sub(cardSub.id)).status === "expired" && (await canDownload()) === "ASSINATURA_NECESSARIA", "não expirou");
});

await test("Plano acúmulo: preapproval de R$ 49,90; voltar do checkout sem pagar não libera", async () => {
  await page.goto("/app/assinatura");
  await page.locator('label:has-text("Acúmulo de cargo")').click();
  await Promise.all([page.waitForURL(new RegExp(`${MOCK}/checkout/`)), page.getByRole("button", { name: "Assinar com cartão" }).click()]);
  const live = await liveSubs();
  const pre = mp.preapprovals.get(live[0].provider_subscription_id);
  assert(live[0].price_cents === 4990 && pre.auto_recurring.transaction_amount === 49.9, `valor ${live[0].price_cents} / ${pre.auto_recurring.transaction_amount}`);
  await page.goto("/app/assinatura?retorno=cartao"); // volta do MP sem autorizar
  await page.getByText(/Falta autorizar o cartão/).waitFor();
  assert((await canDownload()) === "ASSINATURA_NECESSARIA", "liberou sem pagamento");
  page.once("dialog", (d) => d.accept());
  await page.click('button:has-text("Cancelar assinatura")');
  await page.getByText(/Assinatura cancelada/).first().waitFor();
  assert((await liveSubs()).length === 0, "pendente não foi encerrada");
});

// ================= PIX =================
let pixSub, charge1;
await test("Pix: clique duplo cria UMA assinatura, UMA cobrança e UMA preferência só com Pix", async () => {
  const prefsBefore = mp.preferences.size;
  await subscribe("pix");
  const live = await liveSubs();
  assert(live.length === 1 && live[0].billing_method === "pix", "assinaturas: " + live.length);
  pixSub = live[0];
  const { data: ch } = await admin.from("charges").select("*").eq("subscription_id", pixSub.id);
  assert(ch.length === 1 && ch[0].status === "pending" && ch[0].amount_cents === 3990, "cobranças: " + JSON.stringify(ch.map((c) => c.status)));
  charge1 = ch[0];
  assert(mp.preferences.size === prefsBefore + 1, "preferências: " + (mp.preferences.size - prefsBefore));
  const pref = mp.preferences.get(charge1.provider_preference_id);
  const excluded = pref.payment_methods.excluded_payment_types.map((x) => x.id);
  assert(excluded.includes("credit_card") && excluded.includes("ticket") && !excluded.includes("bank_transfer"), "meios: " + excluded);
});
await test("Pix: botão 'Pagar com Pix' no painel reabre a mesma cobrança", async () => {
  const prefs = mp.preferences.size;
  await page.goto("/app/assinatura");
  await Promise.all([page.waitForURL(new RegExp(`${MOCK}/checkout/pix/${charge1.provider_preference_id}`)), page.click('button:has-text("Pagar com Pix")')]);
  assert(mp.preferences.size === prefs, "gerou nova preferência");
});
await test("Pix: pagamento aprovado libera acesso e quita a cobrança", async () => {
  mp.payments.set("px1", { id: "px1", status: "approved", transaction_amount: 39.9, external_reference: `charge:${charge1.id}`, date_approved: new Date().toISOString() });
  await hook("payment", "px1"); await hook("payment", "px1");
  const s = await sub(pixSub.id);
  const { data: c } = await admin.from("charges").select("status,provider_payment_id").eq("id", charge1.id).single();
  assert(s.status === "active" && c.status === "paid" && c.provider_payment_id === "px1", `sub ${s.status}, cobrança ${c.status}`);
  assert((await canDownload()) === true, "sem acesso");
});
let charge2;
await test("Pix: perto do vencimento o cron gera UMA nova cobrança (rodando 2x) e avisa o professor", async () => {
  const due = new Date(Date.now() + 3 * 864e5).toISOString();
  await admin.from("subscriptions").update({ current_period_end: due }).eq("id", pixSub.id);
  const prefs = mp.preferences.size;
  for (let i = 0; i < 2; i++) { const r = await fetch(`${BASE}/api/cron/publicar`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }); assert(r.status === 200, "cron " + r.status); }
  const { data: ch } = await admin.from("charges").select("*").eq("subscription_id", pixSub.id).eq("status", "pending");
  assert(ch.length === 1 && mp.preferences.size === prefs + 1, `cobranças pendentes ${ch.length}, preferências +${mp.preferences.size - prefs}`);
  charge2 = ch[0];
  const { count } = await admin.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", UID).eq("title", "Sua cobrança Pix está disponível");
  assert(count === 1, "notificações: " + count);
  await page.goto("/app/assinatura");
  await page.getByText(/Cobrança Pix — vencimento/).waitFor();
});
await test("Pix: pagar a renovação estende a partir do vencimento (não de hoje)", async () => {
  const before = (await sub(pixSub.id)).current_period_end;
  mp.payments.set("px2", { id: "px2", status: "approved", transaction_amount: 39.9, external_reference: `charge:${charge2.id}`, date_approved: new Date().toISOString() });
  await Promise.all([hook("payment", "px2"), hook("payment", "px2"), hook("payment", "px2")]);
  const d = days((await sub(pixSub.id)).current_period_end, before);
  assert(d >= 28 && d <= 31, `estendeu ${d} dias a partir do vencimento`);
});
await test("Pix: estorno da renovação desconta só aquele ciclo (o ciclo já pago continua valendo)", async () => {
  const before = (await sub(pixSub.id)).current_period_end;
  mp.payments.set("px2", { ...mp.payments.get("px2"), status: "refunded" });
  await hook("payment", "px2"); await hook("payment", "px2"); // repetido: idempotente
  const s = await sub(pixSub.id);
  const d = days(before, s.current_period_end);
  assert(s.status === "active" && d >= 28 && d <= 31, `status ${s.status}, descontou ${d} dias`);
  assert((await canDownload()) === true, "perdeu o acesso do ciclo pago");
});
await test("Pix: estorno do último ciclo pago expira o acesso", async () => {
  mp.payments.set("px1", { ...mp.payments.get("px1"), status: "refunded" });
  await hook("payment", "px1");
  assert((await sub(pixSub.id)).status === "expired" && (await canDownload()) === "ASSINATURA_NECESSARIA", "não expirou");
});
await test("Pix: pagamento que chega depois de a assinatura expirar reativa o acesso (sem outra assinatura viva)", async () => {
  mp.payments.set("px3", { id: "px3", status: "approved", transaction_amount: 39.9, external_reference: `charge:${charge2.id}`, date_approved: new Date().toISOString() });
  await hook("payment", "px3");
  const s = await sub(pixSub.id);
  assert(s.status === "active" && days(s.current_period_end, new Date().toISOString()) >= 28, `status ${s.status}`);
  assert((await canDownload()) === true, "pagou e ficou sem acesso");
});
await test("Eventos registrados com processamento (sem erros pendentes)", async () => {
  const { data } = await admin.from("webhook_events").select("event_id,processed_at,error").eq("provider", "mercadopago").is("processed_at", null);
  assert((data ?? []).length === 0, "eventos não processados: " + JSON.stringify(data));
});

await browser.close(); server.close();
await reset();
// NUNCA apagar todos os eventos do provedor: o banco é o de produção e guarda webhooks de pagamentos reais.
for (const id of hookIds) await admin.from("webhook_events").delete().eq("provider", "mercadopago").like("event_id", `%:${id}:%`);
await admin.from("notifications").delete().eq("user_id", UID);
await admin.from("downloads").delete().eq("user_id", UID);
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} testes Mercado Pago passaram (${BASE}).`);
writeFileSync("tests/integration/last-billing-mp.json", JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
process.exit(failed.length ? 1 : 0);
