import Link from "next/link";
import { todaySP } from "@/lib/format";
import { requireTeacher } from "@/lib/session";
import { buttonClass, Card, PageHeader } from "@/components/ui";
import { PlanForm } from "@/components/plan-form";
import { WeekBuilder } from "@/components/week-builder";
import { PLAN_TEMPLATES } from "@/lib/plan-templates";
import { PLAN_TYPES } from "@/lib/constants";
import { linkedOptions, plannerOptions, recommend } from "../data";
import { cn } from "@/lib/cn";
import { gates } from "@/lib/access";
import { FreeLimitNotice, LockedFeature } from "@/components/access-notice";
import { NotebookPen, PencilLine } from "lucide-react";

export const metadata = { title: "Novo planejamento" };

/** No fim de semana, o professor está preparando a semana que vem. */
function defaultWeekday(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`), wd = d.getUTCDay();
  if (wd === 0 || wd === 6) d.setUTCDate(d.getUTCDate() + (wd === 6 ? 2 : 1));
  return d.toISOString().slice(0, 10);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ data?: string; tema?: string; modelo?: string; material?: string; zero?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const [subjects, recommended, picked, access] = await Promise.all([
    plannerOptions(ctx.supabase, ctx.grades.map((g) => g.id)),
    recommend(ctx.supabase, { grade_id: ctx.grades[0]?.id, theme: sp.tema }),
    linkedOptions(ctx.supabase, sp.material ? [sp.material] : []),
    gates(ctx.supabase, ["planner.create", "planner.week_builder"]),
  ]);
  const material = picked[0];
  const suggestions = [...picked, ...recommended.filter((r) => r.id !== material?.id)];
  const tpl = PLAN_TEMPLATES.find((t) => t.id === sp.modelo);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.data ?? "") ? sp.data! : defaultWeekday(todaySP());
  const q = (extra: Record<string, string>) => `/app/planejador/novo?${new URLSearchParams({ ...(sp.data ? { data: sp.data } : {}), ...(sp.tema ? { tema: sp.tema } : {}), ...extra })}#formulario`;
  const canBuild = access["planner.week_builder"].allowed;
  // o formulário só aparece para quem escolheu escrever (ou já chegou com tema, modelo ou atividade)
  const writing = Boolean(tpl || material || sp.tema || sp.zero || !canBuild);

  const initial = {
    start_date: date, theme: sp.tema ?? "",
    ...(material ? { title: material.title, plan_type: "daily", content: material.title, linked_material_ids: [material.id] } : {}),
    ...(tpl ? { title: tpl.name, plan_type: tpl.plan_type, content: tpl.content, methodology: tpl.methodology, resources: tpl.resources, assessment: tpl.assessment, lesson_count: tpl.lesson_count ?? null, lesson_minutes: tpl.lesson_minutes ?? null } : {}),
  };
  const form = (
    <Card id="formulario" className="scroll-mt-20 p-4 sm:p-7">
      <h2 className="mb-4 text-lg font-extrabold text-navy">{tpl ? `Modelo: ${tpl.name}` : material ? "Aula com esta atividade" : "Escrever o planejamento"}</h2>
      <PlanForm key={`${tpl?.id ?? "zero"}-${material?.id ?? ""}`} grades={ctx.grades} subjects={subjects} suggestions={suggestions} initial={initial} />
    </Card>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader icon={<NotebookPen />} title={material ? "Planejar aula" : "Novo planejamento"} subtitle={material ? undefined : "Escolha a semana e receba tudo distribuído. Depois é só ajustar."} />
      <FreeLimitNotice g={access["planner.create"]} noun="planejamentos" />
      {material ? form : (
        <>
          <Card className="border-orange-100 p-4 sm:p-6">
            <h2 className="text-lg font-extrabold text-navy">Montar a semana em 1 clique</h2>
            <p className="mb-4 mt-0.5 text-[15px] text-muted">Colocamos uma atividade do acervo em cada dia, de segunda a sexta.</p>
            {canBuild
              ? <WeekBuilder grades={ctx.grades} subjects={subjects} defaultDate={date} defaultTheme={sp.tema} />
              : <LockedFeature title="Recurso para assinantes" text="Com a assinatura, a semana inteira fica pronta em 1 clique. Na conta gratuita, use um modelo ou crie do zero." />}
          </Card>

          <section>
            <h2 className="mb-2 font-extrabold text-navy">Prefere escrever?</h2>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
              <Link href={q({ zero: "1" })} aria-current={writing && !tpl ? "true" : undefined} className={buttonClass(writing && !tpl ? "navy" : "secondary", "md", "shrink-0 px-4")}><PencilLine className="h-4 w-4" />Do zero</Link>
              {PLAN_TEMPLATES.map((t) => (
                <Link key={t.id} href={q({ modelo: t.id })} title={t.description} aria-current={tpl?.id === t.id ? "true" : undefined} className={cn(buttonClass(tpl?.id === t.id ? "navy" : "secondary", "md", "shrink-0 px-4"))}>{t.name}<span className={cn("text-xs font-normal", tpl?.id === t.id ? "text-white/80" : "text-muted")}>{PLAN_TYPES[t.plan_type]}</span></Link>
              ))}
            </div>
            {tpl && <p className="mt-2 text-sm text-muted">{tpl.description}</p>}
          </section>
          {writing && form}
        </>
      )}
    </div>
  );
}
