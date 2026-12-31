// Remove dados criados pelos testes automatizados (contas e2e.*@prontoprofe.test e materiais "E2E ...").
// Uso: node scripts/cleanup-test-data.mjs            → limpa dados de teste, mantém as contas
//      node scripts/cleanup-test-data.mjs --contas   → também APAGA as contas de teste (antes da abertura pública)
import { createRequire } from "module"; import { readFileSync } from "fs";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: mats } = await db.from("materials").select("id").ilike("title", "E2E %");
for (const m of mats ?? []) {
  for (const bucket of ["materials-private", "material-covers", "material-previews"]) {
    const { data: files } = await db.storage.from(bucket).list(m.id);
    if (files?.length) await db.storage.from(bucket).remove(files.map((f) => `${m.id}/${f.name}`));
  }
}
if (mats?.length) await db.from("materials").delete().in("id", mats.map((m) => m.id));
const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
const test = (users?.users ?? []).filter((u) => /^e2e\..+@prontoprofe\.test$/.test(u.email ?? "") || /Homologa/i.test(String(u.user_metadata?.full_name ?? "")));
const ids = test.map((u) => u.id);
for (const t of ["lesson_plans", "reports", "personal_events", "collections", "favorites", "downloads", "notifications", "user_devices"]) await db.from(t).delete().in("user_id", ids);
await db.from("leads_planner").delete().eq("email", "e2e.planner@prontoprofe.test");
const homologOnly = process.argv.includes("--homologacao");
if (homologOnly) {
  const h = test.filter((u) => /Homologa/i.test(String(u.user_metadata?.full_name ?? "")));
  for (const t of ["payments", "charges", "subscriptions", "support_tickets", "grade_change_requests"]) await db.from(t).delete().in("user_id", h.map((u) => u.id));
  for (const u of h) await db.auth.admin.deleteUser(u.id);
  console.log(`contas de homologação apagadas: ${h.length}`);
}
if (process.argv.includes("--contas")) {
  for (const t of ["payments", "subscriptions"]) await db.from(t).delete().in("user_id", ids);
  for (const u of test) await db.auth.admin.deleteUser(u.id);
  console.log(`contas de teste apagadas: ${test.length}`);
}
console.log(`materiais E2E removidos: ${mats?.length ?? 0}; contas de teste: ${test.map((u) => u.email).join(", ")}`);
