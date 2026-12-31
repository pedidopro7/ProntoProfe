"use client";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { BookOpen, NotebookPen, FolderHeart, X } from "lucide-react";
import { markTourSeen } from "./welcome-tour-actions";

const STEPS = [
  { icon: BookOpen, title: "Seus materiais, prontos", text: "Em Atividades está tudo do seu ano, separado por disciplina. Toque em Baixar no próprio cartão e o PDF já sai pronto para imprimir." },
  { icon: NotebookPen, title: "Planeje a semana em 1 clique", text: "No Planejador, escolha a semana: colocamos uma atividade em cada dia, prontas para baixar. Você só ajusta." },
  { icon: FolderHeart, title: "Tudo guardado para você", text: "Toque no coração para guardar uma atividade. Ela fica na sua biblioteca, junto com as pastas e o que você já baixou." },
];
const KEY = "pp_tour_v1";

/** Tour de boas-vindas (3 passos). Visto = guardado na conta (preferences.tour_seen_at) e neste navegador. */
export function WelcomeTour({ force = false, seen = false }: { force?: boolean; seen?: boolean }) {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    if (force) { setStep(0); return; }
    if (seen) return;
    try { if (!localStorage.getItem(KEY)) setStep(0); } catch { setStep(0); }
  }, [force, seen]);
  const close = () => { try { localStorage.setItem(KEY, "1"); } catch {} setStep(-1); if (!seen) markTourSeen().catch(() => {}); };
  if (step < 0) return null;
  const S = STEPS[step];
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-navy-950/50 p-4 sm:items-center" role="dialog" aria-modal aria-labelledby="tour-title">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl fade-in">
        <div className="relative bg-navy px-6 pb-8 pt-6 text-white">
          <button onClick={close} className="absolute right-2 top-2 grid h-11 w-11 place-items-center text-white/80 hover:text-white" aria-label="Pular apresentação"><X className="h-5 w-5" /></button>
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-orange"><S.icon className="h-7 w-7" /></span>
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-white/80">Passo {step + 1} de {STEPS.length}</p>
          <p id="tour-title" className="mt-1 font-display text-2xl font-black">{S.title}</p>
        </div>
        <div className="p-6">
          <p className="leading-relaxed text-ink">{S.text}</p>
          <div className="mt-6 flex items-center justify-between">
            <div className="flex gap-1.5">{STEPS.map((_, i) => <span key={i} className={`h-2 rounded-full transition-all ${i === step ? "w-6 bg-orange" : "w-2 bg-line"}`} />)}</div>
            <div className="flex gap-2">
              {step > 0 && <button onClick={() => setStep(step - 1)} className="rounded-xl h-11 px-4 font-semibold text-navy hover:bg-canvas">Voltar</button>}
              <button onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : close())} className="rounded-xl h-11 bg-orange px-5 font-bold text-navy-950 hover:bg-orange-600">{step < STEPS.length - 1 ? "Próximo" : "Começar"}</button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
