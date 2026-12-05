// Homologação do ciclo de cobrança contra o app (local ou URL de homologação) + banco real.
// Simula os webhooks do Asaas (mesmo formato do sandbox) e confere o efeito real no acesso do professor.
// Requer: .env.local (SUPABASE_SERVICE_ROLE_KEY, ASAAS_WEBHOOK_TOKEN, CRON_SECRET) e .env.test.local (E2E_COB_*).
// Uso: BASE_URL=http://localhost:3000 node tests/integration/billing.mjs
import { createRequire } from "module";
import { readFileSync, writeFileSync } from "fs";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

const load = (f) => Object.fromEntries(readFileSync(f, "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const env = { ...load(".env.local"), ...load(".env.test.local"), ...process.env };
const BASE = env.BASE_URL || "http://localhost:3000";
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const results = [];
const test = async (name, fn) => { try { await fn(); results.push({ name, ok: true }); console.log("✓", name); } catch (e) { results.push({ name, ok: false, error: e.message }); console.log("✗", name, "\n   ", e.message); } };
const assert = (c, m) => { if (!c) throw new Error(m); };
const hook = (body, token = env.ASAAS_WEBHOOK_TOKEN) => fetch(`${BASE}/api/webhooks/asaas`, { method: "POST", headers: { "content-type": "application/json", "asaas-access-token": token }, body: JSON.stringify(body) });
const run = Date.now().toString(36);
const SUB = `sub_HOMOLOG_${run}`;
const pay = (event, id, dueDate, status, extra = {}) => ({ id: `evt_${run}_${event}_${id}_${status}`, event, payment: { id: `pay_${run}_${id}`, subscription: SUB, value: 39.9, netValue: 37.9, billingType: "PIX", status, dueDate, invoiceUrl: "https://sandbox.asaas.com/i/teste", ...extra } });

const { data: u } = await admin.from("profiles").select("id").eq("full_name", "E2E Cobranca").single();
const { data: plan } = await admin.from("plans").select("id").eq("slug", "mensal-1-ano").single();
const { data: m2 } = await admin.from("materials").select("id").eq("slug", "demo-dezenas-e-unidades").single();
await admin.from("subscriptions").delete().eq("user_id", u.id);
const { data: sub } = await admin.from("subscriptions").insert({ user_id: u.id, plan_id: plan.id, status: "pending", price_cents: 3990, provider_subscription_id: SUB }).select("id").single();

const teacher = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
await teacher.auth.signInWithPassword({ email: env.E2E_COB_EMAIL, password: env.E2E_COB_PASSWORD });
const canDownload = async () => { const r = await teacher.rpc("register_download", { p_material: m2.id, p_file_role: "main" }); return !r.error ? true : r.error.message; };
const subRow = async () => (await admin.from("subscriptions").select("*").eq("id", sub.id).single()).data;
const evRow = async (id) => (await admin.from("webhook_events").select("*").eq("event_id", id).maybeSingle()).data;

await test("Checkout pendente: professor ainda não baixa", async () => assert((await canDownload()) === "ASSINATURA_NECESSARIA", "deveria bloquear"));
await test("Webhook sem token / token errado → 401", async () => {
  assert((await hook(pay("PAYMENT_CONFIRMED", "1", "2026-12-05", "CONFIRMED"), "errado")).status === 401, "aceitou token errado");
});
const confirm1 = pay("PAYMENT_CONFIRMED", "1", new Date().toISOString().slice(0, 10), "CONFIRMED");
await test("Confirmação → assinatura ativa, pagamento gravado, evento processado, acesso liberado", async () => {
  const r = await hook(confirm1); assert(r.status === 200, "status " + r.status);
  const s = await subRow(); assert(s.status === "active" && s.current_period_end, "não ativou");
  const p = (await admin.from("payments").select("*").eq("provider_payment_id", confirm1.payment.id).single()).data;
  assert(p?.status === "confirmed" && p.amount_cents === 3990 && p.net_amount_cents === 3790, "pagamento");
  assert((await evRow(confirm1.id))?.processed_at, "evento não marcado como processado");
  assert((await canDownload()) === true, "acesso não liberado");
});
await test("Evento duplicado → ignorado sem efeito", async () => {
  const before = (await subRow()).current_period_end;
  const r = await (await hook(confirm1)).json(); assert(r.duplicate === true, JSON.stringify(r));
  assert((await subRow()).current_period_end === before, "período mudou");
});
await test("Atraso antigo fora de ordem → não derruba acesso", async () => {
  const old = pay("PAYMENT_OVERDUE", "0", "2026-10-05", "OVERDUE");
  assert((await hook(old)).status === 200, "status");
  assert((await subRow()).status === "active", "regrediu");
  assert(((await evRow(old.id))?.error ?? "").startsWith("ignorado"), "motivo não registrado");
});
await test("Falha de gravação → 500, evento NÃO processado; reentrega corrige", async () => {
  const bad = pay("PAYMENT_RECEIVED", "2", "data-invalida", "RECEIVED");
  const r = await hook(bad); assert(r.status === 500, "esperado 500, veio " + r.status);
  const e = await evRow(bad.id); assert(e && !e.processed_at && e.error, "evento marcado como processado após falha");
  const fixed = { ...bad, payment: { ...bad.payment, dueDate: (await subRow()).current_period_end.slice(0, 10) } };
  assert((await hook(fixed)).status === 200, "reentrega falhou");
  assert((await evRow(bad.id))?.processed_at, "reentrega não marcou processado");
});
await test("Renovação → período estendido", async () => {
  const s0 = await subRow();
  assert(new Date(s0.current_period_end) > new Date(Date.now() + 40 * 864e5), "não estendeu: " + s0.current_period_end);
});
await test("Atraso da cobrança atual → past_due; acesso mantido na carência", async () => {
  await admin.from("subscriptions").update({ current_period_end: new Date(Date.now() - 864e5).toISOString() }).eq("id", sub.id);
  const ev = pay("PAYMENT_OVERDUE", "3", new Date(Date.now() - 864e5).toISOString().slice(0, 10), "OVERDUE");
  assert((await hook(ev)).status === 200, "status");
  assert((await subRow()).status === "past_due", "não marcou atraso");
  assert((await canDownload()) === true, "carência não respeitada");
});
await test("Atraso além da carência → acesso bloqueado", async () => {
  await admin.from("subscriptions").update({ current_period_end: new Date(Date.now() - 10 * 864e5).toISOString() }).eq("id", sub.id);
  assert((await canDownload()) === "ASSINATURA_NECESSARIA", "deveria bloquear");
});
await test("Pagamento do atraso → reativa", async () => {
  const ev = pay("PAYMENT_RECEIVED", "3", new Date().toISOString().slice(0, 10), "RECEIVED");
  assert((await hook(ev)).status === 200, "status");
  assert((await subRow()).status === "active" && (await canDownload()) === true, "não reativou");
});
await test("Cancelamento → mantém acesso até o fim do período", async () => {
  const ev = { id: `evt_${run}_del`, event: "SUBSCRIPTION_DELETED", subscription: { id: SUB } };
  assert((await hook(ev)).status === 200, "status");
  assert((await subRow()).status === "canceled" && (await canDownload()) === true, "cancelamento");
});
await test("Expiração (cron) → status expired e acesso bloqueado", async () => {
  await admin.from("subscriptions").update({ current_period_end: new Date(Date.now() - 864e5).toISOString() }).eq("id", sub.id);
  assert((await fetch(`${BASE}/api/cron/publicar`)).status === 401, "cron sem segredo aceito");
  const r = await fetch(`${BASE}/api/cron/publicar`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
  assert(r.status === 200, "cron " + r.status);
  assert((await subRow()).status === "expired", "não expirou");
  assert((await canDownload()) === "ASSINATURA_NECESSARIA", "acesso após expirar");
});

// limpeza dos dados desta execução
await admin.from("downloads").delete().eq("user_id", u.id);
await admin.from("payments").delete().eq("subscription_id", sub.id);
await admin.from("subscriptions").delete().eq("id", sub.id);
await admin.from("webhook_events").delete().like("event_id", `evt_${run}%`);
await admin.from("notifications").delete().eq("user_id", u.id);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} testes de cobrança passaram (${BASE}).`);
writeFileSync("tests/integration/last-billing.json", JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
process.exitCode = failed.length ? 1 : 0;
