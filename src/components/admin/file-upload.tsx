"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { registerFile } from "@/app/admin/materiais/actions";
import { Alert } from "@/components/ui";

const ROLES = [["main", "PDF principal (colorido)"], ["main_bw", "PDF preto e branco"], ["answer_key", "Gabarito"]] as const;

export function FileUpload({ materialId }: { materialId: string }) {
  const [msg, setMsg] = useState<{ t: "error" | "success"; m: string }>();
  const [busy, setBusy] = useState(false);
  async function upload(role: string, file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf") return setMsg({ t: "error", m: "Envie um arquivo PDF." });
    if (file.size > 50 * 1024 * 1024) return setMsg({ t: "error", m: "Arquivo acima de 50 MB." });
    setBusy(true); setMsg(undefined);
    const supabase = createClient();
    const path = `${materialId}/${role}-${Date.now()}.pdf`;
    const { error } = await supabase.storage.from("materials-private").upload(path, file, { contentType: "application/pdf", upsert: false });
    if (error) { setBusy(false); return setMsg({ t: "error", m: `Falha no envio: ${error.message}` }); }
    const r = await registerFile({ materialId, role, bucket: "materials-private", path, size: file.size });
    setBusy(false);
    setMsg(r?.error ? { t: "error", m: r.error } : { t: "success", m: "Arquivo enviado. Versões anteriores foram preservadas no histórico." });
  }
  return (
    <div className="space-y-3">
      {ROLES.map(([role, label]) => (
        <label key={role} className="flex flex-col gap-1 text-sm">
          <span className="font-semibold text-navy">{label}</span>
          <input type="file" accept="application/pdf" disabled={busy} onChange={(e) => upload(role, e.target.files?.[0])} className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2 file:font-semibold file:text-navy" />
        </label>
      ))}
      {busy && <p className="text-sm text-muted">Enviando…</p>}
      {msg && <Alert tone={msg.t}>{msg.m}</Alert>}
    </div>
  );
}
