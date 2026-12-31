import Link from "next/link";
import { cn } from "@/lib/cn";

/** Só para a conta da equipe: confere cada ano como o professor daquele ano vê. Professor nunca recebe esta faixa. */
export function StaffYears({ items, current }: { items: { id: string; name: string; href: string }[]; current?: string }) {
  return (
    <div className="flex flex-col gap-x-5 gap-y-1 rounded-xl border border-dashed border-navy-200 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-muted"><b className="text-navy">Visão da equipe.</b> O professor vê só o ano dele, sem esta faixa.</p>
      <nav className="-ml-3 flex" aria-label="Ver como professor do">
        {items.map((g) => (
          <Link key={g.id} href={g.href} aria-label={g.name} aria-current={g.id === current ? "true" : undefined}
            className={cn("grid h-11 min-w-11 place-items-center rounded-lg font-bold", g.id === current ? "text-navy underline decoration-orange decoration-[3px] underline-offset-[6px]" : "text-muted hover:text-navy")}>{g.name.replace(/ ano$/, "")}</Link>
        ))}
      </nav>
    </div>
  );
}
