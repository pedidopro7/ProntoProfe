"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { previewExt, stampPreview } from "@/lib/preview-stamp";
import { Alert, Button } from "@/components/ui";

const CLEAN = "/material-covers/";
const AT_ONCE = 5;

/** Põe a marca d'água nas prévias antigas e, no fim, fecha o acesso às imagens sem marca. Pode ser interrompido e retomado. */
export function PreviewBatch({ pending }: { pending: number }) {
  const router = useRouter();
  const [done, setDone] = useState<number>();
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string }>();
  const running = done !== undefined;

  async function run() {
    setMsg(undefined); setDone(0);
    const supabase = createClient();
    let ok = 0;
    const failed = new Set<string>();
    for (;;) {
      const { data, error } = await supabase.from("materials").select("id,cover_url").like("cover_url", `%${CLEAN}%`).order("id").limit(100);
      if (error) { setMsg({ tone: "error", text: "A internet falhou no meio. Toque de novo para continuar de onde parou." }); break; }
      const queue = data.filter((m) => !failed.has(m.id));
      if (!queue.length) break;
      await Promise.all(Array.from({ length: AT_ONCE }, async () => {
        for (let m = queue.shift(); m; m = queue.shift()) {
          try {
            const path = decodeURIComponent(m.cover_url.split(CLEAN)[1]);
            const file = await supabase.storage.from("material-covers").download(path);
            if (file.error) throw file.error;
            const blob = await stampPreview(await createImageBitmap(file.data));
            const dest = path.replace(/\.\w+$/, `.${previewExt(blob)}`);
            const up = await supabase.storage.from("material-previews").upload(dest, blob, { contentType: blob.type, upsert: true });
            if (up.error) throw up.error;
            const url = supabase.storage.from("material-previews").getPublicUrl(dest).data.publicUrl;
            const saved = await supabase.from("materials").update({ cover_url: url }).eq("id", m.id).select("id");
            if (saved.error || !saved.data.length) throw saved.error ?? new Error("sem permissão");
            setDone(++ok);
          } catch { failed.add(m.id); }
        }
      }));
    }
    const { data: left, error } = await supabase.rpc("close_clean_covers");
    if (!error && left === 0) setMsg({ tone: "success", text: "Pronto. Todas as prévias têm marca d'água e as imagens sem marca foram fechadas." });
    else setMsg((m) => m ?? { tone: "error", text: `${failed.size || left || "Algumas"} folhas ficaram sem marca. Toque de novo para tentar só essas.` });
    setDone(undefined);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {pending > 0 || running
        ? <Button type="button" onClick={run} disabled={running}>{running ? `Aplicando… ${done} de ${pending}` : `Aplicar a marca em ${pending} ${pending === 1 ? "prévia" : "prévias"}`}</Button>
        : !msg && <p className="text-sm font-semibold text-emerald-700">Todas as prévias têm marca d&apos;água.</p>}
      {running && <><progress max={pending} value={done} className="block h-2 w-full max-w-md accent-[#FF7A00]" aria-label="Progresso" /><p className="text-sm text-muted">Deixe esta página aberta até terminar.</p></>}
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </div>
  );
}
