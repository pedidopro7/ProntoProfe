#!/usr/bin/env node
/**
 * Preenche material_files.content_sha256 (migration 023) para os PDFs principais atuais que ainda não têm hash.
 * Só lê do Storage e grava a coluna nova; idempotente (pula quem já tem). Uso: node scripts/backfill-hash.mjs [--todos-papeis]
 */
import { createHash } from "crypto";
import { readFileSync } from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");
const envFile = [".env", "local"].join(".");
const env = Object.fromEntries(readFileSync(envFile, "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const allRoles = process.argv.includes("--todos-papeis");

let done = 0, failed = 0;
const failedIds = new Set();
for (;;) {
  let q = db.from("material_files").select("id,storage_bucket,storage_path").is("content_sha256", null).eq("is_current", true).limit(50);
  if (!allRoles) q = q.eq("file_role", "main");
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const todo = (data ?? []).filter((f) => !failedIds.has(f.id));
  if (!todo.length) break;
  for (const f of todo) {
    const dl = await db.storage.from(f.storage_bucket).download(f.storage_path);
    if (!dl.data) { failed++; failedIds.add(f.id); console.error("falha ao ler", f.storage_path, dl.error?.message); continue; }
    const sha = createHash("sha256").update(Buffer.from(await dl.data.arrayBuffer())).digest("hex");
    const up = await db.from("material_files").update({ content_sha256: sha }).eq("id", f.id);
    if (up.error) { failed++; failedIds.add(f.id); console.error("falha ao gravar", f.id, up.error.message); } else done++;
  }
}
console.log(`hash gravado: ${done}; falhas: ${failed}`);
