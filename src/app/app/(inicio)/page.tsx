import Link from "next/link";
import { requireTeacher, pickGrade } from "@/lib/session";
import { Alert, ButtonLink, Card, EmptyState } from "@/components/ui";
import { MaterialCard, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { SubjectIcon } from "@/components/subject-icon";
import { TimeBackIllustration } from "@/components/illustrations";
import { WelcomeTour } from "@/components/welcome-tour";
import { firstName, greeting, dateBR, todaySP } from "@/lib/format";
import { MONTHS } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { NotebookPen, FileText, ClipboardList, Gamepad2, ArrowRight } from "lucide-react";

export const metadata = { title: "Início" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ano?: string; bemvindo?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, profile } = ctx;
  const grade = pickGrade(ctx.grades, sp.ano);
  const gid = grade?.id ?? "";
  const month = Number(todaySP().slice(5, 7));

  const none = { data: [] as never[] };
  // sem ano escolar (ex.: equipe), não há o que consultar — evita filtro com id vazio
  const [news, subjects, counts] = !gid ? [none, none, none] : await Promise.all([
    supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").eq("grade_id", gid)
      .gte("published_at", new Date(Date.now() - 31 * 864e5).toISOString()).order("published_at", { ascending: false }).order("code", { ascending: true, nullsFirst: false }).limit(8),
    supabase.from("grade_subjects").select("subject:subjects(id,slug,name,color,icon)").eq("grade_id", gid),
    supabase.from("materials").select("subject_id,reference_month").eq("status", "published").eq("grade_id", gid),
  ]);

  const subjectList = ((subjects.data ?? []) as unknown as { subject: { id: string; slug: string; name: string; color: string; icon: string } }[])
    .map((s) => s.subject).sort((a, b) => a.name.localeCompare(b.name));
  const countBy = new Map<string, number>();
  (counts.data ?? []).forEach((r) => countBy.set(r.subject_id, (countBy.get(r.subject_id) ?? 0) + 1));
  const newRows = (news.data ?? []) as unknown as MaterialRow[];
  // o texto de boas-vindas só promete o que existe no acervo
  const total = (counts.data ?? []).length;
  const monthCount = (counts.data ?? []).filter((r) => r.reference_month === month || r.reference_month === null).length;
  const q = (extra = "") => `${grade ? `?ano=${grade.id}` : "?"}${extra}`;

  return (
    <div className="space-y-8">
      <WelcomeTour force={Boolean(sp.bemvindo)} seen={Boolean(profile.preferences?.tour_seen_at)} />
      {/* Boas-vindas */}
      <section className="relative overflow-hidden rounded-3xl bg-navy p-6 text-white sm:p-8">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-orange/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-navy-600/60 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-6">
          <div className="flex-1">
            <p className="text-sm font-semibold text-white/70">{greeting()}, {dateBR(new Date(), { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="mt-1 text-3xl font-black sm:text-4xl">Olá, {firstName(profile.full_name)}!</h1>
            <p className="mt-2 max-w-md text-white/75">
              {monthCount > 0 ? <>Há <b className="text-white">{monthCount === 1 ? "1 material" : `${monthCount} materiais`} para usar em {MONTHS[month - 1]}</b> no seu {grade?.name ?? "ano"}. Bom trabalho — e bom descanso depois.</>
                : total > 0 ? <>O acervo do seu {grade?.name ?? "ano"} tem <b className="text-white">{total === 1 ? "1 material" : `${total} materiais`}</b>. Os de {MONTHS[month - 1]} estão em preparação.</>
                : <>Os materiais do seu {grade?.name ?? "ano"} estão em preparação. Avisaremos aqui quando forem publicados.</>}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {monthCount > 0
                ? <ButtonLink href={`/app/atividades${q(`&mes=${month}`)}`}>Materiais para {MONTHS[month - 1]} <ArrowRight className="h-4 w-4" /></ButtonLink>
                : <ButtonLink href={`/app/atividades${q()}`}>Ver o acervo <ArrowRight className="h-4 w-4" /></ButtonLink>}
              {ctx.grades.length > 1 && (
                <div className="inline-flex rounded-xl bg-white/10 p-1" aria-label="Ano escolar">
                  {ctx.grades.map((g) => (
                    <Link key={g.id} href={`/app?ano=${g.id}`} className={cn("rounded-lg px-3.5 py-1.5 text-sm font-bold transition", g.id === grade?.id ? "bg-white text-navy" : "text-white/80 hover:text-white")}>{g.name}</Link>
                  ))}
                </div>
              )}
            </div>
          </div>
          <TimeBackIllustration className="hidden w-56 shrink-0 rounded-2xl bg-white/95 p-2 md:block" />
        </div>
      </section>

      {sp.bemvindo && <Alert tone="success">Tudo pronto! Seu acesso ao {ctx.grades.map((g) => g.name).join(" e ")} está configurado.</Alert>}
      {!ctx.hasAccess && !ctx.isStaff && (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <div><p className="font-extrabold text-navy">Assine para baixar todos os materiais do seu ano</p><p className="text-sm text-muted">Enquanto isso, explore o acervo e baixe as amostras gratuitas.</p></div>
          <ButtonLink href="/app/assinatura">Ver planos</ButtonLink>
        </Card>
      )}

      {/* Disciplinas */}
      <section>
        <div className="mb-3 flex items-end justify-between"><h2 className="text-xl font-extrabold text-navy">Disciplinas do {grade?.name}</h2><Link href={`/app/atividades${q()}`} className="text-sm font-semibold text-navy hover:text-orange">Todas as atividades</Link></div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {subjectList.map((s) => (
            <Link key={s.slug} href={`/app/atividades${q(`&disciplina=${s.slug}`)}`} className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white transition group-hover:scale-105" style={{ background: s.color }}><SubjectIcon name={s.icon} /></span>
              <span className="min-w-0"><span className="block truncate text-sm font-bold text-navy">{s.name}</span><span className="text-xs text-muted">{(countBy.get(s.id) ?? 0) === 1 ? "1 material" : `${countBy.get(s.id) ?? 0} materiais`}</span></span>
            </Link>
          ))}
        </div>
      </section>

      {/* Novidades */}
      <section>
        <div className="mb-3 flex items-end justify-between"><h2 className="text-xl font-extrabold text-navy">Novos este mês</h2><Link href={`/app/atividades${q()}`} className="text-sm font-semibold text-navy hover:text-orange">Ver todos</Link></div>
        {newRows.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{newRows.map((m) => <MaterialCard key={m.id} m={m} isNew />)}</div>
        ) : <EmptyState title="Os materiais deste mês estão a caminho" text="Avisaremos você assim que forem publicados." />}
      </section>

      {/* Ferramentas */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([
          ["/app/planejador/novo", "Planejar a semana", "Com sugestões do acervo", NotebookPen, "bg-navy text-white"],
          ["/app/relatorios/novo", "Escrever relatório", "A partir das suas anotações", FileText, "bg-white"],
          ["/app/avaliacoes", "Avaliações prontas", "Com gabarito", ClipboardList, "bg-white"],
          ["/app/jogos", "Jogos para a turma", "Prontos para imprimir", Gamepad2, "bg-white"],
        ] as const).map(([href, t, d, Icon, tone]) => (
          <Link key={href} href={href} className={cn("group flex items-center gap-3 rounded-2xl border border-line p-4 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]", tone)}>
            <span className={cn("grid h-11 w-11 place-items-center rounded-xl", tone.includes("navy") ? "bg-white/10 text-orange" : "bg-orange-soft text-orange-700")}><Icon className="h-5 w-5" /></span>
            <span className="flex-1"><span className={cn("block font-bold", tone.includes("navy") ? "text-white" : "text-navy")}>{t}</span><span className={cn("text-xs", tone.includes("navy") ? "text-white/70" : "text-muted")}>{d}</span></span>
            <ArrowRight className={cn("h-4 w-4 transition group-hover:translate-x-0.5", tone.includes("navy") ? "text-white/70" : "text-muted")} />
          </Link>
        ))}
      </section>

    </div>
  );
}
