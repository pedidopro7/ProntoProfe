"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";

/** Link de download com resposta imediata: o PDF leva alguns segundos para ser identificado com a licença. */
export function DownloadLink({ href, className, children, icon, label, busyText = "Preparando…" }: {
  href: string; className?: string; children?: ReactNode; icon: ReactNode; label?: string; busyText?: string;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  // o navegador não avisa quando o PDF chega: depois de 5 s libera o botão e atualiza o contador do mês
  useEffect(() => { if (!busy) return; const t = setTimeout(() => { setBusy(false); router.refresh(); }, 5000); return () => clearTimeout(t); }, [busy, router]);
  return (
    <a href={href} aria-label={label} title={label} onClick={(e) => { if (busy) e.preventDefault(); else setBusy(true); }} className={cn(className, busy && "opacity-80")}>
      {busy ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden /> : icon}
      {children && <span role={busy ? "status" : undefined}>{busy ? busyText : children}</span>}
    </a>
  );
}
