import Link from "next/link";
import { requireTeacher, pickGrade } from "@/lib/session";
import { Alert, ButtonLink, Card, EmptyState } from "@/components/ui";
import { MaterialCard, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { firstName, greeting, dateBR } from "@/lib/format";
import { PLAN_TYPES } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { BookOpen, ClipboardList, Gamepad2, NotebookPen, FileText, CalendarDays } from "lucide-react";

export const metadata = { title: "Início" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ano?: string; bemvindo?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, user, profile } = ctx;
  const grade = pickGrade(ctx.grades, sp.ano);
  const today = new Date().toISOString().slice(0, 10);
  const month = new Date().getMonth() + 1;

  const [news, recommended, subjects, events, plans, favs, history, notes] = await Promise.all([
    supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").eq("grade_id", grade?.id ?? "")
      .gte("published_at", new Date(Date.now() - 31 * 864e5).toISOString()).order("published_at", { ascending: false }).limit(6),
    supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").eq("grade_id", grade?.id ?? "").eq("reference_month", month).limit(3),
    supabase.from("grade_subjects").select("subject:subjects(slug,name,color)").eq("grade_id", grade?.id ?? ""),
    supabase.from("calendar_events").select("id,title,starts_on,event_type").gte("starts_on", today).order("starts_on").limit(4),
    supabase.from("lesson_plans").select("id,title,plan_type,start_date").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(3),
    supabase.from("favorites").select("material:materials(" + MATERIAL_SELECT + ")").eq("user_id", user.id).order("created_at", { ascending: false }).limit(3),
    supabase.from("downloads").select("created_at, material:materials(id,title)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    supabase.from("notifications").select("id,title,link,created_at").order("created_at", { ascending: false }).limit(3),
  ]);

  const subjectList = ((subjects.data ?? []) as unknown as { subject: { slug: string; name: string; color: string } }[]).map((s) => s.subject).sort((a, b) => a.name.localeCompare(b.name));
  const favRows = ((favs.data ?? []) as unknown as { material: MaterialRow | null }[]).map((f) => f.material).filter(Boolean) as MaterialRow[];
  const shortcuts = [
    ["/app/atividades", "Atividades", BookOpen], ["/app/avaliacoes", "Avaliações", ClipboardList], ["/app/jogos", "Jogos", Gamepad2],
    ["/app/planejador/novo", "Novo planejamento", NotebookPen], ["/app/relatorios/novo", "Novo relatório", FileText], ["/app/calendario", "Calendário", CalendarDays],
  ] as const;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-muted">{greeting()},</p>
          <h1 className="text-3xl font-black text-navy">{firstName(profile.full_name)}</h1>
        </div>
        {ctx.grades.length > 1 && (
          <div className="inline-flex self-start rounded-xl bg-white p-1 ring-1 ring-line sm:self-auto" aria-label="Ano escolar">
            {ctx.grades.map((g) => (
              <Link key={g.id} href={`/app?ano=${g.id}`} className={cn("rounded-lg px-4 py-2 text-sm font-bold", g.id === grade?.id ? "bg-navy text-white" : "text-navy")}>{g.name}</Link>
            ))}
          </div>
        )}
      </div>

      {sp.bemvindo && <Alert tone="success">Tudo pronto! Seu acesso ao {ctx.grades.map((g) => g.name).join(" e ")} está configurado.</Alert>}
      {!ctx.hasAccess && !ctx.isStaff && (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <div><p className="font-extrabold text-navy">Assine para baixar todos os materiais do seu ano</p><p className="text-sm text-muted">Enquanto isso, você pode explorar o acervo e baixar as amostras gratuitas.</p></div>
          <ButtonLink href="/app/assinatura">Ver planos</ButtonLink>
        </Card>
      )}

      <section aria-label="Atalhos" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {shortcuts.map(([href, label, Icon]) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white px-2 py-4 text-center text-xs font-bold text-navy hover:border-orange-100 sm:text-sm">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-soft text-orange-700"><Icon className="h-5 w-5" /></span>{label}
          </Link>
        ))}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold text-navy">Disciplinas · {grade?.name}</h2>
        <div className="flex flex-wrap gap-2">
          {subjectList.map((s) => (
            <Link key={s.slug} href={`/app/atividades?disciplina=${s.slug}${grade ? `&ano=${grade.id}` : ""}`} className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-navy ring-1 ring-line hover:ring-orange-100">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between"><h2 className="text-lg font-extrabold text-navy">Novos materiais do mês</h2><Link href="/app/atividades" className="text-sm font-semibold text-navy hover:text-orange">Ver todos</Link></div>
        {(news.data ?? []).length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{(news.data as unknown as MaterialRow[]).map((m) => <MaterialCard key={m.id} m={m} isNew />)}</div>
        ) : <EmptyState title="Os materiais deste mês estão a caminho" text="Avisaremos você assim que forem publicados." />}
      </section>

      {(recommended.data ?? []).length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-extrabold text-navy">Recomendados para este momento do ano</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{(recommended.data as unknown as MaterialRow[]).map((m) => <MaterialCard key={m.id} m={m} />)}</div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between"><h2 className="font-extrabold text-navy">Próximas datas</h2><Link href="/app/calendario" className="text-sm font-semibold text-navy">Calendário</Link></div>
          <ul className="mt-3 space-y-2.5">
            {(events.data ?? []).map((e) => (
              <li key={e.id} className="flex items-center gap-3 text-sm">
                <span className="w-12 shrink-0 rounded-lg bg-navy-50 py-1 text-center text-xs font-bold text-navy">{dateBR(e.starts_on, { day: "2-digit", month: "short" })}</span>
                <span className="text-ink">{e.title}</span>
              </li>
            ))}
            {!(events.data ?? []).length && <li className="text-sm text-muted">Sem datas próximas cadastradas.</li>}
          </ul>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between"><h2 className="font-extrabold text-navy">Planejamentos recentes</h2><Link href="/app/planejador" className="text-sm font-semibold text-navy">Ver todos</Link></div>
          <ul className="mt-3 space-y-2">
            {(plans.data ?? []).map((p) => (
              <li key={p.id}><Link href={`/app/planejador/${p.id}`} className="block rounded-lg p-2 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{p.title}</span><span className="block text-xs text-muted">{PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES]} · {dateBR(p.start_date)}</span></Link></li>
            ))}
            {!(plans.data ?? []).length && <li className="text-sm text-muted">Nenhum planejamento ainda. <Link href="/app/planejador/novo" className="font-semibold text-navy underline">Criar o primeiro</Link></li>}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="font-extrabold text-navy">Avisos</h2>
          <ul className="mt-3 space-y-2">
            {(notes.data ?? []).map((n) => <li key={n.id} className="text-sm"><Link href={n.link ?? "/app/notificacoes"} className="font-semibold text-navy hover:text-orange">{n.title}</Link><span className="block text-xs text-muted">{dateBR(n.created_at)}</span></li>)}
            {!(notes.data ?? []).length && <li className="text-sm text-muted">Nenhum aviso no momento.</li>}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-extrabold text-navy">Favoritos</h2>
          {favRows.length ? <div className="grid gap-3">{favRows.map((m) => <MaterialCard key={m.id} m={m} />)}</div> : <EmptyState title="Nenhum favorito ainda" text="Toque em “Favoritar” em um material para encontrá-lo rapidamente aqui." />}
        </section>
        <section>
          <h2 className="mb-3 text-lg font-extrabold text-navy">Baixados recentemente</h2>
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
