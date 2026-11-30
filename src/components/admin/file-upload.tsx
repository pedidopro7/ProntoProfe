"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { registerFile, setCover } from "@/app/admin/materiais/actions";
import { PaperPreview } from "@/components/paper-preview";
import { Alert } from "@/components/ui";

const ROLES = [["main", "PDF principal (colorido)"], ["main_bw", "PDF preto e branco"], ["answer_key", "Gabarito"]] as const;

export function FileUpload({ materialId, cover }: { materialId: string; cover?: string | null }) {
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
  async function uploadCover(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return setMsg({ t: "error", m: "Envie PNG, JPG ou WEBP." });
    if (file.size > 5 * 1024 * 1024) return setMsg({ t: "error", m: "Imagem acima de 5 MB." });
    setBusy(true); setMsg(undefined);
    const supabase = createClient();
    const path = `${materialId}/capa-${Date.now()}.${file.type.split("/")[1]}`;
    const { error } = await supabase.storage.from("material-covers").upload(path, file, { contentType: file.type });
    if (error) { setBusy(false); return setMsg({ t: "error", m: `Falha no envio: ${error.message}` }); }
    const url = supabase.storage.from("material-covers").getPublicUrl(path).data.publicUrl;
    const r = await setCover(materialId, url);
    setBusy(false);
    setMsg(r?.error ? { t: "error", m: r.error } : { t: "success", m: "Capa atualizada." });
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-xl bg-canvas p-3">
        <div className="w-14 shrink-0"><PaperPreview cover={cover} title="Capa" /></div>
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span className="font-semibold text-navy">Capa / pré-visualização</span>
          <span className="text-xs text-muted">Imagem da 1ª página (PNG/JPG/WEBP). Pública — nunca envie o PDF aqui.</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => uploadCover(e.target.files?.[0])} className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-orange-soft file:px-3 file:py-2 file:font-semibold file:text-navy" />
        </label>
      </div>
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
