// Backend Supabase simulado (somente leitura) para renderizar o app real localmente com os dados publicados do acervo.
import http from "http";
import { readFileSync } from "fs";
const F = JSON.parse(readFileSync(new URL("./fixtures.json", import.meta.url)));
const UID = "00000000-0000-4000-8000-000000000001";
const G2 = F.grades.find((g) => g.code === "EF1-2"), G3 = F.grades.find((g) => g.code === "EF1-3");
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "demo@prontoprofe.test", email_confirmed_at: "2026-12-01T00:00:00Z", app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" };
const tables = {
  profiles: [{ id: UID, full_name: "Marina Souza", role: "teacher", network_id: "5f0cd3a0-05ad-4d62-86b8-9fb2c7a8b46b", has_dual_position: true, license_code: "PP-000000", onboarded_at: "2026-12-01T00:00:00Z", marketing_opt_in: false, suspended_at: null, preferences: { tour_done: true } }],
  teacher_grades: [{ slot: 1, user_id: UID, active: true, grade: G2 }, { slot: 2, user_id: UID, active: true, grade: G3 }],
  subscriptions: [{ id: "s1", user_id: UID, status: "active", created_at: "2026-12-01T00:00:00Z", current_period_end: "2027-01-01T00:00:00Z", plan: { name: "Acúmulo de cargo", slug: "acumulo", max_grades: 2, interval: "month" } }],
  grade_subjects: F.grade_subjects,
  materials: F.materials.map((m) => ({ ...m, objectives: [] })),
};
function filterRows(rows, params) {
  let out = rows;
  for (const [k, v] of params) {
    if (["select", "order", "limit", "offset"].includes(k)) continue;
    const m = /^(eq|gte|lte|neq|is)\.(.*)$/.exec(v); if (!m) continue;
    const [, op, val] = m;
    out = out.filter((r) => {
      const x = r[k]; if (x === undefined) return true;
      if (op === "eq") return String(x) === val;
      if (op === "neq") return String(x) !== val;
      if (op === "gte") return String(x) >= val;
      if (op === "lte") return String(x) <= val;
      if (op === "is") return val === "null" ? x == null : true;
      return true;
    });
  }
  const lim = params.get("limit"); if (lim) out = out.slice(0, Number(lim));
  return out;
}
http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const send = (code, body, headers = {}) => { res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "content-range", ...headers }); res.end(body === undefined ? "" : JSON.stringify(body)); };
  if (req.method === "OPTIONS") return send(204);
  if (url.pathname === "/auth/v1/user") return send(200, user);
  if (url.pathname.startsWith("/auth/v1/")) return send(200, {});
  if (url.pathname === "/rest/v1/rpc/has_active_subscription") return send(200, true);
  if (url.pathname.startsWith("/rest/v1/rpc/")) return send(200, null);
  const t = url.pathname.replace("/rest/v1/", "");
  if (req.method !== "GET" && req.method !== "HEAD") return send(201, []);
  const rows = filterRows(tables[t] ?? [], url.searchParams);
  const headers = { "content-range": `0-${Math.max(0, rows.length - 1)}/${rows.length}` };
  if (req.method === "HEAD") return send(200, undefined, headers);
  const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
  if (single) return rows[0] ? send(200, rows[0], headers) : send(406, { code: "PGRST116", message: "no rows" });
  console.log(t, url.search.slice(0, 120), "→", rows.length);
  send(200, rows, headers);
}).listen(54321, () => console.log("mock on 54321"));
