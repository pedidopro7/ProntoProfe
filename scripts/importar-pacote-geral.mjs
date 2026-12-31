#!/usr/bin/env node
/**
 * Cadastra pastas preparadas (manifesto.json + PDFs + miniaturas) como "Aguardando revisão". Nunca aprova nem publica.
 *   node scripts/importar-pacote-geral.mjs <pasta>... [--ano-letivo 2027] [--so CODIGO] [--simular]
 * Idempotente: código já cadastrado é pulado; rascunho incompleto deste importador é refeito.
 */
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { stamp } from "./marca-previa.mjs";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const SCHOOL_YEAR = Number(opt("--ano-letivo") ?? 2027), ONLY = opt("--so");
const DRY = args.includes("--simular");
const dirs = args.filter((a) => !a.startsWith("--"));
const SUBJECTS = { LP: "lingua-portuguesa", M: "matematica", C: "ciencias", H: "historia", G: "geografia", A: "arte", EF: "educacao-fisica", LI: "lingua-inglesa", TPA: "tecnologias-aprendizagem" };
const ROLES = ["main", "main_bw", "coloring", "answer_key"], NOTE = "Importado do pacote geral";
const env = Object.fromEntries(readFileSync(path.join(process.cwd(), [".env", "local"].join(".")), "utf8").split("\n").filter((l) => l && !l.startsWith("#") && l.includes("="))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const one = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };
const slugify = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// títulos inteiros em maiúsculas viram "Só a primeira maiúscula" no catálogo (o PDF não muda)
const casing = (t) => (t === t.toUpperCase() ? t.toLowerCase().replace(/^\P{L}*\p{L}/u, (c) => c.toUpperCase()).replace(/([!?] )(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t);

const items = dirs.flatMap((d) => JSON.parse(readFileSync(path.join(d, "manifesto.json"), "utf8")).map((r) => {
  const mai = r.code.endsWith("-MAI");
  const files = ROLES.filter((x) => existsSync(path.join(d, `${r.code}__${x}.pdf`)));
  if (!files.includes("main") || !existsSync(path.join(d, `${r.code}__thumb.webp`))) throw new Error(`${r.code}: arquivo principal ou miniatura ausente`);
  const title = mai ? casing(r.title.replace(" (letra maiúscula)", "")) + " (letra maiúscula)" : casing(r.title);
  const guia = r.objetivo ? [["Materiais", r.materiais], ["Mediação", r.mediacao], ["Gabarito / critério", r.gabarito], ["Apoio", r.apoio], ["Desafio", r.desafio], ["Observar", r.observar],
    ["Objetivo informado no guia (a conferir na revisão)", r.objetivo]].map(([k, v]) => `${k}: ${v}`).join("\n") : null;
  return { ...r, dir: d, files, title, guia, description: (r.dinamica ?? r.comando).replace(/([^.!?])$/, "$1.") + (mai ? " Versão com texto em letra maiúscula." : ""),
    // vínculo "por afinidade" não é correspondência exata: fica só no texto, sem selo de código
    curriculum: r.ef && !/por afinidade/.test(r.objetivo) ? r.ef : null };
})).filter((r) => !ONLY || r.code === ONLY);
if (new Set(items.map((i) => i.code)).size !== items.length) throw new Error("código repetido entre as pastas");
console.log(`${items.length} atividades, ${items.reduce((a, r) => a + r.files.length, 0)} PDFs, ${items.filter((r) => r.curriculum).length} com código curricular, ${items.filter((r) => !r.guia).length} sem guia`);
if (DRY) { for (const r of items.filter((_, i) => i % 41 === 0)) console.log(r.code, "|", r.title, "|", r.description, "|", r.curriculum, "|", r.files.join(",")); process.exit(0); }

const grades = Object.fromEntries((await one(db.from("grades").select("id,network_id,position"))).map((g) => [g.position, g]));
const subjects = Object.fromEntries((await one(db.from("subjects").select("id,slug"))).map((s) => [s.slug, s.id]));
// autoria no admin real, nunca na conta de teste
let admin;
for (const p of await one(db.from("profiles").select("id").eq("role", "admin").order("created_at"))) {
  const { data, error } = await db.auth.admin.getUserById(p.id);
  if (error) throw new Error(error.message);
  if (!data.user.email?.endsWith("@prontoprofe.test")) { admin = p; break; }
}
if (!admin) throw new Error("nenhum admin real encontrado");
const prior = new Map();
for (let i = 0; i < items.length; i += 100) for (const m of await one(db.from("materials").select("id,code,status,created_at").in("code", items.slice(i, i + 100).map((r) => r.code)))) prior.set(m.code, m);
async function upload(bucket, p, body, contentType) {
  for (let t = 1; ; t++) {
    const { error } = await db.storage.from(bucket).upload(p, body, { contentType, upsert: true });
    if (!error) return;
    if (t >= 5) throw new Error(`${p}: ${error.message || "falha de rede"}`);
    await new Promise((r) => setTimeout(r, 1500 * t));
  }
}
async function undo(id) {
  const { data } = await db.storage.from("materials-private").list(id);
  if (data?.length) await db.storage.from("materials-private").remove(data.map((f) => `${id}/${f.name}`));
  const { data: c } = await db.storage.from("material-previews").list(id);
  if (c?.length) await db.storage.from("material-previews").remove(c.map((f) => `${id}/${f.name}`));
  await one(db.from("materials").delete().eq("id", id).eq("status", "draft"));
}
let created = 0, skipped = 0; const errors = [];
async function add(r) {
  const old = prior.get(r.code);
  if (old && old.status !== "draft") { skipped++; return; }
  if (old) {
    const h = await one(db.from("material_status_history").select("note").eq("material_id", old.id));
    if (!h.some((x) => x.note?.startsWith(NOTE))) throw new Error("já existe um rascunho com este código que não é deste importador");
    await undo(old.id);
  }
  const g = grades[r.ano], subject_id = subjects[SUBJECTS[r.sigla]];
  if (!g || !subject_id) throw new Error("ano ou disciplina não existe no banco");
  const m = await one(db.from("materials").insert({
    kind: "activity", network_id: g.network_id, grade_id: g.id, subject_id, code: r.code, title: r.title, slug: `${slugify(r.title)}-${r.code.toLowerCase()}`,
    description: r.description, instructions: r.guia, school_year: SCHOOL_YEAR, page_count: 1, estimated_minutes: r.minutos, curriculum_code: r.curriculum,
    has_answer_key: r.files.includes("answer_key"), has_bw_version: r.files.includes("main_bw"), has_coloring_version: r.files.includes("coloring"),
    status: "draft", created_by: admin.id, updated_by: admin.id,
  }).select("id").single());
  try {
    await one(db.from("material_status_history").insert({ material_id: m.id, to_status: "draft", changed_by: admin.id, note: NOTE }));
    for (const role of r.files) {
      const buf = readFileSync(path.join(r.dir, `${r.code}__${role}.pdf`)), p = `${m.id}/${role}-v1.pdf`;
      await upload("materials-private", p, buf, "application/pdf");
      await one(db.from("material_files").insert({ material_id: m.id, file_role: role, storage_bucket: "materials-private", storage_path: p, version: 1, is_current: true,
        size_bytes: buf.length, page_count: 1, uploaded_by: admin.id, content_sha256: createHash("sha256").update(buf).digest("hex") }));
    }
    const thumb = `${m.id}/capa-${r.code.toLowerCase()}.webp`;
    await upload("material-previews", thumb, await stamp(path.join(r.dir, `${r.code}__thumb.webp`)), "image/webp");
    await one(db.from("materials").update({ cover_url: db.storage.from("material-previews").getPublicUrl(thumb).data.publicUrl, status: "awaiting_review", published_at: null }).eq("id", m.id));
    await one(db.from("material_status_history").insert({ material_id: m.id, from_status: "draft", to_status: "awaiting_review", changed_by: admin.id,
      note: `${NOTE}: código e versões conferidos${r.guia ? "" : "; SEM guia do professor"} — aguarda revisão pedagógica` }));
    created++;
    if (created % 90 === 0) console.log(`  … ${created}`);
  } catch (e) { await undo(m.id).catch(() => {}); throw e; }
}
const queue = [...items];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let r; errors.length < 5 && (r = queue.shift()); ) await add(r).catch((e) => errors.push(`${r.code}: ${e.message}`));
}));
console.log(`Cadastro: ${created} novas, ${skipped} já existiam, ${errors.length} erro(s), ${queue.length} não tentadas.`);
for (const e of errors) console.log(" - " + e);
process.exit(errors.length ? 1 : 0);
