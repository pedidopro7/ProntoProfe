"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { registerFile, sendToReview } from "@/app/admin/materiais/actions";
import { Button, Field, Select } from "@/components/ui";
import { KIND_LABEL, MONTHS } from "@/lib/constants";
import { slugify } from "@/lib/format";
import { autoCover } from "@/components/admin/auto-cover";

type O = { id: string; name: string };
export function BulkUpload({ networks, grades, subjects }: { networks: O[]; grades: (O & { network_id: string })[]; subjects: O[]; gradeSubjects?: unknown; canPublish?: boolean }) {
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  async function run(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) return;
    setBusy(true); setLog([]);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    for (const file of files) {
      const title = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
      const { data: m, error } = await supabase.from("materials").insert({
        kind: fd.get("kind"), network_id: fd.get("network_id"), grade_id: fd.get("grade_id"), subject_id: fd.get("subject_id"),
        reference_month: fd.get("reference_month") ? Number(fd.get("reference_month")) : null, title,
        slug: `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`, status: "draft", created_by: user?.id,
      }).select("id").single();
      if (error || !m) { setLog((l) => [...l, `✗ ${file.name}: ${error?.message}`]); continue; }
      const path = `${m.id}/main-${Date.now()}.pdf`;
      const up = await supabase.storage.from("materials-private").upload(path, file, { contentType: "application/pdf" });
      if (up.error) { setLog((l) => [...l, `✗ ${file.name}: ${up.error.message}`]); continue; }
      await registerFile({ materialId: m.id, role: "main", bucket: "materials-private", path, size: file.size });
      const a = await autoCover(m.id, file, false).catch(() => null);
      const rev = fd.get("review") === "on" ? await sendToReview(m.id) : null;
      setLog((l) => [...l, `${rev?.error ? "⚠" : "✓"} ${title}${a ? ` — ${a.pages} pág.` : ""}${rev ? (rev.error ? ` — rascunho (${rev.error})` : " — na fila de revisão") : " — rascunho"}`]);
    }
    setBusy(false);
  }
  return (
    <form onSubmit={run} className="grid gap-4 sm:grid-cols-2">
      <Field label="Tipo"><Select name="kind">{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
      {networks.length > 1 ? <Field label="Rede"><Select name="network_id">{networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</Select></Field> : <input type="hidden" name="network_id" value={networks[0]?.id ?? ""} />}
      <Field label="Ano"><Select name="grade_id">{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
      <Field label="Disciplina"><Select name="subject_id">{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
      <Field label="Mês"><Select name="reference_month"><option value="">—</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field>
      <Field label="PDFs"><input type="file" name="files" accept="application/pdf" multiple required className="text-sm" /></Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="review" defaultChecked className="h-4 w-4 accent-[#FF7A00]" />Enviar para a revisão pedagógica (a publicação acontece em Revisão pedagógica)</label>
      <div className="sm:col-span-2"><Button disabled={busy}>{busy ? "Enviando..." : "Enviar PDFs"}</Button></div>
      {log.length > 0 && <ul className="space-y-1 text-sm sm:col-span-2">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
    </form>
  );
}
