#!/usr/bin/env node
/**
 * Valida um pacote importado direto no banco e no Storage.
 *   node scripts/validar-pacote.mjs <prefixo-do-codigo> <pasta/_saida>   ex.: PP-%-01-02-B-  .../_saida
 * Confere: contagens por matéria, 3 versões + guia por atividade, miniaturas acessíveis, arquivos no
 * Storage idênticos (bytes) aos gerados, classificação (ano/mês/matéria/objetivo) e duplicidades.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");
const { PDFDocument } = require("pdf-lib");

const [like, outDir] = process.argv.slice(2);
const env = Object.fromEntries(readFileSync(path.join(process.cwd(), ".env" + ".local"), "utf8").split("\n").filter((l) => l && !l.startsWith("#") && l.includes("="))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const SIG = { LP: "lingua-portuguesa", M: "matematica", C: "ciencias", H: "historia", G: "geografia", A: "arte", EF: "educacao-fisica", LI: "lingua-inglesa", TPA: "tecnologias-aprendizagem" };
const manifest = JSON.parse(readFileSync(path.join(outDir, "manifesto.json"), "utf8"));
const byCode = Object.fromEntries(manifest.map((r) => [r.code, r]));
const errs = [];
const sha = (b) => createHash("sha256").update(b).digest("hex");
// compara conteúdo ignorando só as datas de criação/modificação dos metadados
const undated = async (b) => { const d = await PDFDocument.load(b); const t = new Date(0); d.setCreationDate(t); d.setModificationDate(t); return d.save(); };

const { data: mats, error } = await db.from("materials")
  .select("id,code,title,status,reference_month,school_year,kind,cover_url,curriculum_code,curriculum_source_url,has_bw_version,has_coloring_version,has_answer_key,grade:grades(position),subject:subjects(slug),files:material_files(file_role,storage_path,storage_bucket,is_current,size_bytes)")
  .like("code", like);
if (error) throw error;

// rede instável: repete chamadas que falham por conexão
const retry = async (fn) => { for (let i = 1; ; i++) { try { return await fn(); } catch (e) { if (i >= 5) throw e; await new Promise((r) => setTimeout(r, 1000 * i)); } } };

const counts = {};
for (const m of mats) {
  const r = byCode[m.code];
  if (!r) { errs.push(`${m.code}: não está no índice`); continue; }
  counts[r.sigla] = (counts[r.sigla] ?? 0) + 1;
  if (m.subject.slug !== SIG[r.sigla]) errs.push(`${m.code}: matéria ${m.subject.slug}`);
  if (m.grade.position !== 1 || m.reference_month !== 2 || m.kind !== "activity") errs.push(`${m.code}: classificação ano/mês/tipo`);
  if (m.title !== r.title || m.curriculum_code !== r.oad || m.curriculum_source_url !== r.source) errs.push(`${m.code}: título/objetivo/fonte divergem do índice`);
  if (m.status !== "published") errs.push(`${m.code}: status ${m.status}`);
  if (!m.has_bw_version || !m.has_coloring_version || !m.has_answer_key) errs.push(`${m.code}: flags de versão`);
  const cur = m.files.filter((f) => f.is_current);
  for (const role of ["main", "main_bw", "coloring", "answer_key"]) {
    const f = cur.filter((x) => x.file_role === role);
    if (f.length !== 1) { errs.push(`${m.code}: ${f.length} arquivo(s) ${role}`); continue; }
    const { data: blob, error: de } = await retry(async () => { const r = await db.storage.from(f[0].storage_bucket).download(f[0].storage_path); if (r.error && !/not.?found/i.test(r.error.message ?? "")) throw r.error; return r; });
    if (de || !blob) { errs.push(`${m.code}: ${role} ausente no Storage`); continue; }
    const buf = new Uint8Array(await blob.arrayBuffer());
    const local = readFileSync(path.join(outDir, `${m.code}__${role}.pdf`));
    if (sha(buf) !== sha(local) && sha(await undated(buf)) !== sha(await undated(local))) errs.push(`${m.code}: ${role} difere do arquivo gerado`);
    try { const d = await PDFDocument.load(buf); if (d.getPageCount() !== 1) errs.push(`${m.code}: ${role} com ${d.getPageCount()} páginas`); }
    catch { errs.push(`${m.code}: ${role} corrompido`); }
  }
  const head = await retry(() => fetch(m.cover_url, { method: "HEAD" }));
  if (!head.ok || !/image\/webp/.test(head.headers.get("content-type") ?? "")) errs.push(`${m.code}: miniatura inacessível (${head.status})`);
}
const missing = manifest.filter((r) => !mats.some((m) => m.code === r.code)).map((r) => r.code);
if (missing.length) errs.push(`faltando: ${missing.join(", ")}`);
const dup = mats.length - new Set(mats.map((m) => m.code)).size;
const titleDup = mats.length - new Set(mats.map((m) => m.title + "|" + m.subject.slug)).size;

console.log(JSON.stringify({ atividades: mats.length, porMateria: counts, pdfsAluno: mats.length * 3, guias: mats.length, miniaturas: mats.filter((m) => m.cover_url).length, duplicidadeCodigo: dup, tituloRepetidoNaMateria: titleDup }, null, 2));
if (errs.length) { console.log(`\n✗ ${errs.length} problema(s):\n- ` + errs.join("\n- ")); process.exit(1); }
console.log("\n✓ Validação completa sem problemas.");
