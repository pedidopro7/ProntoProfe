import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { pageList } from "@/lib/pages";

const box = "grid h-11 min-w-11 place-items-center rounded-xl px-1 text-sm font-bold";

/** Páginas numeradas: dá para pular direto, sem tocar em "Próxima" várias vezes. */
export function Pager({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  if (pages < 2) return null;
  const arrow = (n: number, label: string, Icon: typeof ChevronLeft) => n >= 1 && n <= pages
    ? <Link href={href(n)} aria-label={label} className={cn(box, "border border-line bg-white text-navy")}><Icon className="h-5 w-5" aria-hidden /></Link>
    : <span className="h-11 w-11" aria-hidden />;
  return (
    <nav className="mt-6 flex items-center justify-center gap-1 sm:gap-2" aria-label="Páginas">
      {arrow(page - 1, "Página anterior", ChevronLeft)}
      {pageList(page, pages).map((n, i) => n === null
        ? <span key={`gap${i}`} className="w-4 text-center text-muted" aria-hidden>…</span>
        : <Link key={n} href={href(n)} aria-label={`Página ${n}`} aria-current={n === page ? "page" : undefined} className={cn(box, n === page ? "bg-navy text-white" : "border border-line bg-white text-navy")}>{n}</Link>)}
      {arrow(page + 1, "Próxima página", ChevronRight)}
    </nav>
  );
}
