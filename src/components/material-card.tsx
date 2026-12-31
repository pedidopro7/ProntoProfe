import Link from "next/link";
import { Download, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui";
import { PaperPreview } from "@/components/paper-preview";
import { SubjectIcon } from "@/components/subject-icon";
import { FavoriteButton } from "@/components/favorite-button";
import { DownloadLink } from "@/components/download-link";
import { KIND_LABEL, MONTHS, type MaterialKind } from "@/lib/constants";
import { activityKey } from "@/lib/quota";
import type { getContext } from "@/lib/session";
import { cn } from "@/lib/cn";

export type MaterialRow = {
  id: string; kind: MaterialKind; title: string; theme: string | null; description: string | null; reference_month: number | null; cover_url: string | null;
  page_count: number | null; estimated_minutes: number | null; code: string | null; is_free_sample: boolean; is_demo: boolean; published_at: string | null;
  subject: { name: string; color: string; icon?: string } | null; grade: { name: string } | null;
};
type Ctx = NonNullable<Awaited<ReturnType<typeof getContext>>>;

export const MATERIAL_SELECT = "id,kind,title,theme,description,reference_month,cover_url,page_count,estimated_minutes,code,is_free_sample,is_demo,published_at,subject:subjects(name,color,icon),grade:grades(name)";

/** Só decide qual botão mostrar; quem autoriza o download é o banco (register_download). */
const canDownload = (ctx: Ctx, m: MaterialRow) => m.is_free_sample || ctx.hasAccess || ctx.isStaff;

/** Grade de materiais com baixar e favoritar direto no cartão (sem precisar abrir a página). */
export async function MaterialGrid({ rows, ctx, className, itemClass, slot }: { rows: MaterialRow[]; ctx: Ctx; className?: string; itemClass?: (i: number) => string; slot?: (m: MaterialRow) => React.ReactNode }) {
  const ids = rows.map((r) => r.id);
  const [{ data }, { data: dl }] = rows.length ? await Promise.all([
    ctx.supabase.from("favorites").select("material_id").eq("user_id", ctx.user.id).in("material_id", ids),
    ctx.supabase.from("downloads").select("material:materials!inner(id,code)").eq("user_id", ctx.user.id).in("material.code", rows.flatMap((r) => (r.code ? [activityKey(r), `${activityKey(r)}-MAI`] : []))).limit(500),
  ]) : [{ data: [] }, { data: [] }];
  const favs = new Set((data ?? []).map((f) => f.material_id));
  const owned = new Set(((dl ?? []) as unknown as { material: { id: string; code: string } }[]).map((d) => activityKey(d.material)));
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4", className)}>
      {rows.map((m, i) => <li key={m.id} className={cn("min-w-0", itemClass?.(i))}><MaterialCard m={m} fav={favs.has(m.id)} owned={owned.has(activityKey(m))} download={canDownload(ctx, m)} slot={slot?.(m)} /></li>)}
    </ul>
  );
}

function MaterialCard({ m, fav, owned, download, slot }: { m: MaterialRow; fav: boolean; owned: boolean; download: boolean; slot?: React.ReactNode }) {
  const color = m.subject?.color ?? "#0B2D5B";
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition duration-200 hover:border-orange-100 hover:shadow-[0_18px_40px_-18px_rgb(11_45_91/.35)]">
      <div className="relative aspect-[5/6] overflow-hidden px-3 pt-3 sm:px-5 sm:pt-5" style={{ background: `linear-gradient(180deg, ${color}1f, ${color}0a)` }}>
        <PaperPreview cover={m.cover_url} title="" color={color} className="w-full rounded-b-none" sizes="(max-width: 768px) 45vw, 260px" />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
          {m.kind !== "activity" && <Badge className="shadow-sm">{KIND_LABEL[m.kind]}</Badge>}
          {owned ? <Badge tone="green" className="shadow-sm">Já baixada</Badge> : m.is_free_sample && <Badge tone="green" className="shadow-sm">Grátis</Badge>}
          {m.is_demo && <Badge tone="gray" className="shadow-sm">Demonstrativo</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col border-t border-line p-3 sm:p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold" style={{ color }}><SubjectIcon name={m.subject?.icon} className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{m.subject?.name}</span></p>
        <h3 className="mt-1 line-clamp-3 font-display text-base font-extrabold leading-snug text-navy sm:text-[17px]">
          {/* o título cobre o cartão: tocar em qualquer lugar abre o material */}
          <Link href={`/app/material/${m.id}`} className="after:absolute after:inset-0 after:content-[''] group-hover:text-orange-700">{m.title}</Link>
        </h3>
        {m.theme && <p className="mt-1 text-sm font-semibold leading-snug text-muted">{m.theme}</p>}
        {m.description && <p className="mt-1 hidden text-sm text-muted sm:line-clamp-2">{m.description}</p>}
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{[m.grade?.name, m.reference_month && MONTHS[m.reference_month - 1], m.page_count && `${m.page_count} ${m.page_count === 1 ? "página" : "páginas"}`, m.estimated_minutes && `${m.estimated_minutes} min`].filter(Boolean).join(" · ")}{m.code && <span className="block">Código {m.code}</span>}</p>
        <div className="relative z-10 mt-auto flex gap-2 pt-3">
          {download ? (
            <DownloadLink href={`/api/download/${m.id}`} label={`Baixar: ${m.title}`} icon={<Download className="h-4 w-4 shrink-0" aria-hidden />} busyText="Aguarde…"
              className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-soft text-sm font-bold text-navy hover:bg-orange-100">Baixar</DownloadLink>
          ) : (
            <Link href={`/app/material/${m.id}`} aria-label={`Ver: ${m.title}`} className="flex h-11 flex-1 items-center justify-center rounded-xl border border-line text-sm font-bold text-navy">Ver</Link>
          )}
          <FavoriteButton materialId={m.id} initial={fav} title={m.title} iconOnly />
        </div>
        {slot && <div className="relative z-10 mt-2">{slot}</div>}
      </div>
    </article>
  );
}

/** Linha compacta: miniatura, título e baixar. Usada no planejamento da semana e no calendário. */
export function MaterialLine({ m, download, note }: { m: Pick<MaterialRow, "id" | "title" | "cover_url" | "subject">; download?: boolean; note?: string }) {
  const color = m.subject?.color ?? "#0B2D5B";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5">
      <Link href={`/app/material/${m.id}`} className="group flex min-h-11 min-w-0 flex-1 items-center gap-3">
        <PaperPreview cover={m.cover_url} title="" color={color} className="w-12 shrink-0" sizes="96px" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold" style={{ color }}>{note ? `${note} · ` : ""}{m.subject?.name}</span>
          <span className="line-clamp-2 text-[15px] font-bold leading-snug text-navy group-hover:text-orange-700">{m.title}</span>
        </span>
        {!download && <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />}
      </Link>
      {download && <DownloadLink href={`/api/download/${m.id}`} label={`Baixar: ${m.title}`} icon={<Download className="h-5 w-5" aria-hidden />} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-soft text-navy hover:bg-orange-100" />}
    </div>
  );
}
