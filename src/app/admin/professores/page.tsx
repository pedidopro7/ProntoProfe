import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Badge, Button, ButtonLink, Card, Input, PageHeader, Select } from "@/components/ui";
import { BarList } from "@/components/admin/charts";
import { loadReport, PERIODS, SORTS, sortTeachers, type Sort } from "@/lib/activity-report";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata = { title: "Professores" };
const PAGE = 50;

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; dias?: string; ordem?: string; ano?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const { supabase, isAdmin } = await requireStaff();
  const days = PERIODS.find(([d]) => String(d) === sp.dias)?.[0] ?? 30;
  const sort: Sort = sp.ordem && sp.ordem in SORTS ? (sp.ordem as Sort) : "mes";
  const [r, { data: subs }] = await Promise.all([
    loadReport(supabase, days),
    supabase.from("subscriptions").select("user_id,status,current_period_end").eq("status", "active").limit(5000),
  ]);
  const paying = new Set((subs ?? []).filter((x) => !x.current_period_end || new Date(x.current_period_end) > new Date()).map((x) => x.user_id));
  const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const q = norm(sp.q?.trim() ?? "");
  const grades = [...new Set(r.teachers.flatMap((t) => t.grades?.split(", ") ?? []))].sort();
  const found = sortTeachers(r.teachers.filter((t) => (!q || norm(`${t.name ?? ""} ${t.license_code}`).includes(q)) && (!sp.ano || t.grades?.split(", ").includes(sp.ano))), sort);
  const pages = Math.max(1, Math.ceil(found.length / PAGE)), page = Math.min(pages, Math.max(1, Number(sp.pagina) || 1));
  const rows = found.slice((page - 1) * PAGE, page * PAGE);
  const url = (patch: Record<string, string | undefined>) => `/admin/professores?${new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][])}`;
  const sum = (k: "week" | "month") => r.teachers.reduce((n, t) => n + t[k], 0);

  return (
    <>
      <PageHeader title="Professores" subtitle="Quem baixa, quanto baixa e o que mais procura. A mesma folha em cor, preto e branco ou letra maiúscula conta uma vez."
        actions={isAdmin ? <ButtonLink href="/api/admin/exportar?tipo=professores" variant="secondary" prefetch={false}>Baixar planilha</ButtonLink> : undefined} />

      <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        {([["Professores", r.teachers.length], ["Com assinatura ativa", r.teachers.filter((t) => paying.has(t.id)).length], ["Atividades nesta semana", sum("week")], ["Atividades neste mês", sum("month")]] as const).map(([l, n]) => (
          <div key={l} className="bg-white p-4"><dt className="text-sm text-muted">{l}</dt><dd className="mt-0.5 font-display text-2xl font-black text-navy">{n}</dd></div>
        ))}
      </dl>

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-navy">O que mais baixam</h2>
          <nav className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line" aria-label="Período">
            {PERIODS.map(([d, l]) => <Link key={d} href={url({ dias: String(d) })} scroll={false} aria-current={d === days ? "true" : undefined} className={cn("inline-flex h-10 items-center rounded-lg px-3 text-sm font-bold", d === days ? "bg-navy text-white" : "text-navy")}>{l}</Link>)}
          </nav>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5"><h3 className="mb-3 font-bold text-navy">Por disciplina</h3><BarList rows={r.subjects} /></Card>
          <Card className="p-5"><h3 className="mb-3 font-bold text-navy">Atividades preferidas</h3><BarList rows={r.top.map((t) => ({ name: t.title, n: t.n }))} unit={["professor", "professores"]} /></Card>
          <Card className="p-5"><h3 className="mb-3 font-bold text-navy">Por ano</h3><BarList rows={r.grades} /></Card>
        </div>
      </section>

      <h2 className="mb-3 text-lg font-extrabold text-navy">Professor por professor</h2>
      <form className="mb-4 flex flex-wrap gap-2">
        {sp.dias && <input type="hidden" name="dias" value={sp.dias} />}
        <Input name="q" defaultValue={sp.q} placeholder="Nome ou licença" aria-label="Nome ou licença" className="max-w-64" />
        <Select name="ano" defaultValue={sp.ano ?? ""} aria-label="Ano escolar" className="w-40!"><option value="">Todos os anos</option>{grades.map((g) => <option key={g}>{g}</option>)}</Select>
        <Select name="ordem" defaultValue={sort} aria-label="Ordem" className="w-64!">{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Button variant="navy">Ver</Button>
      </form>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-canvas text-left text-xs text-muted"><tr>
            <th className="p-3">Professor</th><th className="p-3">Ano</th><th className="p-3 text-right">Semana</th><th className="p-3 text-right">Mês</th><th className="p-3 text-right">Total</th><th className="p-3">Limite do mês</th><th className="p-3">Mais baixa</th><th className="p-3">Última vez</th>
          </tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((t) => (
              <tr key={t.id}>
                <td className="p-3"><Link href={`/admin/professores/${t.id}`} className="inline-block py-1 font-semibold text-navy hover:text-orange-700">{t.name ?? "(sem nome)"}</Link>
                  {!paying.has(t.id) && <Badge tone="gray" className="ml-2">sem assinatura</Badge>}{t.suspended && <Badge tone="red" className="ml-1">suspenso</Badge>}
                  <span className="block font-mono text-xs text-muted">{t.license_code}</span></td>
                <td className="p-3">{t.grades ?? "—"}</td>
                <td className="p-3 text-right font-bold tabular-nums text-navy">{t.week}</td>
                <td className="p-3 text-right font-bold tabular-nums text-navy">{t.month}</td>
                <td className="p-3 text-right font-bold tabular-nums text-navy">{t.total}</td>
                <td className="p-3">{t.limit === null ? "sem limite" : t.used >= t.limit ? <Badge tone="orange">usou {t.used} de {t.limit}</Badge> : `${t.used} de ${t.limit}`}</td>
                <td className="p-3">{t.top_subject ? <>{t.top_subject} <span className="text-muted">({t.top_n})</span></> : "—"}</td>
                <td className="p-3 text-muted">{t.last_at ? dateBR(t.last_at) : "nunca"}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="p-6 text-center text-muted">Nenhum professor com esses filtros.</td></tr>}
          </tbody>
        </table>
      </Card>
      {pages > 1 && <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Páginas">
        {page > 1 ? <Link href={url({ pagina: String(page - 1) })} className="font-semibold text-navy underline">Anteriores</Link> : <span />}
        <span className="text-muted">Página {page} de {pages}</span>
        {page < pages ? <Link href={url({ pagina: String(page + 1) })} className="font-semibold text-navy underline">Próximos</Link> : <span />}
      </nav>}
    </>
  );
}
