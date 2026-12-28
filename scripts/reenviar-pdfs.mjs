#!/usr/bin/env node
/** Substitui no Storage os PDFs de pastas preparadas que mudaram (mesmo caminho) e atualiza hash e tamanho.
 *  Só mexe em material aguardando revisão. node scripts/reenviar-pdfs.mjs <pasta>... */
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(readFileSync(path.join(process.cwd(), [".env", "local"].join(".")), "utf8").split("\n").filter((l) => l && !l.startsWith("#") && l.includes("="))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const one = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };
const queue = []; let same = 0;
for (const d of process.argv.slice(2)) {
  const codes = JSON.parse(readFileSync(path.join(d, "manifesto.json"), "utf8")).map((r) => r.code);
  const mats = await one(db.from("materials").select("code,status,material_files(id,file_role,storage_path,content_sha256,is_current)").in("code", codes));
  if (mats.length !== codes.length) throw new Error(`${d}: ${mats.length} de ${codes.length} no banco`);
  for (const m of mats) {
    if (m.status !== "awaiting_review") throw new Error(`${m.code}: status ${m.status}`);
    for (const f of m.material_files.filter((x) => x.is_current)) {
      const buf = readFileSync(path.join(d, `${m.code}__${f.file_role}.pdf`)), sha = createHash("sha256").update(buf).digest("hex");
      if (sha === f.content_sha256) same++; else queue.push({ f, sha, file: path.join(d, `${m.code}__${f.file_role}.pdf`) });
    }
  }
}
console.log(`${queue.length} a substituir, ${same} iguais`);
let ok = 0; const errors = [];
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let j; errors.length < 5 && (j = queue.shift()); ) {
    const buf = readFileSync(j.file);
    for (let t = 1; ; t++) {
      const { error } = await db.storage.from("materials-private").upload(j.f.storage_path, buf, { contentType: "application/pdf", upsert: true });
      const e2 = error ?? (await db.from("material_files").update({ content_sha256: j.sha, size_bytes: buf.length }).eq("id", j.f.id)).error;
      if (!e2) { ok++; break; }
      if (t >= 5) { errors.push(`${j.f.storage_path}: ${e2.message}`); break; }
      await new Promise((r) => setTimeout(r, 1500 * t));
    }
  }
}));
console.log(`${ok} substituídos, ${errors.length} erro(s), ${queue.length} não tentados`, ...errors);
process.exit(errors.length ? 1 : 0);
