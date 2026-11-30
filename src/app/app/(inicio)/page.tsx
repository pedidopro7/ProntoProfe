import Link from "next/link";
import { requireTeacher, pickGrade } from "@/lib/session";
import { Alert, ButtonLink, Card, EmptyState } from "@/components/ui";
import { MaterialCard, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { SubjectIcon } from "@/components/subject-icon";
import { TimeBackIllustration } from "@/components/illustrations";
import { WelcomeTour } from "@/components/welcome-tour";
import { firstName, greeting, dateBR } from "@/lib/format";
import { PLAN_TYPES, MONTHS } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { NotebookPen, FileText, CalendarDays, ClipboardList, Gamepad2, ArrowRight, Bell } from "lucide-react";

export const metadata = { title: "Início" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ano?: string; bemvindo?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, user, profile } = ctx;
  const grade = pickGrade(ctx.grades, sp.ano);
  const gid = grade?.id ?? "";
  const today = new Date().toISOString().slice(0, 10);
  const month = new Date().getMonth() + 1;

  const [news, subjects, counts, events, plans, favs, history, notes] = await Promise.all([
    supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").eq("grade_id", gid)
      .gte("published_at", new Date(Date.now() - 31 * 864e5).toISOString()).order("published_at", { ascending: false }).limit(8),
    supabase.from("grade_subjects").select("subject:subjects(id,slug,name,color,icon)").eq("grade_id", gid),
    supabase.from("materials").select("subject_id").eq("status", "published").eq("grade_id", gid),
    supabase.from("calendar_events").select("id,title,starts_on,event_type").gte("starts_on", today).order("starts_on").limit(4),
    supabase.from("lesson_plans").select("id,title,plan_type,start_date").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(3),
    supabase.from("favorites").select("material:materials(" + MATERIAL_SELECT + ")").eq("user_id", user.id).order("created_at", { ascending: false }).limit(4),
    supabase.from("downloads").select("created_at, material:materials(id,title)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    supabase.from("notifications").select("id,title,link,created_at").order("created_at", { ascending: false }).limit(3),
  ]);

  const subjectList = ((subjects.data ?? []) as unknown as { subject: { id: string; slug: string; name: string; color: string; icon: string } }[])
    .map((s) => s.subject).sort((a, b) => a.name.localeCompare(b.name));
  const countBy = new Map<string, number>();
  (counts.data ?? []).forEach((r) => countBy.set(r.subject_id, (countBy.get(r.subject_id) ?? 0) + 1));
  const favRows = ((favs.data ?? []) as unknown as { material: MaterialRow | null }[]).map((f) => f.material).filter(Boolean) as MaterialRow[];
  const newRows = (news.data ?? []) as unknown as MaterialRow[];
  const q = (extra = "") => `${grade ? `?ano=${grade.id}` : "?"}${extra}`;

  return (
    <div className="space-y-8">
      <WelcomeTour force={Boolean(sp.bemvindo)} />
      {/* Boas-vindas */}
      <section className="relative overflow-hidden rounded-3xl bg-navy p-6 text-white sm:p-8">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-orange/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-navy-600/60 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-6">
          <div className="flex-1">
            <p className="text-sm font-semibold text-white/70">{greeting()}, {dateBR(new Date(), { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="mt-1 text-3xl font-black sm:text-4xl">Olá, {firstName(profile.full_name)}!</h1>
            <p className="mt-2 max-w-md text-white/75">Os materiais de <b className="text-white">{MONTHS[month - 1]}</b> para o seu {grade?.name ?? "ano"} estão prontos. Bom trabalho — e bom descanso depois.</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <ButtonLink href={`/app/atividades${q(`&mes=${month}`)}`}>Materiais de {MONTHS[month - 1]} <ArrowRight className="h-4 w-4" /></ButtonLink>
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

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-extrabold text-navy"><CalendarDays className="h-4 w-4 text-orange" />Próximas datas</h2><Link href="/app/calendario" className="text-sm font-semibold text-navy">Calendário</Link></div>
          <ul className="mt-3 space-y-2">
            {(events.data ?? []).map((e) => (
              <li key={e.id}><Link href={`/app/calendario?mes=${e.starts_on.slice(0, 7)}&evento=${e.id}`} className="flex items-center gap-3 rounded-xl p-1.5 text-sm hover:bg-canvas">
                <span className="w-12 shrink-0 rounded-lg bg-orange-soft py-1 text-center leading-tight"><span className="block text-base font-black text-navy">{e.starts_on.slice(8, 10)}</span><span className="text-[10px] font-bold uppercase text-orange-700">{MONTHS[Number(e.starts_on.slice(5, 7)) - 1].slice(0, 3)}</span></span>
                <span className="font-semibold text-ink">{e.title}</span></Link></li>
            ))}
            {!(events.data ?? []).length && <li className="text-sm text-muted">Sem datas próximas cadastradas.</li>}
          </ul>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-extrabold text-navy"><NotebookPen className="h-4 w-4 text-orange" />Planejamentos</h2><Link href="/app/planejador" className="text-sm font-semibold text-navy">Ver todos</Link></div>
          <ul className="mt-3 space-y-1">
            {(plans.data ?? []).map((p) => (
              <li key={p.id}><Link href={`/app/planejador/${p.id}`} className="block rounded-xl p-2 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{p.title}</span><span className="block text-xs text-muted">{PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES]} · {dateBR(p.start_date)}</span></Link></li>
            ))}
            {!(plans.data ?? []).length && <li className="text-sm text-muted">Nenhum planejamento ainda. <Link href="/app/planejador/novo" className="font-semibold text-navy underline">Criar o primeiro</Link></li>}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-extrabold text-navy"><Bell className="h-4 w-4 text-orange" />Avisos</h2>
          <ul className="mt-3 space-y-2">
            {(notes.data ?? []).map((n) => <li key={n.id} className="text-sm"><Link href={n.link ?? "/app/notificacoes"} className="font-semibold text-navy hover:text-orange">{n.title}</Link><span className="block text-xs text-muted">{dateBR(n.created_at)}</span></li>)}
            {!(notes.data ?? []).length && <li className="text-sm text-muted">Nenhum aviso no momento.</li>}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl font-extrabold text-navy">Seus favoritos</h2>
          {favRows.length ? <div className="grid gap-2">{favRows.map((m) => <MaterialCard key={m.id} m={m} layout="row" />)}</div> : <EmptyState title="Nenhum favorito ainda" text="Toque em “Favoritar” em um material para encontrá-lo aqui." />}
        </section>
        <section>
          <h2 className="mb-3 text-xl font-extrabold text-navy">Baixados recentemente</h2>
          <Card className="divide-y divide-line">
            {((history.data ?? []) as unknown as { created_at: string; material: { id: string; title: string } | null }[]).map((h, i) => (
              <Link key={i} href={h.material ? `/app/material/${h.material.id}` : "#"} className="flex justify-between gap-3 p-4 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{h.material?.title ?? "Material indisponível"}</span><span className="shrink-0 text-muted">{dateBR(h.created_at)}</span></Link>
            ))}
            {!(history.data ?? []).length && <p className="p-4 text-sm text-muted">Seus downloads aparecerão aqui.</p>}
          </Card>
        </section>
      </div>
    </div>
  );
}
