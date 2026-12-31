#!/usr/bin/env node
import { createHash } from "crypto";
/**
 * Importa um pacote de atividades (PDFs por matéria + Indice.csv) para o acervo.
 *
 *   node scripts/import-pacote.mjs <pasta-do-pacote> --ano 1 --mes 2 --ano-letivo 2027 [--preparar]
 *
 * Estrutura esperada (por matéria, ex.: LP/):
 *   LP-Colorido.pdf, LP-Cinza.pdf, LP-Para-colorir.pdf  → 1 página por atividade
 *   LP-Guia.pdf                                         → 2 atividades por página
 *
 * Fase 1 (sempre): separa páginas, confere o código impresso em cada página, recorta o guia por
 * atividade (cabeçalho + cartão da atividade + rodapé, vetorial), gera miniaturas. Saída em <pasta>/_saida.
 * Fase 2 (sem --preparar): envia ao Storage privado e cadastra como "Aguardando revisão" (publicação só após a revisão pedagógica). Idempotente: código já cadastrado é pulado.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { stamp } from "./marca-previa.mjs";
const require = createRequire(import.meta.url);
const { PDFDocument } = require("pdf-lib");
const sharp = require("sharp");

const args = process.argv.slice(2);
const dir = path.resolve(args[0] ?? "");
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const GRADE_POS = Number(opt("--ano", "1"));
const MONTH = Number(opt("--mes", "2"));
const SCHOOL_YEAR = Number(opt("--ano-letivo", String(new Date().getFullYear() + 1)));
const PREPARE_ONLY = args.includes("--preparar");
if (args.includes("--publicar")) {
  console.error("--publicar foi removido: atividades importadas vão para 'Aguardando revisão' e só são publicadas após a revisão pedagógica em /admin/revisao.");
  process.exit(1);
}
if (!existsSync(path.join(dir, "Indice.csv"))) { console.error("Indice.csv não encontrado em " + dir); process.exit(1); }

const SUBJECTS = {
  LP: "lingua-portuguesa", M: "matematica", C: "ciencias", H: "historia", G: "geografia",
  A: "arte", EF: "educacao-fisica", LI: "lingua-inglesa", TPA: "tecnologias-aprendizagem",
};
const VARIANTS = [["main", "Colorido"], ["main_bw", "Cinza"], ["coloring", "Para-colorir"]];
const CODE_RE = /^PP-([A-Z]+)-(\d{2})-(\d{2})-([A-Z])-(\d{2})-V(\d+)$/;

const out = path.join(dir, "_saida");
mkdirSync(out, { recursive: true });
const problems = [];
const fail = (m) => problems.push(m);
const norm = (s) => s.normalize("NFC").replace(/\s+/g, " ").trim();
const pdftext = (file, page, bbox = false) =>
  execFileSync("pdftotext", ["-f", String(page), "-l", String(page), ...(bbox ? ["-bbox"] : ["-layout"]), file, "-"], { encoding: "utf8" });

// datas do PDF de origem → arquivos gerados são reprodutíveis (mesma entrada, mesmos bytes)
const stampDates = (doc, src) => { const d = src.getCreationDate() ?? new Date("2027-01-01T00:00:00Z"); doc.setCreationDate(d); doc.setModificationDate(d); };

// ---------- 1. Índice ----------
const lines = readFileSync(path.join(dir, "Indice.csv"), "utf8").replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
const header = lines.shift().split(";");
const col = (n) => header.indexOf(n);
const rows = lines.map((l) => {
  const c = l.split(";");
  return { code: c[col("Código")].trim(), subjectName: c[col("Componente")].trim(), title: c[col("Título")].trim(), oad: c[col("OAD principal")].trim(),
    page: Number(c[col("Página PDF")]), source: c[col("Fonte")].trim(), prep: c[col("Preparação e evidência")].trim() };
});
const seen = new Set();
for (const r of rows) {
  const m = r.code.match(CODE_RE);
  if (!m) { fail(`código inválido: ${r.code}`); continue; }
  if (seen.has(r.code)) fail(`código repetido no índice: ${r.code}`);
  seen.add(r.code);
  r.sigla = m[1]; r.num = Number(m[5]);
  if (!SUBJECTS[r.sigla]) fail(`matéria desconhecida: ${r.sigla} (${r.code})`);
  if (Number(m[2]) !== GRADE_POS) fail(`${r.code}: ano ${m[2]} ≠ ${GRADE_POS}`);
  if (Number(m[3]) !== MONTH) fail(`${r.code}: mês ${m[3]} ≠ ${MONTH}`);
  if (!new RegExp(`^EF0${GRADE_POS}${r.sigla}\\d{2}$`).test(r.oad)) fail(`${r.code}: objetivo ${r.oad} não corresponde a matéria/ano`);
  if (!/^https:\/\/educacao\.sme\.prefeitura\.sp\.gov\.br\/.+\.pdf#page=\d+$/.test(r.source)) fail(`${r.code}: fonte inesperada`);
  if (!r.source.endsWith(`#page=${r.page}`)) fail(`${r.code}: página da fonte ≠ ${r.page}`);
}
console.log(`Índice: ${rows.length} linhas`);

// ---------- 2. PDFs por matéria ----------
const bySigla = {};
for (const r of rows) (bySigla[r.sigla] ??= []).push(r);
for (const [sigla, list] of Object.entries(bySigla)) {
  list.sort((a, b) => a.num - b.num);
  const sdir = path.join(dir, sigla);
  const files = Object.fromEntries(VARIANTS.map(([role, suf]) => [role, path.join(sdir, `${sigla}-${suf}.pdf`)]));
  const guidePath = path.join(sdir, `${sigla}-Guia.pdf`);
  for (const f of [...Object.values(files), guidePath]) if (!existsSync(f)) fail(`arquivo ausente: ${f}`);
  if (problems.length) break;

  // páginas de aluno: 1 por atividade, na ordem
  for (const [role, file] of Object.entries(files)) {
    const src = await PDFDocument.load(readFileSync(file));
    if (src.getPageCount() !== list.length) fail(`${path.basename(file)}: ${src.getPageCount()} páginas, esperado ${list.length}`);
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const txt = pdftext(file, i + 1);
      if (!txt.includes(r.code)) { fail(`${path.basename(file)} p.${i + 1}: código ${r.code} não encontrado na página`); continue; }
      const doc = await PDFDocument.create();
      const [p] = await doc.copyPages(src, [i]);
      doc.addPage(p);
      doc.setTitle(`${r.title} — ${r.code}`); doc.setProducer("ProntoProfe"); doc.setCreator("ProntoProfe");
      stampDates(doc, src);
      const dest = path.join(out, `${r.code}__${role}.pdf`);
      writeFileSync(dest, await doc.save());
      // verificação do arquivo gerado (abre, 1 página, código presente)
      const chk = await PDFDocument.load(readFileSync(dest));
      if (chk.getPageCount() !== 1 || !pdftext(dest, 1).includes(r.code)) fail(`${dest}: verificação falhou`);
    }
  }

  // guia: localiza os cartões por código e recompõe uma página por atividade
  const guide = await PDFDocument.load(readFileSync(guidePath));
  const found = new Map();
  for (let gp = 1; gp <= guide.getPageCount(); gp++) {
    const bbox = pdftext(guidePath, gp, true);
    const words = [...bbox.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
      .map((w) => ({ x: +w[1], y0: +w[2], y1: +w[4], t: w[5] }));
    const codes = words.filter((w) => CODE_RE.test(w.t));
    const consult = words.filter((w) => w.t === "Consultar").map((w) => w.y1);
    const footerTop = Math.min(...words.filter((w) => w.t === "SME").map((w) => w.y0));
    const layout = pdftext(guidePath, gp);
    for (const c of codes) {
      if (found.has(c.t)) fail(`guia: ${c.t} aparece duas vezes`);
      // título do cartão = linha imediatamente acima do código; cartão vai até o "Consultar" seguinte
      const titleTop = Math.max(...words.filter((w) => w.y1 < c.y0 && w.y1 > c.y0 - 30).map((w) => w.y0));
      const bottom = Math.min(...consult.filter((y) => y > c.y0));
      found.set(c.t, { page: gp, top: titleTop - 18, bottom: bottom + 18, footerTop: footerTop - 14, layout });
    }
  }
  const [W, H] = [595.28, 841.89];
  for (const r of list) {
    const g = found.get(r.code);
    if (!g) { fail(`guia: ${r.code} não encontrado`); continue; }
    const pageW = guide.getPage(g.page - 1).getSize();
    const hp = pageW.height;
    const firstCardTop = Math.min(...[...found.values()].filter((x) => x.page === g.page).map((x) => x.top));
    const doc = await PDFDocument.create();
    const page = doc.addPage([pageW.width, hp]);
    const src = guide.getPage(g.page - 1);
    const [head, card, foot] = await doc.embedPages([src, src, src], [
      { left: 0, right: pageW.width, top: hp, bottom: hp - firstCardTop },
      { left: 0, right: pageW.width, top: hp - g.top, bottom: hp - g.bottom },
      { left: 0, right: pageW.width, top: hp - g.footerTop, bottom: 0 },
    ]);
    page.drawPage(head, { x: 0, y: hp - firstCardTop });
    page.drawPage(card, { x: 0, y: hp - firstCardTop - (g.bottom - g.top) });
    page.drawPage(foot, { x: 0, y: 0 });
    doc.setTitle(`Guia do professor — ${r.title} — ${r.code}`); doc.setProducer("ProntoProfe");
    stampDates(doc, guide);
    writeFileSync(path.join(out, `${r.code}__answer_key.pdf`), await doc.save());
    void W; void H;
    // texto do guia: tarefa central + preparação, conferido com o índice
    const block = g.layout.slice(g.layout.indexOf(r.code));
    const tarefa = norm((block.split("Tarefa central")[1] ?? "").split("Preparação, respostas")[0]);
    const prep = norm((block.split("critérios de observação")[1] ?? "").split("Consultar objetivo")[0]);
    if (!tarefa) fail(`guia ${r.code}: tarefa central vazia`);
    if (norm(prep) !== norm(r.prep)) fail(`guia ${r.code}: orientação difere do índice\n   guia:   ${prep}\n   índice: ${r.prep}`);
    if (!block.includes(r.oad)) fail(`guia ${r.code}: objetivo ${r.oad} ausente no cartão`);
    r.tarefa = tarefa;
    r.guidePage = g.page;
  }
  if (found.size !== list.length) fail(`guia ${sigla}: ${found.size} cartões, esperado ${list.length}`);

  // miniaturas da versão colorida
  for (const r of list) {
    const base = path.join(out, `${r.code}__thumb`);
    execFileSync("pdftoppm", ["-png", "-singlefile", "-scale-to-x", "720", "-scale-to-y", "-1", path.join(out, `${r.code}__main.pdf`), base]);
    await sharp(base + ".png").flatten({ background: "#ffffff" }).webp({ quality: 80 }).toFile(base + ".webp");
  }
  console.log(`✓ ${sigla}: ${list.length} atividades preparadas`);
}

writeFileSync(path.join(out, "manifesto.json"), JSON.stringify(rows, null, 2));
if (problems.length) { console.error(`\n✗ ${problems.length} problema(s):\n- ` + problems.join("\n- ")); process.exit(1); }
console.log(`\nFase 1 ok: ${rows.length} atividades, ${rows.length * 3} PDFs de aluno, ${rows.length} guias, ${rows.length} miniaturas.`);
if (PREPARE_ONLY) process.exit(0);

// ---------- 3. Envio e cadastro ----------
const { createClient } = require("@supabase/supabase-js");
const envFile = path.join(process.cwd(), ".env" + ".local");
const env = Object.fromEntries(readFileSync(envFile, "utf8").split("\n").filter((l) => l && !l.startsWith("#") && l.includes("="))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const one = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };

const grade = await one(db.from("grades").select("id,network_id,name").eq("position", GRADE_POS).single());
const subjects = Object.fromEntries((await one(db.from("subjects").select("id,slug"))).map((s) => [s.slug, s.id]));
const admin = await one(db.from("profiles").select("id").eq("role", "admin").order("created_at").limit(1).single());
const prior = await one(db.from("materials").select("id,code,status").in("code", rows.map((r) => r.code)));
// rascunho com código do pacote = importação interrompida no meio: apaga e refaz
for (const m of prior.filter((x) => x.status === "draft")) {
  const files = await one(db.from("material_files").select("storage_path").eq("material_id", m.id));
  if (files.length) await db.storage.from("materials-private").remove(files.map((f) => f.storage_path));
  await one(db.from("materials").delete().eq("id", m.id));
  console.log(`  refazendo cadastro incompleto: ${m.code}`);
}
const existing = new Set(prior.filter((x) => x.status !== "draft").map((m) => m.code));
const slugify = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function upload(bucket, p, body, contentType) {
  for (let t = 1; ; t++) {
    const { error } = await db.storage.from(bucket).upload(p, body, { contentType, upsert: true });
    if (!error) return;
    if (t >= 5) throw new Error(`${p}: ${error.message || "falha de rede"}`);
    await sleep(1500 * t);
  }
}
// status final: aguardando revisão (nada é publicado automaticamente)
// mesma data para o pacote inteiro: no acervo, a ordem segue o código (01 → 20)
let created = 0, skipped = 0;
for (const r of rows) {
  if (existing.has(r.code)) { skipped++; continue; }
  const subject_id = subjects[SUBJECTS[r.sigla]];
  if (!subject_id) throw new Error(`disciplina ${SUBJECTS[r.sigla]} não existe no banco`);
  const m = await one(db.from("materials").insert({
    kind: "activity", network_id: grade.network_id, grade_id: grade.id, subject_id,
    code: r.code, title: r.title, slug: `${slugify(r.title)}-${r.code.toLowerCase()}`,
    description: r.tarefa, instructions: `Preparação, respostas ou critérios de observação (guia do professor):\n${r.prep}`,
    reference_month: MONTH, school_year: SCHOOL_YEAR, page_count: 1,
    curriculum_code: r.oad, curriculum_source_url: r.source, curriculum_source_page: r.page,
    has_answer_key: true, has_bw_version: true, has_coloring_version: true,
    status: "draft", created_by: admin.id, updated_by: admin.id,
  }).select("id").single());
  try {
    for (const role of ["main", "main_bw", "coloring", "answer_key"]) {
      const file = path.join(out, `${r.code}__${role}.pdf`);
      const p = `${m.id}/${role}-v1.pdf`;
      const buf = readFileSync(file);
      await upload("materials-private", p, buf, "application/pdf");
      await one(db.from("material_files").insert({ material_id: m.id, file_role: role, storage_bucket: "materials-private", storage_path: p,
        version: 1, is_current: true, size_bytes: statSync(file).size, page_count: 1, uploaded_by: admin.id,
        content_sha256: createHash("sha256").update(buf).digest("hex") }));
    }
    const thumb = `${m.id}/capa-${r.code.toLowerCase()}.webp`;
    await upload("material-previews", thumb, await stamp(path.join(out, `${r.code}__thumb.webp`)), "image/webp");
    const cover_url = db.storage.from("material-previews").getPublicUrl(thumb).data.publicUrl;
    // nunca aprovado/publicado automaticamente: entra na fila de revisão pedagógica (/admin/revisao)
    const status = "awaiting_review";
    await one(db.from("materials").update({ cover_url, status, published_at: null }).eq("id", m.id));
    await one(db.from("material_status_history").insert([
      { material_id: m.id, to_status: "draft", changed_by: admin.id, note: "Importado do pacote " + path.basename(dir) },
      { material_id: m.id, from_status: "draft", to_status: status, changed_by: admin.id, note: "Importação conferida (código, 3 versões, guia, miniatura) — aguarda revisão pedagógica" },
    ]));
    created++;
    if (created % 20 === 0) console.log(`  … ${created} cadastradas`);
  } catch (e) {
    // não deixa cadastro nem arquivos pela metade
    await db.storage.from("materials-private").remove(["main", "main_bw", "coloring", "answer_key"].map((x) => `${m.id}/${x}-v1.pdf`));
    await db.storage.from("material-previews").remove([`${m.id}/capa-${r.code.toLowerCase()}.webp`]);
    await db.from("materials").delete().eq("id", m.id);
    throw new Error(`${r.code}: ${e.message}`);
  }
}
console.log(`\nCadastro: ${created} novas, ${skipped} já existiam (puladas).`);
