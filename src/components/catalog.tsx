import { BookOpen, ClipboardList, Gamepad2 } from "lucide-react";
import Link from "next/link";
import { requireTeacher, pickGrade } from "@/lib/session";
import { EmptyState, PageHeader, Select, Input, Button } from "@/components/ui";
import { MaterialCard, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { MONTHS, ASSESSMENT_CATEGORIES, GAME_CATEGORIES, type MaterialKind } from "@/lib/constants";
import { cn } from "@/lib/cn";

const TITLES: Record<MaterialKind, [string, string]> = {
  activity: ["Atividades", "Atividades prontas para imprimir, organizadas por disciplina e mês."],
  assessment: ["Avaliações", "Avaliações prontas, com gabarito quando aplicável."],
  game: ["Jogos pedagógicos", "Atividades lúdicas prontas para a sala de aula."],
};
const PAGE_SIZE = 24;

export async function Catalog({ kind, basePath, sp }: {
  kind: MaterialKind; basePath: string;
  sp: { ano?: string; disciplina?: string; mes?: string; q?: string; categoria?: string; ordem?: string; pagina?: string };
}) {
  const ctx = await requireTeacher();
  const grade = pickGrade(ctx.grades, sp.ano);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const { data: subjects } = await ctx.supabase.from("grade_subjects").select("subject:subjects(id,slug,name,color)").eq("grade_id", grade?.id ?? "");
  const subjectList = ((subjects ?? []) as unknown as { subject: { id: string; slug: string; name: string; color: string } }[]).map((s) => s.subject)
    .sort((a, b) => a.name.localeCompare(b.name));

  let q = ctx.supabase.from("materials").select(MATERIAL_SELECT, { count: "exact" }).eq("kind", kind).eq("status", "published");
  if (grade) q = q.eq("grade_id", grade.id);
  const subj = subjectList.find((s) => s.slug === sp.disciplina);
  if (subj) q = q.eq("subject_id", subj.id);
  // sem mês de referência = serve para qualquer mês
  const mes = Number(sp.mes);
  if (Number.isInteger(mes) && mes >= 1 && mes <= 12) q = q.or(`reference_month.eq.${mes},reference_month.is.null`);
  if (sp.categoria) q = q.eq("category", sp.categoria);
  if (sp.q?.trim()) q = q.textSearch("search", sp.q.trim(), { type: "websearch", config: "portuguese" });
  // mesma data de publicação (pacote) → segue a sequência do código (01, 02, …)
  q = sp.ordem === "titulo" ? q.order("title") : q.order("published_at", { ascending: false }).order("code", { ascending: true, nullsFirst: false });
  const { data, count } = await q.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const rows = (data ?? []) as unknown as MaterialRow[];
  const monthAgo = Date.now() - 30 * 864e5;
  const cats = kind === "assessment" ? ASSESSMENT_CATEGORIES : kind === "game" ? GAME_CATEGORIES : [];

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, pagina: undefined, ...patch }).filter(([, v]) => v) as [string, string][]);
    const s = p.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <>
      <PageHeader icon={kind === "activity" ? <BookOpen /> : kind === "assessment" ? <ClipboardList /> : <Gamepad2 />} title={TITLES[kind][0]} subtitle={TITLES[kind][1]} />

      {ctx.grades.length > 1 && (
        <div className="mb-4 inline-flex rounded-xl bg-white p-1 ring-1 ring-line" role="tablist" aria-label="Ano escolar">
          {ctx.grades.map((g) => (
            <Link key={g.id} href={qs({ ano: g.id, disciplina: undefined })} role="tab" aria-selected={g.id === grade?.id}
              className={cn("rounded-lg px-4 py-2 text-sm font-bold", g.id === grade?.id ? "bg-navy text-white" : "text-navy")}>{g.name}</Link>
          ))}
        </div>
      )}

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href={qs({ disciplina: undefined })} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1", !subj ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-line")}>Todas</Link>
        {subjectList.map((s) => (
          <Link key={s.id} href={qs({ disciplina: s.slug })} className={cn("flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1", subj?.id === s.id ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-line")}>
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}
          </Link>
        ))}
      </div>

      <form className="mb-6 grid gap-2 sm:grid-cols-[1fr_160px_180px_150px_auto]" action={basePath}>
        {sp.ano && <input type="hidden" name="ano" value={sp.ano} />}
        {sp.disciplina && <input type="hidden" name="disciplina" value={sp.disciplina} />}
        <Input name="q" placeholder="Buscar por tema ou conteúdo" defaultValue={sp.q} aria-label="Buscar" />
        <Select name="mes" defaultValue={sp.mes ?? ""} aria-label="Mês">
          <option value="">Todos os meses</option>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </Select>
        {cats.length > 0 ? (
          <Select name="categoria" defaultValue={sp.categoria ?? ""} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {cats.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        ) : <span className="hidden sm:block" />}
        <Select name="ordem" defaultValue={sp.ordem ?? ""} aria-label="Ordenar">
          <option value="">Mais recentes</option><option value="titulo">Título (A–Z)</option>
        </Select>
        <Button variant="navy">Filtrar</Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState title="Nenhum material encontrado" text={sp.q || sp.mes || subj ? "Tente remover alguns filtros." : "Novos materiais são publicados todo mês. Volte em breve!"}
          action={(sp.q || sp.mes || subj) ? <Link href={basePath} className="font-semibold text-navy underline">Limpar filtros</Link> : undefined} />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">{count} {count === 1 ? "material" : "materiais"}{grade ? ` · ${grade.name}` : ""}</p>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {rows.map((m) => <MaterialCard key={m.id} m={m} isNew={!!m.published_at && new Date(m.published_at).getTime() > monthAgo} />)}
          </div>
          {(count ?? 0) > PAGE_SIZE && (
            <div className="mt-6 flex justify-center gap-2">
              {page > 1 && <Link className="rounded-xl bg-white px-4 py-2 font-semibold text-navy ring-1 ring-line" href={qs({ pagina: String(page - 1) })}>← Anterior</Link>}
              {page * PAGE_SIZE < (count ?? 0) && <Link className="rounded-xl bg-white px-4 py-2 font-semibold text-navy ring-1 ring-line" href={qs({ pagina: String(page + 1) })}>Próxima →</Link>}
            </div>
          )}
        </>
      )}
    </>
  );
}
