import type { Quota } from "@/lib/quota";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Quantas atividades diferentes já foram escolhidas no mês. Cada folhinha é uma atividade. */
export function QuotaMeter({ quota, className }: { quota: Quota | null; className?: string }) {
  if (!quota || quota.limit === null) return null;
  const { limit, used, left, month } = quota;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 text-sm", className)}>
      {limit > 0 && limit <= 20 && (
        <span className="flex gap-1" aria-hidden>
          {Array.from({ length: limit }, (_, i) => <span key={i} className={cn("h-5 w-3.5 rounded-[2px] rounded-tr-[6px] border-[1.5px]", i < used ? "border-orange bg-orange" : "border-navy-200 bg-white")} />)}
        </span>
      )}
      <p className="text-ink">
        {left === 0 ? <><b className="text-navy">Você já escolheu as {limit} atividades de {month}.</b> Em {dateBR(quota.resets_on, { day: "2-digit", month: "2-digit" })} entram mais {limit}.</>
          : <><b className="text-navy">{used} de {limit}</b> atividades de {month}.</>}
        <span className="text-muted"> Baixar a mesma de novo não conta.</span>
      </p>
    </div>
  );
}
