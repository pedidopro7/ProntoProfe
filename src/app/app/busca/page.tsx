import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { buttonClass, Card, EmptyState } from "@/components/ui";
import { MaterialGrid, type MaterialRow } from "@/components/material-card";
import { PLAN_TYPES } from "@/lib/constants";
import { LiveSearch } from "@/components/live-search";
import { searchMaterials } from "@/lib/material-search";
import { titleFilters } from "@/lib/search";
import { dateBR } from "@/lib/format";
import { NotebookPen, FileText } from "lucide-react";

export const metadata = { title: "Buscar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const ctx = await requireTeacher();
  const { supabase, user } = ctx;
  let mats: MaterialRow[] = [], count = 0, plans: { id: string; title: string; plan_type: string; start_date: string | null }[] = [], reports: { id: string; title: string; updated_at: string }[] = [];
  if (q.length >= 2) {
    let pq = supabase.from("lesson_plans").select("id,title,plan_type,start_date").eq("user_id", user.id);
    let rq = supabase.from("reports").select("id,title,updated_at").eq("user_id", user.id);
    for (const rx of titleFilters(q)) { pq = pq.or(["title", "theme", "content"].map((c) => `${c}.imatch."${rx.replace(/\\/g, "\\\\")}"`).join(",")); rq = rq.filter("title", "imatch", rx); }
    const [m, p, r] = await Promise.all([searchMaterials(ctx, q, 48), pq.limit(10), rq.limit(10)]);
    mats = m.rows; count = m.count; plans = p.data ?? []; reports = r.data ?? [];
  }
  const total = mats.length + plans.length + reports.length;
  return (
    <>
      <h1 className="mb-3 text-2xl font-extrabold text-navy sm:text-3xl">Buscar</h1>
      <div className="mb-6"><LiveSearch q={q} /></div>
      {q.length < 2 ? <EmptyState title="O que você procura?" text="Digite um tema, uma disciplina ou um código. Pode escrever sem acento." /> : total === 0 ? <EmptyState title={`Nada encontrado para “${q}”`} text="Tente uma palavra só ou um tema mais amplo." action={<Link href="/app/atividades" className={buttonClass("secondary")}>Ver todas as atividades</Link>} /> : (
        <div className="space-y-8">
          {mats.length > 0 && <section><h2 className="mb-3 font-extrabold text-navy">Materiais ({count})</h2><MaterialGrid rows={mats} ctx={ctx} />{count > mats.length && <p className="mt-3 text-sm text-muted">Mostrando os primeiros {mats.length}. Use mais uma palavra para refinar.</p>}</section>}
          {plans.length > 0 && <section><h2 className="mb-3 flex items-center gap-2 font-extrabold text-navy"><NotebookPen className="h-4 w-4 text-orange" />Planejamentos</h2><Card className="divide-y divide-line">{plans.map((p) => <Link key={p.id} href={`/app/planejador/${p.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 p-4 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{p.title}</span><span className="text-muted">{PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES]} · {dateBR(p.start_date)}</span></Link>)}</Card></section>}
          {reports.length > 0 && <section><h2 className="mb-3 flex items-center gap-2 font-extrabold text-navy"><FileText className="h-4 w-4 text-orange" />Relatórios</h2><Card className="divide-y divide-line">{reports.map((r) => <Link key={r.id} href={`/app/relatorios/${r.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 p-4 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{r.title}</span><span className="text-muted">{dateBR(r.updated_at)}</span></Link>)}</Card></section>}
        </div>
      )}
    </>
  );
}
