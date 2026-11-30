import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { PLAN_TYPES, MONTHS } from "@/lib/constants";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Plus } from "lucide-react";

export const metadata = { title: "Planejador" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ver?: string; mes?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireTeacher();
  const view = sp.ver === "calendario" ? "calendario" : "lista";
  const base = sp.mes ? new Date(sp.mes + "-01T12:00:00") : new Date();
  const y = base.getFullYear(), m = base.getMonth();
  const { data: plans } = await supabase.from("lesson_plans").select("id,title,plan_type,start_date,end_date,class_name,subject:subjects(name)")
    .eq("user_id", user.id).order("start_date", { ascending: false, nullsFirst: false }).limit(200);
  const list = (plans ?? []) as unknown as { id: string; title: string; plan_type: string; start_date: string | null; end_date: string | null; class_name: string | null; subject: { name: string } | null }[];

  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), offset = first.getDay();
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const iso = (d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  return (
    <>
      <PageHeader title="Planejador de aulas" subtitle="Crie, reutilize e imprima seus planejamentos."
        actions={<ButtonLink href="/app/planejador/novo"><Plus className="h-4 w-4" />Novo planejamento</ButtonLink>} />
      <div className="mb-4 inline-flex rounded-xl bg-white p-1 ring-1 ring-line">
        {[["lista", "Lista"], ["calendario", "Calendário"]].map(([k, l]) => <Link key={k} href={`/app/planejador?ver=${k}`} className={cn("rounded-lg px-4 py-2 text-sm font-bold", view === k ? "bg-navy text-white" : "text-navy")}>{l}</Link>)}
      </div>
      {view === "lista" ? (
        list.length ? (
          <Card className="divide-y divide-line">
            {list.map((p) => (
              <Link key={p.id} href={`/app/planejador/${p.id}`} className="flex flex-col gap-1 p-4 hover:bg-canvas sm:flex-row sm:items-center sm:justify-between">
                <span><span className="font-bold text-navy">{p.title}</span><span className="block text-sm text-muted">{[PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES], p.subject?.name, p.class_name].filter(Boolean).join(" · ")}</span></span>
                <span className="text-sm text-muted">{p.start_date ? dateBR(p.start_date) : "Sem data"}{p.end_date ? ` – ${dateBR(p.end_date)}` : ""}</span>
              </Link>
            ))}
          </Card>
        ) : <EmptyState title="Nenhum planejamento ainda" text="Comece com um planejamento semanal — leva poucos minutos." action={<ButtonLink href="/app/planejador/novo">Criar planejamento</ButtonLink>} />
      ) : (
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <Link href={`/app/planejador?ver=calendario&mes=${ym(new Date(y, m - 1, 1))}`} className="rounded-lg px-3 py-1.5 font-bold text-navy hover:bg-canvas" aria-label="Mês anterior">‹</Link>
            <p className="font-extrabold text-navy">{MONTHS[m]} {y}</p>
            <Link href={`/app/planejador?ver=calendario&mes=${ym(new Date(y, m + 1, 1))}`} className="rounded-lg px-3 py-1.5 font-bold text-navy hover:bg-canvas" aria-label="Próximo mês">›</Link>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted">{["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: offset }).map((_, i) => <span key={"e" + i} />)}
            {Array.from({ length: days }).map((_, i) => {
              const day = iso(i + 1);
              const items = list.filter((p) => p.start_date && p.start_date <= day && (p.end_date ?? p.start_date) >= day);
              return (
                <Link key={day} href={items[0] ? `/app/planejador/${items[0].id}` : `/app/planejador/novo?data=${day}`} className="min-h-16 rounded-lg border border-line p-1 text-left hover:border-orange-100">
                  <span className="text-xs font-bold text-navy">{i + 1}</span>
                  {items.slice(0, 2).map((p) => <span key={p.id} className="mt-0.5 block truncate rounded bg-orange-soft px-1 text-[10px] font-semibold text-navy">{p.title}</span>)}
                </Link>
              );
            })}
          </div>
        </Card>
      )}
    </>
  );
}
