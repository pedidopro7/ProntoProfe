import { requireTeacher } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { PlanForm } from "@/components/plan-form";
import { plannerOptions, recommend } from "../data";

export const metadata = { title: "Novo planejamento" };

export default async function Page({ searchParams }: { searchParams: Promise<{ data?: string; tema?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const subjects = await plannerOptions(ctx.supabase, ctx.grades.map((g) => g.id));
  const suggestions = await recommend(ctx.supabase, { grade_id: ctx.grades[0]?.id, theme: sp.tema });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Novo planejamento" subtitle="Preencha só o essencial — todos os outros campos são opcionais." />
      <Card className="p-5 sm:p-7">
        <PlanForm grades={ctx.grades} subjects={subjects} suggestions={suggestions}
          initial={{ start_date: sp.data ?? new Date().toISOString().slice(0, 10), theme: sp.tema ?? "" }} />
      </Card>
    </div>
  );
}
