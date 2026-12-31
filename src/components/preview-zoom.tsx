"use client";
import { useRef } from "react";
import { X, ZoomIn } from "lucide-react";
import { PaperPreview } from "@/components/paper-preview";

/** Miniatura que abre a folha em tela cheia para conferir antes de baixar. */
export function PreviewZoom({ cover, title, color }: { cover: string | null; title: string; color?: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const paper = <PaperPreview cover={cover} title={title} color={color} size="lg" priority className="w-full shadow-[0_30px_60px_-24px_rgb(11_45_91/.45)]" />;
  if (!cover) return <div className="mx-auto w-[min(72%,320px)]">{paper}</div>;
  return (
    <>
      <button type="button" onClick={() => dlg.current?.showModal()} className="relative mx-auto block w-[min(72%,320px)] cursor-zoom-in" aria-label={`Ampliar a folha: ${title}`}>
        {paper}
        <span className="absolute bottom-2 right-2 inline-flex h-9 items-center gap-1.5 rounded-full bg-navy px-3 text-xs font-bold text-white"><ZoomIn className="h-4 w-4" aria-hidden />Ampliar</span>
      </button>
      <dialog ref={dlg} className="zoom m-auto max-h-[96dvh] w-[min(96vw,760px)] max-w-none overflow-auto rounded-2xl bg-white p-0" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <button type="button" onClick={() => dlg.current?.close()} className="sticky right-3 top-3 z-10 float-right -mb-12 mr-3 mt-3 grid h-11 w-11 place-items-center rounded-full bg-navy text-white" aria-label="Fechar"><X className="h-5 w-5" /></button>
        {/* a capa já vem leve (webp de 720 px): servida direto, sem nova otimização */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover} alt={`Folha: ${title}`} loading="lazy" className="block w-full" />
      </dialog>
    </>
  );
}
