import Image from "next/image";
import { cn } from "@/lib/cn";

/** Miniatura em formato de folha A4 — usa a capa (1ª página em baixa resolução) ou um "papel" gerado. */
export function PaperPreview({ cover, title, color = "#0B2D5B", className, priority, size = "sm", sizes }: {
  cover?: string | null; title: string; color?: string; className?: string; priority?: boolean; size?: "sm" | "lg"; sizes?: string;
}) {
  return (
    <div className={cn("relative aspect-[210/297] overflow-hidden rounded-lg bg-white ring-1 ring-black/5 shadow-[0_1px_2px_rgb(11_45_91/.06),0_8px_20px_-6px_rgb(11_45_91/.18)]", className)}>
      {cover ? (
        <Image src={cover} alt={title ? `Pré-visualização: ${title}` : ""} fill sizes={sizes ?? (size === "lg" ? "(max-width: 768px) 80vw, 420px" : "180px")} className="object-cover object-top" priority={priority} />
      ) : (
        <div className="absolute inset-0 p-[9%]" aria-hidden>
          <div className="h-[5%] w-1/2 rounded-full" style={{ background: color }} />
          <div className="mt-[8%] h-[4%] w-3/4 rounded-full bg-navy-100" />
          {Array.from({ length: 9 }).map((_, i) => <div key={i} className="mt-[6%] h-[2.6%] rounded-full bg-navy-50" style={{ width: `${60 + ((i * 17) % 35)}%` }} />)}
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/[.03] to-transparent" />
    </div>
  );
}
