import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Card, EmptyState, Input, PageHeader } from "@/components/ui";
import { MaterialCard, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { PLAN_TYPES } from "@/lib/constants";
import { dateBR } from "@/lib/format";
import { Search, NotebookPen, FileText } from "lucide-react";

export const metadata = { title: "Buscar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const { supabase, user } = await requireTeacher();
  let mats: MaterialRow[] = [], plans: { id: string; title: string; plan_type: string; start_date: string | null }[] = [], reports: { id: string; title: string; updated_at: string }[] = [];
  if (q.length >= 2) {
    const like = `%${q.replace(/[%_,()]/g, " ")}%`;
    const [m, p, r] = await Promise.all([
      // RLS garante que só aparecem materiais autorizados ao professor
      supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").textSearch("search", q, { type: "websearch", config: "portuguese" }).limit(24),
      supabase.from("lesson_plans").select("id,title,plan_type,start_date").eq("user_id", user.id).or(`title.ilike.${like},theme.ilike.${like},content.ilike.${like}`).limit(10),
      supabase.from("reports").select("id,title,updated_at").eq("user_id", user.id).ilike("title", like).limit(10),
    ]);
    mats = (m.data ?? []) as unknown as MaterialRow[]; plans = p.data ?? []; reports = r.data ?? [];
  }
  const total = mats.length + plans.length + reports.length;
  return (
    <>
      <PageHeader icon={<Search />} title="Buscar" subtitle="Materiais do seu ano, seus planejamentos e relatórios." />
      <form className="mb-6"><Input name="q" defaultValue={q} autoFocus placeholder="Ex.: fábula, frações, meio ambiente" className="h-13 text-base" aria-label="Buscar" /></form>
      {q.length < 2 ? <EmptyState title="O que você procura?" text="Digite um tema, conteúdo ou título." /> : total === 0 ? <EmptyState title={`Nada encontrado para “${q}”`} text="Tente outra palavra ou um tema mais amplo." /> : (
        <div className="space-y-8">
          {mats.length > 0 && <section><h2 className="mb-3 font-extrabold text-navy">Materiais ({mats.length})</h2><div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{mats.map((m) => <MaterialCard key={m.id} m={m} />)}</div></section>}
          {plans.length > 0 && <section><h2 className="mb-3 flex items-center gap-2 font-extrabold text-navy"><NotebookPen className="h-4 w-4 text-orange" />Planejamentos</h2><Card className="divide-y divide-line">{plans.map((p) => <Link key={p.id} href={`/app/planejador/${p.id}`} className="flex justify-between p-4 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{p.title}</span><span className="text-muted">{PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES]} · {dateBR(p.start_date)}</span></Link>)}</Card></section>}
          {reports.length > 0 && <section><h2 className="mb-3 flex items-center gap-2 font-extrabold text-navy"><FileText className="h-4 w-4 text-orange" />Relatórios</h2><Card className="divide-y divide-line">{reports.map((r) => <Link key={r.id} href={`/app/relatorios/${r.id}`} className="flex justify-between p-4 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{r.title}</span><span className="text-muted">{dateBR(r.updated_at)}</span></Link>)}</Card></section>}
        </div>
      )}
    </>
  );
}
