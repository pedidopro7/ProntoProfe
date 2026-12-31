"use client";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Botão "Instalar aplicativo": prompt nativo no Android/Chrome; instruções no iPhone. Oculto se já instalado. */
export function InstallApp({ compact = false }: { compact?: boolean }) {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(true);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener("beforeinstallprompt", h);
    window.addEventListener("appinstalled", () => setInstalled(true));
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (installed || (!evt && !ios)) return null;
  const click = async () => { if (evt) { await evt.prompt(); await evt.userChoice; setEvt(null); } else setOpen(true); };
  return (
    <>
      <button type="button" onClick={click} className={compact ? "grid h-11 w-11 place-items-center rounded-xl text-navy" : "flex w-full items-center gap-3 rounded-xl bg-orange-soft min-h-11 px-3 text-[15px] font-semibold text-navy hover:bg-orange-100"} aria-label="Instalar aplicativo">
        <Download className="h-5 w-5 text-orange" />{!compact && "Instalar aplicativo"}
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-navy-950/40 p-4 sm:items-center" role="dialog" aria-modal onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between"><p className="text-lg font-extrabold text-navy">Instalar no iPhone</p><button onClick={() => setOpen(false)} aria-label="Fechar" className="-mr-2 -mt-2 grid h-11 w-11 place-items-center"><X className="h-5 w-5 text-muted" /></button></div>
            <ol className="mt-4 space-y-3 text-[15px]">
              <li className="flex gap-3"><b className="text-orange-700">1.</b><span>No Safari, toque em <Share className="inline h-4 w-4 align-text-bottom text-navy" /> <b>Compartilhar</b>.</span></li>
              <li className="flex gap-3"><b className="text-orange-700">2.</b><span>Escolha <b>Adicionar à Tela de Início</b>.</span></li>
              <li className="flex gap-3"><b className="text-orange-700">3.</b><span>Toque em <b>Adicionar</b>. Pronto: o ProntoProfe abre como aplicativo.</span></li>
            </ol>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
