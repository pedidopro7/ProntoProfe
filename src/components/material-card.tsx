import Link from "next/link";
import { Badge } from "@/components/ui";
import { KIND_LABEL, MONTHS, type MaterialKind } from "@/lib/constants";
import { FileText } from "lucide-react";

export type MaterialRow = {
  id: string; kind: MaterialKind; title: string; description: string | null; reference_month: number | null;
  page_count: number | null; is_free_sample: boolean; is_demo: boolean; published_at: string | null;
  subject: { name: string; color: string } | null; grade: { name: string } | null;
};

export const MATERIAL_SELECT = "id,kind,title,description,reference_month,page_count,is_free_sample,is_demo,published_at,subject:subjects(name,color),grade:grades(name)";

export function MaterialCard({ m, isNew }: { m: MaterialRow; isNew?: boolean }) {
  return (
    <Link href={`/app/material/${m.id}`} className="group flex flex-col rounded-2xl border border-line bg-white p-4 transition hover:border-orange-100 hover:shadow-[var(--shadow-soft)]">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white" style={{ background: m.subject?.color ?? "#0B2D5B" }}>
          <FileText className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted">{m.subject?.name} · {m.grade?.name}</p>
          <h3 className="mt-0.5 line-clamp-2 font-bold leading-snug text-navy group-hover:text-orange-700">{m.title}</h3>
        </div>
      </div>
      {m.description && <p className="mt-3 line-clamp-2 text-sm text-muted">{m.description}</p>}
      <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
        <Badge tone="gray">{KIND_LABEL[m.kind]}</Badge>
        {m.reference_month && <Badge tone="gray">{MONTHS[m.reference_month - 1]}</Badge>}
        {m.page_count ? <Badge tone="gray">{m.page_count} pág.</Badge> : null}
        {isNew && <Badge tone="orange">Novo</Badge>}
        {m.is_free_sample && <Badge tone="green">Amostra grátis</Badge>}
        {m.is_demo && <Badge tone="navy">Demonstrativo</Badge>}
      </div>
    </Link>
  );
}
