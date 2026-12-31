import Link from "next/link";
import { requireTeacher, pickGrade } from "@/lib/session";
import { Alert, ButtonLink, Card, EmptyState } from "@/components/ui";
import { MaterialGrid, MaterialLine, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { SubjectIcon } from "@/components/subject-icon";
import { QuickSearch } from "@/components/live-search";
import { WelcomeTour } from "@/components/welcome-tour";
import { firstName, greeting, dateBR, todaySP } from "@/lib/format";
import { MONTHS } from "@/lib/constants";
import { gradeSubjects } from "@/lib/public-data";
import { cn } from "@/lib/cn";
import { NotebookPen, FileText, CalendarDays, ArrowRight, BookOpen } from "lucide-react";

export const metadata = { title: "Início" };

/** Alterna as disciplinas: a vitrine não mostra oito folhas da mesma matéria. */
function mix(rows: MaterialRow[], n: number) {
  const turn = new Map<string, number>();
  return rows.map((m) => { const k = m.subject?.name ?? ""; const t = turn.get(k) ?? 0; turn.set(k, t + 1); return { m, t }; })
    .sort((a, b) => a.t - b.t).slice(0, n).map((x) => x.m);
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ano?: string; bemvindo?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, profile } = ctx;
  const grade = pickGrade(ctx.grades, sp.ano);
  const gid = grade?.id ?? "";
  const today = todaySP(), month = Number(today.slice(5, 7));

  const none = { data: [] as never[] };
  // sem ano escolar (ex.: equipe), não há o que consultar — evita filtro com id vazio
  const [{ data: dl }, [recent, subjectList, counts, week]] = await Promise.all([
    supabase.from("downloads").select(`material:materials(${MATERIAL_SELECT})`).eq("user_id", ctx.user.id).order("created_at", { ascending: false }).limit(20),
    !gid ? [none, [], none, none] as const : Promise.all([
    supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").eq("grade_id", gid).or("code.is.null,code.not.like.*-MAI")
      .order("published_at", { ascending: false }).order("code", { ascending: true, nullsFirst: false }).limit(120),
    gradeSubjects(gid),
    supabase.from("materials").select("subject_id,reference_month,code").eq("status", "published").eq("grade_id", gid).eq("kind", "activity"),
    supabase.from("lesson_plans").select("id,title,start_date,end_date").eq("user_id", ctx.user.id).gte("end_date", today).order("start_date").limit(1),
    ]),
  ]);

  // último que baixou, para imprimir de novo sem procurar
  const again = [...new Map(((dl ?? []) as unknown as { material: MaterialRow | null }[]).flatMap((d) => (d.material && (d.material.is_free_sample || ctx.grades.some((g) => g.name === d.material!.grade?.name)) ? [[d.material.id, d.material] as const] : []))).values()].slice(0, 3);
  // só avisa quem não renova sozinho (Pix, liberada pela equipe ou cancelada)
  const sub = ctx.subscription, end = sub?.current_period_end as string | undefined;
  const daysLeft = end ? Math.ceil((new Date(end).getTime() - Date.now()) / 864e5) : null;
  const ending = ctx.hasAccess && daysLeft !== null && daysLeft >= 0 && daysLeft <= 10 && (sub?.billing_method === "pix" || sub?.provider === "manual" || sub?.status === "canceled");

  const stock = (counts.data ?? []).filter((r) => !r.code?.endsWith("-MAI"));
  const countBy = new Map<string, number>();
  stock.forEach((r) => countBy.set(r.subject_id, (countBy.get(r.subject_id) ?? 0) + 1));
  const subjects = subjectList.filter((s) => countBy.get(s.id));
  const picks = mix((recent.data ?? []) as unknown as MaterialRow[], 8);
  const monthCount = stock.filter((r) => r.reference_month === month).length;
  const plan = week.data?.[0];
  const q = (extra = "") => `/app/atividades?${ctx.grades.length > 1 && grade ? `ano=${grade.id}&` : ""}${extra}`.replace(/[?&]$/, "");

  return (
    <div className="space-y-7 sm:space-y-9">
      <WelcomeTour force={Boolean(sp.bemvindo)} seen={Boolean(profile.preferences?.tour_seen_at)} />

      <section className="rounded-3xl bg-navy p-5 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black sm:text-4xl">{greeting()}, {firstName(profile.full_name)}!</h1>
            <p className="mt-1 text-[15px] text-white/80">O que você vai ensinar?</p>
          </div>
          {ctx.grades.length > 1 && (
            <div className="inline-flex flex-wrap rounded-xl bg-white/10 p-1" role="group" aria-label="Ano escolar">
              {ctx.grades.map((g) => (
                <Link key={g.id} href={`/app?ano=${g.id}`} aria-current={g.id === grade?.id ? "true" : undefined} className={cn("inline-flex h-11 items-center rounded-lg px-4 text-sm font-bold transition", g.id === grade?.id ? "bg-white text-navy" : "text-white hover:bg-white/10")}>{g.name}</Link>
              ))}
            </div>
          )}
        </div>
        <QuickSearch />
        {monthCount > 0 && <Link href={q(`mes=${month}`)} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white underline underline-offset-4">Atividades para {MONTHS[month - 1].toLowerCase()} <ArrowRight className="h-4 w-4" /></Link>}
      </section>

      {sp.bemvindo && <Alert tone="success">Tudo pronto! Seu acesso ao {ctx.grades.map((g) => g.name).join(" e ")} está configurado.</Alert>}
      {!ctx.hasAccess && !ctx.isStaff && (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <div><p className="font-extrabold text-navy">Assine para baixar todos os materiais do seu ano</p><p className="text-sm text-muted">Enquanto isso, explore o acervo e baixe as amostras gratuitas.</p></div>
          <ButtonLink href="/app/assinatura" className="w-full sm:w-auto">Ver planos</ButtonLink>
        </Card>
      )}

      {ending && (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <p className="font-bold text-navy">Seu acesso vai até {dateBR(end)}.</p>
          <ButtonLink href="/app/assinatura" className="w-full sm:w-auto">Ver assinatura</ButtonLink>
        </Card>
      )}
      {!grade && (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <div><p className="font-extrabold text-navy">Falta dizer em que ano você dá aula</p><p className="text-sm text-muted">Com isso, mostramos só o que serve para a sua turma.</p></div>
          <ButtonLink href="/app/perfil" className="w-full sm:w-auto">Definir meu ano</ButtonLink>
        </Card>
      )}

      <section aria-label="Atalhos de trabalho" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          [q(), "Ver atividades", grade ? `Tudo do ${grade.name}` : "Todo o acervo", BookOpen],
          plan ? [`/app/planejador/${plan.id}`, "Minha semana", `${dateBR(plan.start_date, { day: "2-digit", month: "2-digit" })} a ${dateBR(plan.end_date, { day: "2-digit", month: "2-digit" })}`, NotebookPen] : ["/app/planejador/novo", "Montar a semana", "Já com as atividades", NotebookPen],
          ["/app/relatorios/novo", "Fazer relatório", "Com frases prontas", FileText],
          ["/app/calendario", "Calendário", "Datas e compromissos", CalendarDays],
        ] as [string, string, string, typeof BookOpen][]).map(([href, t, d, Icon]) => (
          <Link key={href} href={href} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 transition hover:border-orange-100 hover:shadow-[var(--shadow-soft)] sm:flex-row sm:items-center">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-soft text-orange-700"><Icon className="h-5 w-5" aria-hidden /></span>
            <span><span className="block font-bold leading-tight text-navy">{t}</span><span className="mt-0.5 block text-sm text-muted">{d}</span></span>
          </Link>
        ))}
      </section>

      {again.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold text-navy">Baixados por último</h2><Link href="/app/biblioteca?aba=historico" className="inline-flex h-11 items-center text-sm font-semibold text-navy underline-offset-4 hover:underline">Ver todos</Link></div>
          <ul className="grid gap-2 md:grid-cols-3">{again.map((m) => <li key={m.id} className="min-w-0"><MaterialLine m={m} download={m.is_free_sample || ctx.hasAccess || ctx.isStaff} /></li>)}</ul>
        </section>
      )}

      {subjects.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-extrabold text-navy">Escolha a disciplina</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {subjects.map((s) => (
              <Link key={s.slug} href={q(`disciplina=${s.slug}`)} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-white p-3 transition hover:border-orange-100 hover:shadow-[var(--shadow-soft)]">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: s.color }}><SubjectIcon name={s.icon} /></span>
                <span className="min-w-0"><span className="block text-sm font-bold leading-tight text-navy">{s.name}</span><span className="text-xs text-muted">{countBy.get(s.id) === 1 ? "1 atividade" : `${countBy.get(s.id)} atividades`}</span></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {grade && <section>
        <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold text-navy">Para usar com a turma</h2>{picks.length > 0 && <Link href={q()} className="inline-flex h-11 items-center text-sm font-semibold text-navy underline-offset-4 hover:underline">Ver todas</Link>}</div>
        {picks.length ? <MaterialGrid rows={picks} ctx={ctx} itemClass={(i) => (i > 5 ? "hidden xl:block" : "")} />
          : <EmptyState title={`Os materiais do ${grade?.name ?? "seu ano"} estão em preparação`} text="Avisaremos nas notificações assim que forem publicados." />}
      </section>}
    </div>
  );
}
