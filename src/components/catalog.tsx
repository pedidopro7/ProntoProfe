import { ClipboardList, BookOpen, Gamepad2 } from "lucide-react";
import Link from "next/link";
import { StaffYears } from "@/components/staff-years";
import { requireTeacher, pickGrade } from "@/lib/session";
import { buttonClass, EmptyState, PageHeader } from "@/components/ui";
import { MaterialGrid, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { Pager } from "@/components/pager";
import { CatalogFilters } from "@/components/catalog-filters";
import { MONTHS, ACTIVITY_TYPES, ASSESSMENT_CATEGORIES, GAME_CATEGORIES, type MaterialKind } from "@/lib/constants";
import { gradeSubjects } from "@/lib/public-data";
import { materialFilters, yearInQuery } from "@/lib/search";
import { cn } from "@/lib/cn";

const TABS: [MaterialKind, string, string, typeof BookOpen][] = [
  ["activity", "Atividades", "/app/atividades", BookOpen],
  ["assessment", "Avaliações", "/app/avaliacoes", ClipboardList],
  ["game", "Jogos", "/app/jogos", Gamepad2],
];
const PAGE_SIZE = 24;
const chip = (on: boolean) => cn("inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 transition", on ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-line hover:ring-navy-200");

export async function Catalog({ kind, basePath, sp }: {
  kind: MaterialKind; basePath: string;
  sp: { ano?: string; disciplina?: string; mes?: string; q?: string; categoria?: string; tema?: string; ordem?: string; pagina?: string; letra?: string };
}) {
  const ctx = await requireTeacher();
  // "3º ano" digitado na busca troca de ano, quando é um dos anos da conta
  const typed = yearInQuery(sp.q ?? "");
  const grade = ctx.grades.find((g) => g.position === typed) ?? pickGrade(ctx.grades, sp.ano);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const subjects = grade ? await gradeSubjects(grade.id) : [];
  const subj = subjects.find((s) => s.slug === sp.disciplina);
  const caps = sp.letra === "maiuscula";

  let q = ctx.supabase.from("materials").select(MATERIAL_SELECT, { count: "exact" }).eq("kind", kind).eq("status", "published");
  if (grade) q = q.eq("grade_id", grade.id);
  if (subj) q = q.eq("subject_id", subj.id);
  // sem mês de referência = serve para qualquer mês
  const mes = Number(sp.mes);
  if (Number.isInteger(mes) && mes >= 1 && mes <= 12) q = q.or(`reference_month.eq.${mes},reference_month.is.null`);
  if (sp.categoria) q = q.eq("category", sp.categoria);
  if (subj && sp.tema) q = q.eq("theme", sp.tema);
  // a mesma folha existe em letra comum e em maiúscula: mostra uma de cada vez, para a lista não vir repetida
  q = caps ? q.like("code", "%-MAI") : q.or("code.is.null,code.not.like.*-MAI");
  for (const f of materialFilters(sp.q ?? "", subjects)) q = q.or(f);
  // mesma data de publicação (pacote) → segue a sequência do código (01, 02, …)
  q = sp.ordem === "titulo" ? q.order("title") : q.order("published_at", { ascending: false }).order("code", { ascending: true, nullsFirst: false });

  // o que existe no ano: só oferecemos filtros que levam a algum material
  let m = ctx.supabase.from("materials").select("kind,subject_id,reference_month,category,theme,code").eq("status", "published");
  if (grade) m = m.eq("grade_id", grade.id);
  const [{ data, count }, { data: meta }] = await Promise.all([q.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1), m]);
  const rows = (data ?? []) as unknown as MaterialRow[];
  const all = meta ?? [], here = all.filter((r) => r.kind === kind);
  const tabs = TABS.filter(([k]) => k === kind || all.some((r) => r.kind === k));
  const chips = subjects.filter((s) => s.id === subj?.id || here.some((r) => r.subject_id === s.id));
  const months = MONTHS.map((l, i) => [String(i + 1), l] as const).filter(([v]) => v === sp.mes || here.some((r) => r.reference_month === Number(v)));
  const cats = (kind === "assessment" ? ASSESSMENT_CATEGORIES : kind === "game" ? GAME_CATEGORIES : ACTIVITY_TYPES).filter(([v]) => v === sp.categoria || here.some((r) => r.category === v));
  const themes = subj ? [...new Set(here.flatMap((r) => (r.subject_id === subj.id && r.theme ? [r.theme as string] : [])))].sort((a, b) => a.localeCompare(b, "pt-BR")) : [];
  const capsCount = here.filter((r) => r.code?.endsWith("-MAI")).length;
  const hasCaps = caps || capsCount > 0;
  const [, title, , Icon] = TABS.find(([k]) => k === kind)!;
  const pages = Math.ceil((count ?? 0) / PAGE_SIZE);
  const filtered = Boolean(sp.q || sp.mes || subj || sp.categoria || caps);

  const url = (base: string, patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, pagina: undefined, ...patch }).filter(([, v]) => v) as [string, string][]);
    return p.size ? `${base}?${p}` : base;
  };
  const qs = (patch: Record<string, string | undefined>) => url(basePath, patch);

  return (
    <>
      <PageHeader icon={<Icon />} title={title} subtitle={`Prontas para imprimir${grade ? ` no ${grade.name}` : ""}.`.replace("Prontas", kind === "game" ? "Prontos" : "Prontas")}
        actions={!ctx.allYears && ctx.grades.length > 1 ? (
          <div className="inline-flex flex-wrap rounded-xl bg-white p-1 ring-1 ring-line" role="group" aria-label="Ano escolar">
            {ctx.grades.map((g) => (
              <Link key={g.id} href={qs({ ano: g.id, disciplina: undefined, tema: undefined, ...(typed ? { q: undefined } : {}) })} aria-current={g.id === grade?.id ? "true" : undefined}
                className={cn("inline-flex h-11 items-center rounded-lg px-4 text-sm font-bold", g.id === grade?.id ? "bg-navy text-white" : "text-navy")}>{g.name}</Link>
            ))}
          </div>
        ) : undefined} />
      {ctx.allYears && <div className="mb-5"><StaffYears current={grade?.id} items={ctx.grades.map((g) => ({ id: g.id, name: g.name, href: qs({ ano: g.id, disciplina: undefined, tema: undefined, ...(typed ? { q: undefined } : {}) }) }))} /></div>}

      {tabs.length > 1 && (
        <nav className="mb-4 flex gap-5 border-b border-line" aria-label="Tipo de material">
          {tabs.map(([k, l, href]) => <Link key={k} href={url(href, { categoria: undefined, tema: undefined, letra: undefined, mes: undefined })} aria-current={k === kind ? "page" : undefined}
            className={cn("-mb-px flex h-11 items-center border-b-[3px] text-[15px] font-bold", k === kind ? "border-orange text-navy" : "border-transparent text-muted hover:text-navy")}>{l}</Link>)}
        </nav>
      )}

      <CatalogFilters basePath={basePath} params={sp} selects={[
        ...(months.length ? [{ name: "mes", label: "Mês", all: "Qualquer mês", options: months }] : []),
        ...(cats.length > 1 ? [{ name: "categoria", label: "Tipo", all: "Todos os tipos", options: cats }] : []),
        ...(themes.length > 1 ? [{ name: "tema", label: "Tema", all: "Todos os temas", options: themes.map((t) => [t, t] as [string, string]) }] : []),
        ...(rows.length > 1 || sp.ordem ? [{ name: "ordem", label: "Ordem", all: "Mais novas", options: [["titulo", "De A a Z"]] as [string, string][] }] : []),
        ...(hasCaps ? [{ name: "letra", label: "Tipo de letra", all: "Letra comum", options: [["maiuscula", "LETRA MAIÚSCULA"]] as [string, string][] }] : []),
      ]} />

      {chips.length > 1 && (
        <nav className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Disciplina">
          <Link href={qs({ disciplina: undefined, tema: undefined })} aria-current={!subj ? "true" : undefined} className={chip(!subj)}>Todas</Link>
          {chips.map((s) => (
            <Link key={s.id} href={qs({ disciplina: subj?.id === s.id ? undefined : s.slug, tema: undefined })} aria-current={subj?.id === s.id ? "true" : undefined} className={chip(subj?.id === s.id)}>
              <span className="h-2 w-2 rounded-full ring-1 ring-white/40" style={{ background: s.color }} aria-hidden />{s.name}
            </Link>
          ))}
        </nav>
      )}

      {rows.length === 0 ? (
        <EmptyState title={sp.q ? `Nada encontrado para “${sp.q}”` : "Nenhum material por aqui ainda"}
          text={filtered ? "Tente uma palavra só, ou veja a lista completa." : "Avisaremos nas notificações quando houver novidade para o seu ano."}
          action={filtered ? <Link href={grade && ctx.grades.length > 1 ? `${basePath}?ano=${grade.id}` : basePath} className={buttonClass("secondary")}>Limpar filtros</Link> : kind !== "activity" ? <Link href="/app/atividades" className={buttonClass("secondary")}>Ver atividades</Link> : undefined} />
      ) : (
        <>
          <div className="mb-3 flex min-h-6 items-center justify-between gap-3 text-sm text-muted">
            <p role="status">{count} {count === 1 ? "material" : "materiais"}{!filtered && capsCount > 0 && ` · ${capsCount} também em letra maiúscula`}</p>
            {filtered && <Link href={grade && ctx.grades.length > 1 ? `${basePath}?ano=${grade.id}` : basePath} className="-my-3 inline-flex h-11 items-center font-semibold text-navy underline underline-offset-4">Limpar filtros</Link>}
          </div>
          <MaterialGrid rows={rows} ctx={ctx} />
          <Pager page={page} pages={pages} href={(n) => qs({ pagina: String(n) })} />
        </>
      )}
    </>
  );
}
