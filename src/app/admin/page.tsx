import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { brl } from "@/lib/format";

type M = Record<string, number> & { top_materials: { title: string; downloads: number }[]; grades_usage: { name: string; teachers: number }[]; subjects_usage: { name: string; downloads: number }[]; tools_usage: Record<string, number> };

export default async function Page() {
  const { supabase } = await requireStaff();
  const [{ data, error }, { data: grades }, { data: subjects }, { data: pubs }] = await Promise.all([
    supabase.rpc("admin_metrics"),
    supabase.from("grades").select("id,name").order("position"),
    supabase.from("subjects").select("id,name").order("name"),
    supabase.rpc("coverage_matrix", { p_school_year: null }), // agregado no banco (sem o corte de 1000 linhas)
  ]);
  const cell = new Map<string, number>();
  ((pubs ?? []) as { grade_id: string; subject_id: string; published: number }[])
    .forEach((r) => cell.set(`${r.grade_id}:${r.subject_id}`, (cell.get(`${r.grade_id}:${r.subject_id}`) ?? 0) + r.published));
  if (error) return <p>Erro ao carregar indicadores.</p>;
  const m = data as M;
  const churn = m.active_subscribers ? (m.cancellations_30d / (m.active_subscribers + m.cancellations_30d)) * 100 : 0;
  const ticket = m.active_subscribers ? m.mrr_cents / m.active_subscribers : 0;
  const conv = m.onboarded_users ? (m.active_subscribers / m.onboarded_users) * 100 : 0;
  const kpis: [string, string, string?][] = [
    ["Usuários (professores)", String(m.total_users)], ["Assinantes ativos", String(m.active_subscribers)], ["Novas assinaturas (30d)", String(m.new_subscriptions_30d)],
    ["Cancelamentos (30d)", String(m.cancellations_30d)], ["Receita recorrente (MRR)", brl(m.mrr_cents)], ["Recebido (30d)", brl(m.received_30d_cents)],
    ["Inadimplentes", String(m.past_due)], ["Ticket médio", brl(Math.round(ticket))], ["Churn (30d)", `${churn.toFixed(1)}%`],
    ["Conversão cadastro → assinatura", `${conv.toFixed(1)}%`], ["Downloads (30d)", String(m.downloads_30d)], ["Materiais publicados", String(m.published_materials)],
  ];
  const todo: [string, number, string][] = [
    ["Aguardando revisão pedagógica", m.pending_review, "/admin/materiais?status=awaiting_review"], ["Alterações de série pendentes", m.pending_grade_requests, "/admin/solicitacoes"],
    ["Alertas de uso abertos", m.open_abuse_alerts, "/admin/alertas"], ["Atendimentos abertos", m.open_tickets, "/admin/suporte"],
  ];
  return (
    <>
      <PageHeader title="Visão geral" subtitle="Indicadores calculados em tempo real a partir do banco de dados."
        actions={<ButtonLink href="/admin/materiais/novo">+ Enviar material</ButtonLink>} />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {todo.map(([l, n, h]) => <Link key={l} href={h} className={`rounded-2xl border p-4 ${n ? "border-orange bg-orange-soft" : "border-line bg-white"}`}><p className="text-2xl font-black text-navy">{n}</p><p className="text-sm text-muted">{l}</p></Link>)}
      </div>
      <Card className="mb-6 overflow-x-auto p-5">
        <p className="font-extrabold text-navy">Materiais publicados por ano e disciplina</p>
        <p className="text-xs text-muted">Clique num número para ver a lista. Em laranja: nada publicado ainda. Mês a mês em <Link href="/admin/cobertura" className="font-semibold text-navy underline">Cobertura curricular</Link>.</p>
        <table className="mt-3 w-full min-w-[640px] text-center text-sm">
          <thead><tr><th className="p-2 text-left text-xs text-muted">Disciplina</th>{(grades ?? []).map((g) => <th key={g.id} className="p-2 text-xs text-muted">{g.name}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {(subjects ?? []).map((s) => (
              <tr key={s.id}><td className="p-2 text-left font-semibold text-navy">{s.name}</td>
                {(grades ?? []).map((g) => {
                  const n = cell.get(`${g.id}:${s.id}`) ?? 0;
                  return <td key={g.id} className="p-1"><Link href={`/admin/materiais?ano=${g.id}&disciplina=${s.id}`} className={`block rounded-lg py-1.5 font-bold ${n ? "bg-canvas text-navy hover:bg-navy-50" : "bg-orange-soft text-orange-700 hover:bg-orange-100"}`}>{n}</Link></td>;
                })}</tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(([l, v], i) => <Card key={l} className="relative overflow-hidden p-4"><span className={`absolute inset-y-0 left-0 w-1 ${i < 6 ? "bg-orange" : "bg-navy"}`} /><p className="text-xs font-semibold text-muted">{l}</p><p className="mt-1 font-display text-2xl font-black text-navy">{v}</p></Card>)}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5"><p className="font-extrabold text-navy">Materiais mais baixados (30d)</p><ol className="mt-3 space-y-1.5 text-sm">{m.top_materials.map((t) => <li key={t.title} className="flex justify-between gap-2"><span className="truncate">{t.title}</span><b>{t.downloads}</b></li>)}{!m.top_materials.length && <li className="text-muted">Sem dados.</li>}</ol></Card>
        <Card className="p-5"><p className="font-extrabold text-navy">Professores por ano</p><ul className="mt-3 space-y-1.5 text-sm">{m.grades_usage.map((t) => <li key={t.name} className="flex justify-between"><span>{t.name}</span><b>{t.teachers}</b></li>)}{!m.grades_usage.length && <li className="text-muted">Sem dados.</li>}</ul></Card>
        <Card className="p-5"><p className="font-extrabold text-navy">Disciplinas mais procuradas (30d)</p><ul className="mt-3 space-y-1.5 text-sm">{m.subjects_usage.map((t) => <li key={t.name} className="flex justify-between"><span>{t.name}</span><b>{t.downloads}</b></li>)}{!m.subjects_usage.length && <li className="text-muted">Sem dados.</li>}</ul>
          <p className="mt-4 font-extrabold text-navy">Uso das ferramentas</p><ul className="mt-2 space-y-1 text-sm"><li className="flex justify-between">Planejamentos<b>{m.tools_usage.lesson_plans}</b></li><li className="flex justify-between">Relatórios<b>{m.tools_usage.reports}</b></li><li className="flex justify-between">Compromissos<b>{m.tools_usage.personal_events}</b></li></ul></Card>
      </div>
    </>
  );
}
