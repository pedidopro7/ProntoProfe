import { notFound } from "next/navigation";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Alert, Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { PlanForm } from "@/components/plan-form";
import { plannerOptions, recommend } from "../data";
import { deletePlan, duplicatePlan } from "../actions";
import { Printer, Copy, Trash2 } from "lucide-react";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; erro?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ctx = await requireTeacher();
  const { data: plan } = await ctx.supabase.from("lesson_plans").select("*").eq("id", id).maybeSingle();
  if (!plan) notFound();
  const [subjects, suggestions] = await Promise.all([plannerOptions(ctx.supabase, ctx.grades.map((g) => g.id)), recommend(ctx.supabase, plan)]);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/app/planejador" className="mb-3 inline-block text-sm font-semibold text-muted hover:text-navy">← Planejamentos</Link>
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro.slice(0, 200)}</Alert></div>}
      <PageHeader title={plan.title} actions={<>
        <ButtonLink href={`/app/planejador/${id}/imprimir`} variant="secondary" size="sm"><Printer className="h-4 w-4" />Imprimir / PDF</ButtonLink>
        <form action={duplicatePlan}><input type="hidden" name="id" value={id} /><Button variant="secondary" size="sm"><Copy className="h-4 w-4" />Duplicar</Button></form>
        <form action={deletePlan}><input type="hidden" name="id" value={id} /><Button variant="danger" size="sm"><Trash2 className="h-4 w-4" />Excluir</Button></form>
      </>} />
      {sp.salvo && <div className="mb-4"><Alert tone="success">Planejamento salvo.</Alert></div>}
      <Card className="p-5 sm:p-7"><PlanForm grades={ctx.grades} subjects={subjects} initial={plan} suggestions={suggestions} /></Card>
    </div>
  );
}
