"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Pen } from "@/components/home/pen";
import { cn } from "@/lib/cn";

/** Turma: com um ano só é texto; com dois ou mais, a professora circula o número. Matéria e tipo já escolhidos continuam. */
export function GradeSwitch({ grades, current }: { grades: { id: string; name: string }[]; current?: string }) {
  const params = useSearchParams();
  const [tapped, setTapped] = useState<{ id: string; from?: string }>(); // circula na hora, sem esperar a internet
  if (grades.length < 2) return <p className="text-[15px] font-semibold text-muted">{grades[0] ? `Atividades do ${grades[0].name}` : "Ano a definir"}</p>;
  const on = tapped && tapped.from === current ? tapped.id : current; // a página nova (ou o "voltar") manda
  const href = (id: string) => {
    const p = new URLSearchParams({ ano: id });
    for (const k of ["materia", "tipo", "data"]) { const v = params.get(k); if (v) p.set(k, v); }
    return `/app?${p}`;
  };
  return (
    <nav className="flex items-center" aria-label="Turma">
      {grades.map((g) => (
        <Link key={g.id} href={href(g.id)} onClick={() => setTapped({ id: g.id, from: current })} aria-label={g.name} aria-current={g.id === on ? "true" : undefined}
          className={cn("grid h-11 min-w-12 place-items-center font-display text-xl font-extrabold transition-colors", g.id === on ? "text-navy" : "text-muted hover:text-navy")}>
          <span className="relative px-0.5 leading-none">{g.name.replace(/ ano$/, "")}{g.id === on && <Pen />}</span>
        </Link>
      ))}
      <span className="pl-1.5 text-[15px] font-semibold text-muted" aria-hidden>ano</span>
    </nav>
  );
}
