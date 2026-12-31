import Link from "next/link";
import { requireTeacher, pickGrade } from "@/lib/session";
import { Alert, ButtonLink, Card } from "@/components/ui";
import { MaterialLine, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { Finder, type HolidayOption, type Sheet } from "@/components/home/finder";
import { QuickSearch } from "@/components/live-search";
import { QuotaMeter } from "@/components/quota-meter";
import { WelcomeTour } from "@/components/welcome-tour";
import { dateBR, todaySP } from "@/lib/format";
import { ACTIVITY_TYPES } from "@/lib/constants";
import { gradeSubjects } from "@/lib/public-data";
import { activityKey, downloadedKeys, getQuota } from "@/lib/quota";
import { cn } from "@/lib/cn";

export const metadata = { title: "Início" };

// as mais usadas primeiro; o resto em ordem alfabética
const ORDER = ["lingua-portuguesa", "matematica", "ciencias", "historia", "geografia", "arte"];
const rank = (slug: string) => (ORDER.indexOf(slug) + 1 || 99);

type Row = { id: string; title: string; theme: string | null; category: string | null; holiday: string | null; cover_url: string | null; code: string | null; page_count: number | null; is_free_sample: boolean; subject_id: string };

export default async function Home({ searchParams }: { searchParams: Promise<{ ano?: string; bemvindo?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, profile } = ctx;
  const grade = pickGrade(ctx.grades, sp.ano);

  const [{ data: dl }, owned, quota, { data: dates }, subjectList, { data: found }] = await Promise.all([
    supabase.from("downloads").select(`material:materials(${MATERIAL_SELECT})`).eq("user_id", ctx.user.id).order("created_at", { ascending: false }).limit(20),
    downloadedKeys(supabase, ctx.user.id),
    getQuota(supabase),
    supabase.rpc("upcoming_holidays"),
    grade ? gradeSubjects(grade.id) : [],
    // o ano inteiro de uma vez (até 270 folhas): a escolha responde sem esperar a internet
    grade ? supabase.from("materials").select("id,title,theme,category,holiday,cover_url,code,page_count,is_free_sample,subject_id").eq("status", "published").eq("grade_id", grade.id)
      .or("code.is.null,code.not.like.*-MAI").order("code", { ascending: true, nullsFirst: false }).limit(1000) : { data: [] },
  ]);

  // último que baixou, para imprimir de novo sem procurar
  const again = [...new Map(((dl ?? []) as unknown as { material: MaterialRow | null }[]).flatMap((d) => (d.material && (d.material.is_free_sample || ctx.grades.some((g) => g.name === d.material!.grade?.name)) ? [[d.material.id, d.material] as const] : []))).values()].slice(0, 3);
  // só avisa quem não renova sozinho (Pix, liberada pela equipe ou cancelada)
  const sub = ctx.subscription, end = sub?.current_period_end as string | undefined;
  const daysLeft = end ? Math.ceil((new Date(end).getTime() - Date.now()) / 864e5) : null;
  const ending = ctx.hasAccess && daysLeft !== null && daysLeft >= 0 && daysLeft <= 10 && (sub?.billing_method === "pix" || sub?.provider === "manual" || sub?.status === "canceled");

  const slugOf = new Map(subjectList.map((s) => [s.id, s.slug]));
  const sheets: Sheet[] = ((found ?? []) as Row[]).flatMap((m) => {
    const subject = slugOf.get(m.subject_id);
    return subject ? [{ id: m.id, title: m.title, theme: m.theme, type: m.category, holiday: m.holiday, cover: m.cover_url, pages: m.page_count, free: m.is_free_sample, subject, owned: owned.has(activityKey(m)) }] : [];
  });
  const has = (k: "subject" | "type" | "holiday", v: string) => sheets.some((m) => m[k] === v);
  const subjects = subjectList.filter((s) => has("subject", s.slug)).sort((a, b) => rank(a.slug) - rank(b.slug)).map(({ slug, name, color, icon }) => ({ slug, name, color, icon }));
  const types = ACTIVITY_TYPES.filter(([k]) => has("type", k)).map(([slug, name]) => ({ slug, name }));
  const holidays: HolidayOption[] = ((dates ?? []) as { slug: string; name: string; on_date: string; days_left: number }[]).filter((h) => has("holiday", h.slug)).map((h) => ({ slug: h.slug, name: h.name, date: h.on_date, days: h.days_left }));

  /** Cabeçalho de folha de atividade, já preenchido com os dados de quem entrou. */
  const header = (
    <dl className="flex flex-wrap items-end gap-x-3 gap-y-2 border-b-2 border-orange pb-3 text-sm text-muted sm:gap-x-6">
      <div className="flex min-w-0 flex-[1_1_14rem] items-end gap-2"><dt className="pb-0.5">Nome:</dt><dd className="min-w-0 flex-1 truncate border-b border-navy-200 px-1 font-hand text-2xl leading-tight text-navy-600">{profile.full_name ?? ""}</dd></div>
      <div className="flex items-end gap-2"><dt className="pb-0.5">Turma:</dt>
        <dd className="flex flex-wrap gap-1 border-b border-navy-200 px-1 font-hand text-2xl leading-tight text-navy-600">
          {ctx.grades.length > 1
            ? ctx.grades.map((g) => <Link key={g.id} href={`/app?ano=${g.id}`} aria-current={g.id === grade?.id ? "true" : undefined} className={cn("-my-2 inline-flex min-h-11 items-center rounded-lg px-2", g.id === grade?.id ? "bg-orange-100 text-navy" : "text-muted hover:text-navy")}>{g.name}</Link>)
            : <span className="px-1">{grade?.name ?? "a definir"}</span>}
        </dd></div>
      <div className="flex items-end gap-2"><dt className="pb-0.5">Data:</dt><dd className="border-b border-navy-200 px-1 font-hand text-2xl leading-tight text-navy-600">{dateBR(todaySP())}</dd></div>
    </dl>
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      <WelcomeTour force={Boolean(sp.bemvindo)} seen={Boolean(profile.preferences?.tour_seen_at)} />
      {sp.bemvindo && <Alert tone="success">Tudo pronto! Seu acesso ao {ctx.grades.map((g) => g.name).join(" e ")} está configurado.</Alert>}
      {ending && (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <p className="font-bold text-navy">Seu acesso vai até {dateBR(end)}.</p>
          <ButtonLink href="/app/assinatura" className="w-full sm:w-auto">Ver assinatura</ButtonLink>
        </Card>
      )}

      {!grade ? (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <div><p className="font-extrabold text-navy">Falta dizer em que ano você dá aula</p><p className="text-sm text-muted">Com isso, mostramos só o que serve para a sua turma.</p></div>
          <ButtonLink href="/app/perfil" className="w-full sm:w-auto">Definir meu ano</ButtonLink>
        </Card>
      ) : sheets.length === 0 ? (
        <section className="rounded-[6px] bg-white px-4 pb-5 pt-4 shadow-sm ring-1 ring-black/5 sm:px-8 sm:pt-6">
          {header}
          <h1 className="mt-6 text-2xl font-black text-navy">As atividades do {grade.name} estão em preparação</h1>
          <p className="mt-1 text-muted">Avisaremos nas notificações assim que forem publicadas.</p>
        </section>
      ) : (
        <Finder key={grade.id} sheets={sheets} subjects={subjects} types={types} holidays={holidays} canDownload={ctx.hasAccess || ctx.isStaff} limitReached={quota?.left === 0}
            header={header} search={<QuickSearch />} footer={ctx.hasAccess ? <QuotaMeter quota={quota} className="mt-6 border-t border-line pt-4" /> : undefined} />
      )}

      {!ctx.hasAccess && !ctx.isStaff && (
        <Card className="flex flex-col items-start justify-between gap-4 border-orange-100 bg-orange-soft p-5 sm:flex-row sm:items-center">
          <div><p className="font-extrabold text-navy">Assine para baixar as atividades do seu ano</p><p className="text-sm text-muted">Enquanto isso, veja a prévia de todas e baixe as amostras gratuitas.</p></div>
          <ButtonLink href="/app/assinatura" className="w-full sm:w-auto">Ver planos</ButtonLink>
        </Card>
      )}

      {again.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold text-navy">Imprimir de novo</h2><Link href="/app/biblioteca?aba=historico" className="inline-flex h-11 items-center text-sm font-semibold text-navy underline underline-offset-4">Ver tudo que baixei</Link></div>
          <ul className="grid gap-2 md:grid-cols-3">{again.map((m) => <li key={m.id} className="min-w-0"><MaterialLine m={m} download={m.is_free_sample || ctx.hasAccess || ctx.isStaff} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
