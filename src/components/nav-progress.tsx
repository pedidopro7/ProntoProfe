"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Barra fina no topo ao tocar em qualquer link interno: resposta imediata, sem trocar a tela.
 * Substitui os loading.tsx da área logada: no Next 15.5, com loading.tsx, um toque que muda só os
 * ?parâmetros (disciplina, mês, aba) às vezes busca os dados e nunca atualiza a tela.
 */
export function NavProgress() {
  const here = `${usePathname()}?${useSearchParams()}`;
  const [from, setFrom] = useState<string>();
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a");
      if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin || a.pathname.startsWith("/api/")) return;
      if (a.pathname === location.pathname && a.search === location.search) return;
      setFrom(here);
      clearTimeout(t);
      t = setTimeout(() => setFrom(undefined), 15000);
    };
    document.addEventListener("click", onClick);
    return () => { document.removeEventListener("click", onClick); clearTimeout(t); };
  }, [here]);
  if (from !== here) return null;
  return <div role="progressbar" aria-label="Carregando" className="nav-progress fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-orange" />;
}
