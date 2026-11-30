import Link from "next/link";
import { Badge } from "@/components/ui";
import { PaperPreview } from "@/components/paper-preview";
import { SubjectIcon } from "@/components/subject-icon";
import { KIND_LABEL, MONTHS, type MaterialKind } from "@/lib/constants";

export type MaterialRow = {
  id: string; kind: MaterialKind; title: string; description: string | null; reference_month: number | null; cover_url: string | null;
  page_count: number | null; is_free_sample: boolean; is_demo: boolean; published_at: string | null;
  subject: { name: string; color: string; icon?: string } | null; grade: { name: string } | null;
};

export const MATERIAL_SELECT = "id,kind,title,description,reference_month,cover_url,page_count,is_free_sample,is_demo,published_at,subject:subjects(name,color,icon),grade:grades(name)";

export function MaterialCard({ m, isNew, layout = "grid" }: { m: MaterialRow; isNew?: boolean; layout?: "grid" | "row" }) {
  const color = m.subject?.color ?? "#0B2D5B";
  if (layout === "row") {
    return (
      <Link href={`/app/material/${m.id}`} className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-3 transition hover:-translate-y-0.5 hover:border-orange-100 hover:shadow-[var(--shadow-soft)]">
        <PaperPreview cover={m.cover_url} title={m.title} color={color} className="w-14 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold" style={{ color }}>{m.subject?.name}</p>
          <p className="truncate font-bold text-navy group-hover:text-orange-700">{m.title}</p>
          <p className="text-xs text-muted">{KIND_LABEL[m.kind]}{m.page_count ? ` · ${m.page_count} pág.` : ""}</p>
        </div>
      </Link>
    );
  }
  return (
    <Link href={`/app/material/${m.id}`} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition duration-200 hover:-translate-y-1 hover:border-orange-100 hover:shadow-[0_18px_40px_-18px_rgb(11_45_91/.35)] active:scale-[.99]">
      <div className="relative px-8 pt-6" style={{ background: `linear-gradient(180deg, ${color}14, ${color}05)` }}>
        <PaperPreview cover={m.cover_url} title={m.title} color={color} className="mx-auto w-[62%] translate-y-2 transition duration-300 group-hover:-rotate-1 group-hover:translate-y-0" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {isNew && <Badge tone="orange" className="shadow-sm">Novo</Badge>}
          {m.is_free_sample && <Badge tone="green" className="shadow-sm">Grátis</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col border-t border-line p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold" style={{ color }}><SubjectIcon name={m.subject?.icon} className="h-3.5 w-3.5" />{m.subject?.name} · <span className="font-semibold text-muted">{m.grade?.name}</span></p>
        <h3 className="mt-1 line-clamp-2 font-display text-[17px] font-extrabold leading-snug text-navy group-hover:text-orange-700">{m.title}</h3>
        {m.description && <p className="mt-1.5 hidden line-clamp-2 text-sm text-muted sm:[display:-webkit-box]">{m.description}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-xs text-muted">
          <span className="font-semibold text-navy">{KIND_LABEL[m.kind]}</span>
          {m.reference_month && <span>· {MONTHS[m.reference_month - 1]}</span>}
          {m.page_count ? <span>· {m.page_count} pág.</span> : null}
          {m.is_demo && <Badge tone="gray" className="ml-auto">Demonstrativo</Badge>}
        </div>
      </div>
    </Link>
  );
}
