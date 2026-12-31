import { NotebookPen as NotebookPen } from "lucide-react";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { PLAN_TYPES, MONTHS } from "@/lib/constants";
import { dateBR, todaySP } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Plus } from "lucide-react";

export const metadata = { title: "Planejador" };

const TYPE_TONE: Record<string, string> = { daily: "bg-sky-50 text-sky-700", weekly: "bg-orange-soft text-orange-700", monthly: "bg-navy-50 text-navy", bimonthly: "bg-emerald-50 text-emerald-700", custom: "bg-gray-100 text-gray-600" };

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
      <PageHeader icon={<NotebookPen />} title="Planejador"
        actions={<ButtonLink href="/app/planejador/novo"><Plus className="h-4 w-4" />Novo planejamento</ButtonLink>} />
      <div className="mb-4 inline-flex rounded-xl bg-white p-1 ring-1 ring-line">
        {[["lista", "Lista"], ["calendario", "Calendário"]].map(([k, l]) => <Link key={k} href={`/app/planejador?ver=${k}`} aria-current={view === k ? "page" : undefined} className={cn("inline-flex h-11 items-center rounded-lg px-4 text-sm font-bold", view === k ? "bg-navy text-white" : "text-navy")}>{l}</Link>)}
      </div>
      {view === "lista" ? (
        list.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((p) => {
              const tone = TYPE_TONE[p.plan_type] ?? TYPE_TONE.custom;
              return (
                <Link key={p.id} href={`/app/planejador/${p.id}`} className="group flex flex-col rounded-2xl border border-line bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]">
                  <div className="flex items-center justify-between">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES]}</span>
                    {p.start_date && <span className="text-xs font-semibold text-muted">{dateBR(p.start_date, { day: "2-digit", month: "short" })}{p.end_date ? ` – ${dateBR(p.end_date, { day: "2-digit", month: "short" })}` : ""}</span>}
                  </div>
                  <p className="mt-3 font-display text-lg font-extrabold leading-snug text-navy group-hover:text-orange-700">{p.title}</p>
                  <p className="mt-auto pt-3 text-sm text-muted">{[p.subject?.name ?? "Interdisciplinar", p.class_name && `Turma ${p.class_name}`].filter(Boolean).join(" · ")}</p>
                </Link>
              );
            })}
          </div>
        ) : <EmptyState title="Nenhum planejamento ainda" text="Escolha a semana e nós colocamos uma atividade em cada dia." action={<ButtonLink href="/app/planejador/novo">Montar minha semana</ButtonLink>} />
      ) : (
        <Card className="p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between">
            <Link href={`/app/planejador?ver=calendario&mes=${ym(new Date(y, m - 1, 1))}`} className="grid h-11 w-11 place-items-center rounded-xl text-2xl font-bold leading-none text-navy hover:bg-canvas" aria-label="Mês anterior">‹</Link>
            <p className="font-extrabold text-navy">{MONTHS[m]} {y}</p>
            <Link href={`/app/planejador?ver=calendario&mes=${ym(new Date(y, m + 1, 1))}`} className="grid h-11 w-11 place-items-center rounded-xl text-2xl font-bold leading-none text-navy hover:bg-canvas" aria-label="Próximo mês">›</Link>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted">{["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: offset }).map((_, i) => <span key={"e" + i} />)}
            {Array.from({ length: days }).map((_, i) => {
              const day = iso(i + 1);
              const items = list.filter((p) => p.start_date && p.start_date <= day && (p.end_date ?? p.start_date) >= day);
              return (
                <Link key={day} href={items[0] ? `/app/planejador/${items[0].id}` : `/app/planejador/novo?data=${day}`} aria-label={`${i + 1} de ${MONTHS[m]}${items.length ? `: ${items.map((p) => p.title).join(", ")}` : ": planejar"}`} className={`min-h-14 overflow-hidden rounded-xl sm:min-h-20 border p-1.5 text-left transition hover:border-orange-100 hover:bg-orange-soft/30 ${day === todaySP() ? "border-orange" : "border-line"}`}>
                  <span className="text-xs font-bold text-navy">{i + 1}</span>
                  {/* celular: só a marca do dia; telas maiores: o título */}
                  {items.length > 0 && <span className="mx-auto mt-1.5 block h-2 w-2 rounded-full bg-orange sm:hidden" aria-hidden />}
                  {items.slice(0, 2).map((p) => <span key={p.id} className={`mt-0.5 hidden truncate rounded px-1 text-xs font-semibold sm:block ${TYPE_TONE[p.plan_type] ?? ""}`}>{p.title}</span>)}
                </Link>
              );
            })}
          </div>
        </Card>
      )}
    </>
  );
}
