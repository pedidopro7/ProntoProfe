import { cn } from "@/lib/cn";

const SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Folhinha de calendário: mês na faixa, dia embaixo. `date` em AAAA-MM-DD. */
export function DayTile({ date, tone = "orange", className }: { date: string; tone?: "orange" | "navy"; className?: string }) {
  return (
    <span className={cn("block w-13 shrink-0 overflow-hidden rounded-lg bg-white text-center shadow-sm ring-1", tone === "orange" ? "ring-orange-100" : "ring-navy-200", className)} aria-hidden>
      <span className={cn("block py-0.5 text-xs font-bold leading-tight", tone === "orange" ? "bg-orange text-navy-950" : "bg-navy text-white")}>{SHORT[Number(date.slice(5, 7)) - 1]}</span>
      <span className="block py-0.5 font-display text-xl font-black leading-tight text-navy">{Number(date.slice(8, 10))}</span>
    </span>
  );
}
