import { CalendarDays as CalendarDays } from "lucide-react";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Alert, Badge, Card, Field, Input, PageHeader } from "@/components/ui";
import { ConfirmDelete, SubmitButton } from "@/components/ui/client";
import { gate } from "@/lib/access";
import { LockedFeature } from "@/components/access-notice";
import { MaterialLine, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { addPersonalEvent, deletePersonalEvent } from "./actions";
import { MONTHS } from "@/lib/constants";
import { dateBR, todaySP } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata = { title: "Calendário" };

const TYPE: Record<string, [string, string]> = {
  holiday: ["Feriado", "bg-red-500"], commemorative: ["Data comemorativa", "bg-orange"], term: ["Período letivo", "bg-navy"],
  recess: ["Recesso", "bg-gray-400"], pedagogical: ["Evento pedagógico", "bg-emerald-600"], project: ["Projeto", "bg-purple-600"],
  release: ["Lançamento", "bg-sky-600"], personal: ["Pessoal", "bg-navy-600"],
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mes?: string; ver?: string; evento?: string; erro?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireTeacher();
  const { supabase, user } = ctx;
  const base = new Date((sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : todaySP().slice(0, 7)) + "-01T12:00:00");
  const y = base.getFullYear(), m = base.getMonth();
  const view = sp.ver === "semana" ? "semana" : sp.ver === "lista" ? "lista" : "mes";
  const from = `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const to = new Date(y, m + 1, 0).toISOString().slice(0, 10);

  // conta sem rede (equipe) vê todas as datas
  const net = ctx.profile.network_id ? `network_id.eq.${ctx.profile.network_id},network_id.is.null` : "network_id.not.is.null,network_id.is.null";
  const [{ data: once }, { data: yearly }, { data: mine }, personalGate] = await Promise.all([
    supabase.from("calendar_events").select("id,title,description,event_type,starts_on,ends_on,theme_tags").or(net).eq("recurs_yearly", false).gte("starts_on", from).lte("starts_on", to).order("starts_on"),
    supabase.from("calendar_events").select("id,title,description,event_type,starts_on,ends_on,theme_tags").or(net).eq("recurs_yearly", true),
    supabase.from("personal_events").select("id,title,notes,starts_on").eq("user_id", user.id).gte("starts_on", from).lte("starts_on", to).order("starts_on"),
    gate(supabase, "calendar.personal_events"),
  ]);
  // datas de dia fixo (feriados, datas comemorativas) são projetadas no ano exibido
  const projected = (yearly ?? []).flatMap((e) => {
    const out = [];
    for (let yy = Number(from.slice(0, 4)); yy <= Number(to.slice(0, 4)); yy++) {
      const d = `${yy}${e.starts_on.slice(4)}`;
      if (d >= from && d <= to) out.push({ ...e, starts_on: d });
    }
    return out;
  });
  const evs = [...(once ?? []), ...projected].sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  type Ev = { id: string; title: string; type: string; date: string; tags?: string[]; personal?: boolean; notes?: string | null };
  const all: Ev[] = [
    ...evs.map((e) => ({ id: e.id, title: e.title, type: e.event_type, date: e.starts_on, tags: e.theme_tags })),
    ...(mine ?? []).map((e) => ({ id: e.id, title: e.title, type: "personal", date: e.starts_on, personal: true, notes: e.notes })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const selected = all.find((e) => e.id === sp.evento);
  let related: MaterialRow[] = [];
  if (selected && !selected.personal) {
    const terms = [...(selected.tags ?? []), ...selected.title.split(/\s+/).filter((w) => w.length > 4)].map((t) => t.replace(/-/g, " ")).join(" or ");
    const { data } = await supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").in("grade_id", ctx.grades.map((g) => g.id))
      .textSearch("search", terms, { type: "websearch", config: "portuguese" }).limit(6);
    related = (data ?? []) as unknown as MaterialRow[];
  }

  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), offset = first.getDay();
  const iso = (d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const todayIso = todaySP();
  // semana atual (ou primeira semana do mês exibido)
  const ref = sp.mes ? first : new Date(`${todayIso}T12:00:00`);
  const weekStart = new Date(ref); weekStart.setDate(ref.getDate() - ref.getDay());
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(weekStart); d.setDate(weekStart.getDate() + i); return d.toISOString().slice(0, 10); });
  const link = (patch: Record<string, string>) => `/app/calendario?${new URLSearchParams({ mes: ym(base), ver: view, ...patch })}`;

  return (
    <>
      <PageHeader icon={<CalendarDays />} title="Calendário pedagógico" subtitle="Datas importantes e seus compromissos, conectados ao acervo." />
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro.slice(0, 200)}</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Link href={`/app/calendario?mes=${ym(new Date(y, m - 1, 1))}&ver=${view}`} className="grid h-11 w-11 place-items-center rounded-xl text-2xl font-bold leading-none text-navy hover:bg-canvas" aria-label="Mês anterior">‹</Link>
              <p className="min-w-32 text-center font-extrabold text-navy">{MONTHS[m]} {y}</p>
              <Link href={`/app/calendario?mes=${ym(new Date(y, m + 1, 1))}&ver=${view}`} className="grid h-11 w-11 place-items-center rounded-xl text-2xl font-bold leading-none text-navy hover:bg-canvas" aria-label="Próximo mês">›</Link>
            </div>
            <div className="inline-flex rounded-xl bg-canvas p-1">
              {[["mes", "Mês"], ["semana", "Semana"], ["lista", "Lista"]].map(([k, l]) => <Link key={k} href={link({ ver: k })} className={cn("inline-flex h-11 items-center rounded-lg px-3 text-sm font-bold lg:h-9", view === k ? "bg-white text-navy shadow-sm" : "text-muted")}>{l}</Link>)}
            </div>
          </div>
          {view === "mes" && (
            <>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted">{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <span key={d}>{d}</span>)}</div>
              <div className="mt-1 grid grid-cols-7 gap-1">
                {Array.from({ length: offset }).map((_, i) => <span key={"e" + i} />)}
                {Array.from({ length: days }).map((_, i) => {
                  const d = iso(i + 1); const items = all.filter((e) => e.date === d);
                  return (
                    <div key={d} className={cn("min-h-12 rounded-lg border p-1 sm:min-h-20", d === todayIso ? "border-orange" : "border-line")}>
                      <span className="text-xs font-bold text-navy">{i + 1}</span>
                      {/* celular: só marcadores (a lista do mês aparece abaixo); telas maiores: títulos */}
                      {items.length > 0 && <span className="mt-1 flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden>{items.slice(0, 4).map((e) => <span key={e.id} className={cn("h-1.5 w-1.5 rounded-full", TYPE[e.type]?.[1])} />)}</span>}
                      {items.map((e) => <Link key={e.id} href={link({ evento: e.id })} className="mt-0.5 hidden items-center gap-1 truncate rounded px-1 text-xs font-semibold text-navy hover:bg-canvas sm:flex"><span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", TYPE[e.type]?.[1])} /><span className="truncate">{e.title}</span></Link>)}
                    </div>
                  );
                })}
              </div>
              <ul className="mt-3 divide-y divide-line sm:hidden">
                {all.map((e) => (
                  <li key={e.id}><Link href={link({ evento: e.id })} className="flex items-center gap-3 py-2.5">
                    <span className="w-12 shrink-0 rounded-lg bg-navy-50 py-1 text-center text-xs font-bold text-navy">{dateBR(e.date, { day: "2-digit", month: "short" })}</span>
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", TYPE[e.type]?.[1])} /><span className="text-sm font-semibold text-navy">{e.title}</span></Link></li>
                ))}
                {!all.length && <li className="py-4 text-center text-sm text-muted">Nada neste mês.</li>}
              </ul>
            </>
          )}
          {view === "semana" && (
            <ul className="divide-y divide-line">
              {week.map((d) => (
                <li key={d} className="flex gap-3 py-3"><span className="w-20 shrink-0 text-sm font-bold text-navy">{dateBR(d, { weekday: "short", day: "2-digit", month: "2-digit" })}</span>
                  <span className="space-y-1">{all.filter((e) => e.date === d).map((e) => <Link key={e.id} href={link({ evento: e.id })} className="block py-1.5 text-[15px] text-ink hover:text-orange-700">{e.title}</Link>)}</span></li>
              ))}
            </ul>
          )}
          {view === "lista" && (
            <ul className="divide-y divide-line">
              {all.map((e) => (
                <li key={e.id}><Link href={link({ evento: e.id })} className="flex items-center gap-3 py-3 hover:bg-canvas">
                  <span className="w-14 shrink-0 rounded-lg bg-navy-50 py-1 text-center text-xs font-bold text-navy">{dateBR(e.date, { day: "2-digit", month: "short" })}</span>
                  <span className="text-sm font-semibold text-navy">{e.title}</span><Badge tone="gray" className="ml-auto">{TYPE[e.type]?.[0]}</Badge></Link></li>
              ))}
              {!all.length && <li className="py-6 text-center text-sm text-muted">Nada neste mês.</li>}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">O calendário letivo oficial da rede será incluído após sua publicação. Datas comemorativas e feriados nacionais/estaduais de data fixa já estão disponíveis.</p>
        </Card>

        {/* celular: a data tocada aparece no topo, não no fim da página */}
        <div className={cn("space-y-4", selected && "max-lg:order-first")}>
          {selected && (
            <Card className="p-5">
              <Badge tone="orange">{TYPE[selected.type]?.[0]}</Badge>
              <p className="mt-2 font-extrabold text-navy">{selected.title}</p>
              <p className="text-sm text-muted">{dateBR(selected.date, { weekday: "long", day: "2-digit", month: "long" })}</p>
              {selected.notes && <p className="mt-2 text-sm">{selected.notes}</p>}
              {selected.personal ? (
                <form action={deletePersonalEvent} className="mt-3"><input type="hidden" name="id" value={selected.id} /><ConfirmDelete label="Excluir compromisso" question="Excluir?" size="md" /></form>
              ) : (
                <>
                  <p className="mt-4 text-sm font-bold text-navy">Materiais relacionados</p>
                  <div className="mt-2 space-y-2">{related.map((r) => <MaterialLine key={r.id} m={r} download={r.is_free_sample || ctx.hasAccess || ctx.isStaff} />)}</div>
                  {!related.length && <p className="mt-1 text-sm text-muted">Ainda não há materiais sobre este tema para o seu ano.</p>}
                  <Link href={`/app/planejador/novo?data=${selected.date}&tema=${encodeURIComponent(selected.title)}`} className="mt-3 inline-flex h-11 items-center text-sm font-semibold text-navy underline underline-offset-4">Planejar aula sobre este tema</Link>
                </>
              )}
            </Card>
          )}
          <Card className={cn("p-5", selected && "max-lg:hidden")}>
            <p className="font-extrabold text-navy">Novo compromisso</p>
            {!personalGate.allowed ? <div className="mt-3"><LockedFeature title="Seus compromissos no calendário" text="Com a assinatura, você anota reuniões, entregas e lembretes junto às datas pedagógicas." /></div> : (
            <form action={addPersonalEvent} className="mt-3 space-y-3">
              <Field label="Título"><Input name="title" required maxLength={120} /></Field>
              <Field label="Data"><Input type="date" name="starts_on" required defaultValue={todayIso} /></Field>
              <Field label="Anotações"><Input name="notes" maxLength={1000} /></Field>
              <label className="flex min-h-11 items-center gap-3 text-[15px]"><input type="checkbox" name="remind" className="h-5 w-5 accent-[#FF7A00]" />Lembrar-me</label>
              <SubmitButton className="w-full" pendingText="Adicionando...">Adicionar</SubmitButton>
            </form>)}
          </Card>
        </div>
      </div>
    </>
  );
}
