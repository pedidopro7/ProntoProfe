import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { brl } from "@/lib/format";

type M = Record<string, number> & { top_materials: { title: string; downloads: number }[]; grades_usage: { name: string; teachers: number }[]; subjects_usage: { name: string; downloads: number }[]; tools_usage: Record<string, number> };

export default async function Page() {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.rpc("admin_metrics");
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
      <PageHeader title="Visão geral" subtitle="Indicadores calculados em tempo real a partir do banco de dados." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {todo.map(([l, n, h]) => <Link key={l} href={h} className={`rounded-2xl border p-4 ${n ? "border-orange bg-orange-soft" : "border-line bg-white"}`}><p className="text-2xl font-black text-navy">{n}</p><p className="text-sm text-muted">{l}</p></Link>)}
      </div>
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
