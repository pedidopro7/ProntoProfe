import { notFound } from "next/navigation";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Alert, ButtonLink, Card, PageHeader } from "@/components/ui";
import { ConfirmDelete, SubmitButton } from "@/components/ui/client";
import { MaterialLine } from "@/components/material-card";
import { PlanForm } from "@/components/plan-form";
import { linkedOptions, plannerOptions, recommend } from "../data";
import { deletePlan, duplicatePlan } from "../actions";
import { Printer, Copy } from "lucide-react";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; erro?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ctx = await requireTeacher();
  const { data: plan } = await ctx.supabase.from("lesson_plans").select("*").eq("id", id).maybeSingle();
  if (!plan) notFound();
  const [subjects, recommended, linked] = await Promise.all([
    plannerOptions(ctx.supabase, ctx.grades.map((g) => g.id)), recommend(ctx.supabase, plan), linkedOptions(ctx.supabase, plan.linked_material_ids ?? []),
  ]);
  const suggestions = [...linked, ...recommended.filter((r) => !linked.some((l) => l.id === r.id))];
  const day = (title: string) => (plan.content as string | null)?.split("\n").find((l) => l.includes(title))?.match(/^(Segunda|Terça|Quarta|Quinta|Sexta)/)?.[1];
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/app/planejador" className="-mt-2 mb-1 inline-flex h-11 items-center text-sm font-semibold text-muted hover:text-navy">← Planejamentos</Link>
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro.slice(0, 200)}</Alert></div>}
      {sp.salvo && <div className="mb-4"><Alert tone="success">Planejamento salvo.</Alert></div>}
      <PageHeader title={plan.title} actions={<ButtonLink href={`/app/planejador/${id}/imprimir`}><Printer className="h-4 w-4" />Imprimir / PDF</ButtonLink>} />

      {linked.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 text-lg font-extrabold text-navy">Atividades para baixar</h2>
          <ul className="space-y-2">
            {linked.map((m) => <li key={m.id}><MaterialLine m={m} note={day(m.title)} download={m.is_free_sample || ctx.hasAccess || ctx.isStaff} /></li>)}
          </ul>
        </section>
      )}

      <Card className="p-4 sm:p-7">
        <h2 className="mb-4 text-lg font-extrabold text-navy">Ajustar o planejamento</h2>
        <PlanForm grades={ctx.grades} subjects={subjects} initial={plan} suggestions={suggestions} />
      </Card>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <form action={duplicatePlan}><input type="hidden" name="id" value={id} /><SubmitButton variant="secondary" size="sm" pendingText="Duplicando..."><Copy className="h-4 w-4" />Duplicar</SubmitButton></form>
        <form action={deletePlan}><input type="hidden" name="id" value={id} /><ConfirmDelete question="Excluir este planejamento?" /></form>
      </div>
    </div>
  );
}
