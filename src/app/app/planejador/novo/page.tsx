import Link from "next/link";
import { todaySP } from "@/lib/format";
import { requireTeacher } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { PlanForm } from "@/components/plan-form";
import { WeekBuilder } from "@/components/week-builder";
import { PLAN_TEMPLATES } from "@/lib/plan-templates";
import { PLAN_TYPES } from "@/lib/constants";
import { plannerOptions, recommend } from "../data";
import { cn } from "@/lib/cn";
import { gates } from "@/lib/access";
import { FreeLimitNotice, LockedFeature } from "@/components/access-notice";
import { NotebookPen, Sparkles, LayoutTemplate } from "lucide-react";

export const metadata = { title: "Novo planejamento" };

export default async function Page({ searchParams }: { searchParams: Promise<{ data?: string; tema?: string; modelo?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const [subjects, suggestions, access] = await Promise.all([
    plannerOptions(ctx.supabase, ctx.grades.map((g) => g.id)),
    recommend(ctx.supabase, { grade_id: ctx.grades[0]?.id, theme: sp.tema }),
    gates(ctx.supabase, ["planner.create", "planner.week_builder"]),
  ]);
  const tpl = PLAN_TEMPLATES.find((t) => t.id === sp.modelo);
  const date = sp.data ?? todaySP();
  const q = (extra: Record<string, string>) => `/app/planejador/novo?${new URLSearchParams({ ...(sp.data ? { data: sp.data } : {}), ...(sp.tema ? { tema: sp.tema } : {}), ...extra })}`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader icon={<NotebookPen />} title="Novo planejamento" subtitle="Comece pronto: monte a semana em 1 clique, use um modelo ou crie do zero." />
      <FreeLimitNotice g={access["planner.create"]} noun="planejamentos" />

      <Card className="overflow-hidden border-orange-100">
        <div className="flex items-center gap-3 bg-orange-soft/70 px-5 py-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange text-white"><Sparkles className="h-5 w-5" /></span>
          <div><p className="font-extrabold text-navy">Montar a semana em 1 clique</p><p className="text-sm text-muted">Distribuímos materiais do acervo do seu ano pelos dias da semana. Depois é só ajustar.</p></div>
        </div>
        <div className="p-5">{access["planner.week_builder"].allowed
          ? <WeekBuilder grades={ctx.grades} subjects={subjects} defaultDate={date} defaultTheme={sp.tema} />
          : <LockedFeature title="Recurso para assinantes" text="Com a assinatura, a semana inteira fica pronta em 1 clique. Na conta gratuita, use um modelo ou crie do zero." />}</div>
      </Card>

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-extrabold text-navy"><LayoutTemplate className="h-4 w-4 text-orange" />Começar de um modelo</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PLAN_TEMPLATES.map((t) => (
            <Link key={t.id} href={q({ modelo: t.id }) + "#formulario"} className={cn("rounded-2xl border bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]", tpl?.id === t.id ? "border-orange ring-2 ring-orange/30" : "border-line")}>
              <p className="text-xs font-bold uppercase tracking-wider text-orange-700">{PLAN_TYPES[t.plan_type]}</p>
              <p className="mt-1 font-bold text-navy">{t.name}</p>
              <p className="mt-1 text-sm text-muted">{t.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <Card id="formulario" className="scroll-mt-6 p-5 sm:p-7">
        <p className="mb-4 font-extrabold text-navy">{tpl ? `Modelo: ${tpl.name}` : "Criar do zero"}</p>
        <PlanForm key={tpl?.id ?? "zero"} grades={ctx.grades} subjects={subjects} suggestions={suggestions}
          initial={{ start_date: date, theme: sp.tema ?? "", ...(tpl ? { title: tpl.name, plan_type: tpl.plan_type, content: tpl.content, methodology: tpl.methodology, resources: tpl.resources, assessment: tpl.assessment, lesson_count: tpl.lesson_count ?? null, lesson_minutes: tpl.lesson_minutes ?? null } : {}) }} />
      </Card>
    </div>
  );
}
