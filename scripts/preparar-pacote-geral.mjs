#!/usr/bin/env node
/**
 * Prepara um pacote "geral" (1 PDF por versão com 1 página por atividade + Guia do Professor.pdf).
 *   node scripts/preparar-pacote-geral.mjs <saida> <colorido.pdf> <cinza.pdf> <contorno.pdf> <guia.pdf> [sufixo-codigo] [sufixo-titulo]
 * Confere o código impresso em cada página de cada versão contra o guia. Não envia nada.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { PDFDocument } = require("pdf-lib");
const sharp = require("sharp");
const [out, colorido, cinza, contorno, guia, sufCodigo = "", sufTitulo = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const problems = [];
const text = (f, ...a) => execFileSync("pdftotext", [...a, f, "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
const CODE = /\b([A-Z]+)-(0\d)-(\d{2})\b/;

// ---- guia: texto e posição dos cartões ----
const gtxt = text(guia, "-layout").replace(/ProntoProfe · Guia do professor.*?\d+ \/ \d+/g, "").replace(/\f/g, "\n");
const heads = [...gtxt.matchAll(/^\s*([A-Z]+-0\d-\d\d) · (.+)$/gm)];
const F = [["dinamica", "Dinâmica:", "· Tempo:"], ["tempo", "Tempo:", "· Objetivo:"], ["objetivo", "Objetivo:", "Materiais:"], ["materiais", "Materiais:", "Mediação:"],
  ["mediacao", "Mediação:", "Gabarito / critério:"], ["gabarito", "Gabarito / critério:", "Apoio:"], ["apoio", "Apoio:", "Desafio:"], ["desafio", "Desafio:", "Observar:"], ["observar", "Observar:", null]];
const items = heads.map((h, i) => {
  const body = gtxt.slice(h.index + h[0].length, heads[i + 1]?.index).replace(/\s+/g, " ").replace(/SME- SP/g, "SME-SP").trim();
  const d = { base: h[1], code: h[1] + sufCodigo, title: h[2].trim() + sufTitulo, sigla: h[1].split("-")[0], ano: Number(h[1].split("-")[1]) };
  for (const [k, a, z] of F) {
    const s = body.indexOf(a); const e = z ? body.indexOf(z, s + a.length) : body.length;
    if (s < 0 || e < 0) { problems.push(`${d.base}: campo ${k} ausente no guia`); d[k] = ""; continue; }
    d[k] = body.slice(s + a.length, e).trim();
    if (!d[k]) problems.push(`${d.base}: campo ${k} vazio`);
  }
  d.minutos = Number(d.tempo?.match(/(\d+) min/)?.[1]) || null;
  d.ef = d.objetivo?.match(new RegExp(`\\bEF0${d.ano}${d.sigla}\\d{2}\\b`))?.[0] ?? null;
  return d;
});
if (new Set(items.map((i) => i.base)).size !== items.length) problems.push("código repetido no guia");

const pos = new Map();
text(guia, "-bbox").split("<page ").slice(1).forEach((pg, pi) => {
  const words = [...pg.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</g)].map((w) => ({ x: +w[1], y0: +w[2], y1: +w[4], t: w[5] }));
  const tops = words.filter((w) => /^[A-Z]+-0\d-\d\d$/.test(w.t) && w.x < 60).map((w) => ({ c: w.t, y: w.y0 }));
  const foot = Math.min(...words.filter((w) => w.y0 > 800).map((w) => w.y0), 842);
  tops.forEach((t, i) => {
    const limit = tops[i + 1]?.y ?? foot;
    const last = Math.max(...words.filter((w) => w.y0 >= t.y - 1 && w.y1 <= limit).map((w) => w.y1));
    pos.set(t.c, { page: pi, top: t.y - 6, bottom: last + 6 });
  });
});

const stamp = (doc, src) => { const d = src.getCreationDate() ?? new Date("2027-01-01T00:00:00Z"); doc.setCreationDate(d); doc.setModificationDate(d); doc.setProducer("ProntoProfe"); doc.setCreator("ProntoProfe"); };
const g = await PDFDocument.load(readFileSync(guia));
for (const r of items) {
  const c = pos.get(r.base);
  if (!c) { problems.push(`${r.base}: cartão não localizado no guia`); continue; }
  const src = g.getPage(c.page); const { width, height: H } = src.getSize();
  const doc = await PDFDocument.create(); const page = doc.addPage([width, H]);
  const card = await doc.embedPage(src, { left: 0, right: width, top: H - c.top, bottom: H - c.bottom });
  page.drawPage(card, { x: 0, y: H - 50 - (c.bottom - c.top) });
  doc.setTitle(`Guia do professor — ${r.title} — ${r.code}`); stamp(doc, g);
  writeFileSync(path.join(out, `${r.code}__answer_key.pdf`), await doc.save());
}

// ---- páginas do aluno ----
for (const [role, file] of [["main", colorido], ["main_bw", cinza], ["coloring", contorno]]) {
  const src = await PDFDocument.load(readFileSync(file));
  const pages = text(file, "-layout").split("\f").slice(0, -1);
  if (src.getPageCount() !== items.length) problems.push(`${file}: ${src.getPageCount()} páginas, esperado ${items.length}`);
  for (let i = 0; i < items.length; i++) {
    const r = items[i];
    const code = pages[i].match(new RegExp(CODE.source, "g"))?.at(-1);
    if (code !== r.base) { problems.push(`${role} p.${i + 1}: código ${code} ≠ ${r.base}`); continue; }
    const doc = await PDFDocument.create();
    const [p] = await doc.copyPages(src, [i]); doc.addPage(p);
    doc.setTitle(`${r.title} — ${r.code}`); stamp(doc, src);
    writeFileSync(path.join(out, `${r.code}__${role}.pdf`), await doc.save());
  }
}
await Promise.all([0, 1, 2, 3].map(async (w) => {
  for (let i = w; i < items.length; i += 4) {
    const b = path.join(out, `${items[i].code}__thumb`);
    execFileSync("pdftoppm", ["-png", "-singlefile", "-scale-to-x", "720", "-scale-to-y", "-1", path.join(out, `${items[i].code}__main.pdf`), b]);
    await sharp(b + ".png").flatten({ background: "#ffffff" }).webp({ quality: 80 }).toFile(b + ".webp");
  }
}));
writeFileSync(path.join(out, "manifesto.json"), JSON.stringify(items, null, 1));
console.log(`${out}: ${items.length} atividades; ${problems.length} problema(s)`);
for (const p of problems) console.log(" - " + p);
process.exit(problems.length ? 1 : 0);
