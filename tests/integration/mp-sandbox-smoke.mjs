// Smoke test contra a API REAL do Mercado Pago (credenciais de TESTE).
// O token NUNCA fica no código: vem de MP_ACCESS_TOKEN (ou é injetado pelo proxy do ambiente).
// Cria e cancela uma assinatura de cartão (preapproval) e cria uma preferência Pix — sem cobrar nada.
// Uso: MP_ACCESS_TOKEN=... [BUYER_EMAIL=...] node tests/integration/mp-sandbox-smoke.mjs
const T = process.env.MP_ACCESS_TOKEN, A = "https://api.mercadopago.com";
if (!T) { console.error("Defina MP_ACCESS_TOKEN"); process.exit(2); }
const BUYER = process.env.BUYER_EMAIL || "test_user_prontoprofe@testuser.com";
const SITE = "https://pronto-profe-nu.vercel.app";
const call = async (m, p, b, idem) => {
  const r = await fetch(A + p, { method: m, headers: { Authorization: `Bearer ${T}`, "Content-Type": "application/json", ...(idem ? { "X-Idempotency-Key": idem } : {}) }, body: b ? JSON.stringify(b) : undefined });
  return [r.status, await r.json().catch(() => ({}))];
};
const out = [];
const log = (k, ok, d = "") => { out.push({ k, ok }); console.log(ok ? "✓" : "✗", k, d); };

const me = await call("GET", "/users/me");
log("credencial válida (users/me)", me[0] === 200, `conta ${me[1].id} · ${me[1].nickname}`);
// trava de segurança: nunca rodar contra a conta real por engano
if (!process.env.EXPECTED_USER_ID || String(me[1].id) !== process.env.EXPECTED_USER_ID) {
  console.error(`ABORTADO: credencial da conta ${me[1].id}; informe EXPECTED_USER_ID com o User ID do VENDEDOR DE TESTE.`);
  process.exit(3);
}
const idem = "homolog-" + Date.now();
const pre = { reason: "ProntoProfe — homologação", external_reference: "sub:00000000-0000-4000-8000-000000000000", payer_email: BUYER, back_url: `${SITE}/app/assinatura`, status: "pending",
  auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: 39.9, currency_id: "BRL" } };
const p1 = await call("POST", "/preapproval", pre, idem);
log("cartão: cria assinatura (preapproval) com init_point", [200, 201].includes(p1[0]) && !!p1[1].init_point, `${p1[0]} ${p1[1].status ?? p1[1].message ?? ""}`);
const p2 = await call("POST", "/preapproval", pre, idem);
log("cartão: mesma X-Idempotency-Key não cria outra", p2[1].id === p1[1].id, p2[1].id === p1[1].id ? "mesmo id" : `outro (${p2[0]})`);
if (p1[1].id) {
  const c = await call("PUT", `/preapproval/${p1[1].id}`, { status: "cancelled" });
  const g = await call("GET", `/preapproval/${p1[1].id}`);
  log("cartão: cancelamento confirmado pela API (GET = cancelled)", c[0] === 200 && g[1].status === "cancelled", `PUT ${c[0]} · GET ${g[1].status}`);
  if (p2[1].id && p2[1].id !== p1[1].id) await call("PUT", `/preapproval/${p2[1].id}`, { status: "cancelled" });
}
const exp = new Date(Date.now() + 10 * 864e5).toISOString();
const pref = { items: [{ id: "smoke", title: "ProntoProfe — Professor (teste)", quantity: 1, unit_price: 39.9, currency_id: "BRL" }], payer: { email: BUYER },
  external_reference: "charge:00000000-0000-4000-8000-000000000000", notification_url: `${SITE}/api/webhooks/mercadopago?source_news=webhooks`,
  back_urls: { success: `${SITE}/app/assinatura`, pending: `${SITE}/app/assinatura`, failure: `${SITE}/app/assinatura` }, auto_return: "approved",
  payment_methods: { excluded_payment_types: [{ id: "credit_card" }, { id: "debit_card" }, { id: "ticket" }, { id: "atm" }, { id: "prepaid_card" }], installments: 1 },
  expires: true, expiration_date_to: exp, date_of_expiration: exp, statement_descriptor: "PRONTOPROFE" };
const f1 = await call("POST", "/checkout/preferences", pref, idem + "-pix");
log("Pix: cria preferência Checkout Pro com init_point", [200, 201].includes(f1[0]) && !!f1[1].init_point, `${f1[0]} ${f1[1].message ?? ""}`);
const f2 = await call("POST", "/checkout/preferences", pref, idem + "-pix");
log("Pix: mesma X-Idempotency-Key não cria outra", f2[1].id === f1[1].id, f2[1].id === f1[1].id ? "mesmo id" : `outro (${f2[0]})`);
const pm = await call("GET", "/v1/payment_methods");
log("Pix habilitado na conta", Array.isArray(pm[1]) && pm[1].some((x) => x.id === "pix"));
console.log(`\n${out.filter((o) => o.ok).length}/${out.length} verificações na API real do Mercado Pago.`);
process.exitCode = out.every((o) => o.ok) ? 0 : 1;
