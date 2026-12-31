import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Alert, Badge, Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { BarList, Columns } from "@/components/admin/charts";
import { setSuspension, setRole, setTeacherLimit } from "../../actions";
import { brl, dateBR } from "@/lib/format";

type Activity = {
  limit: number | null; used: number; custom: boolean; total: number; files: number;
  weeks: { from: string; n: number }[]; months: { from: string; n: number }[];
  subjects: { name: string; n: number }[]; themes: { name: string; n: number }[]; versions: { name: string; n: number }[];
};
const VERSIONS: Record<string, string> = { main: "Colorida", main_bw: "Preto e branco", coloring: "Para colorir", answer_key: "Guia do professor" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const { erro } = await searchParams;
  const ctx = await requireStaff();
  const { supabase } = ctx;
  const { data: p } = await supabase.from("profiles").select("*, network:networks(short_name)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: grades }, { data: reqs }, { data: subs }, { data: pays }, { data: dls }, { data: alerts }, { data: devices }, { data: act }] = await Promise.all([
    supabase.from("teacher_grades").select("active,granted_at,revoked_at,source,slot,grade:grades(name)").eq("user_id", id).order("granted_at", { ascending: false }),
    supabase.from("grade_change_requests").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("subscriptions").select("*, plan:plans(name)").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("payments").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("downloads").select("code,created_at,file_role,material:materials(title)").eq("user_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("abuse_alerts").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("user_devices").select("*").eq("user_id", id).order("last_seen_at", { ascending: false }),
    supabase.rpc("admin_teacher_activity", { p_user: id }),
  ]);
  const a = act as Activity | null;
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <Card className="p-5"><p className="mb-3 font-extrabold text-navy">{title}</p><div className="text-sm">{children}</div></Card>;
  return (
    <>
      <Link href="/admin/professores" className="mb-3 inline-block text-sm font-semibold text-muted">← Professores</Link>
      <PageHeader title={p.full_name ?? "(sem nome)"} subtitle={<>Licença <b>{p.license_code}</b> · {p.network?.short_name ?? "—"} · cadastro {dateBR(p.created_at)} {p.suspended_at && <Badge tone="red">Suspenso: {p.suspension_reason}</Badge>}</>} />
      {erro && <div className="mb-4"><Alert tone="error">Não foi possível salvar o limite. Use um número inteiro de 0 a 1000.</Alert></div>}
      {a && (
        <section className="mb-4" aria-label="Atividades">
          <p className="mb-4 text-[15px] text-ink"><b className="text-navy">{a.total}</b> {a.total === 1 ? "atividade diferente" : "atividades diferentes"} em <b className="text-navy">{a.files}</b> {a.files === 1 ? "download" : "downloads"}. Neste mês usou <b className="text-navy">{a.used}</b> {a.limit === null ? "(sem limite)" : `de ${a.limit}`}.</p>
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Atividades por semana"><Columns caption="Atividades por semana, últimas 12 semanas" rows={a.weeks.map((w) => ({ label: dateBR(w.from, { day: "2-digit", month: "2-digit" }), full: `Semana de ${dateBR(w.from)}`, n: w.n }))} /></Section>
            <Section title="Atividades por mês"><Columns caption="Atividades por mês, últimos 12 meses" rows={a.months.map((w) => ({ label: dateBR(w.from, { month: "short" }).replace(".", ""), full: dateBR(w.from, { month: "long", year: "numeric" }), n: w.n }))} /></Section>
            <Section title="Disciplinas que mais baixa"><BarList rows={a.subjects} empty="Ainda não baixou nada." /></Section>
            <Section title="Temas e versões preferidos"><BarList rows={a.themes} empty="Ainda não baixou nada." />
              {a.versions.length > 0 && <p className="mt-4 text-muted">{a.versions.map((v) => `${VERSIONS[v.name] ?? v.name}: ${v.n}`).join(", ")}</p>}</Section>
          </div>
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Anos autorizados (histórico)">
          <ul className="space-y-1">{((grades ?? []) as unknown as { active: boolean; granted_at: string; revoked_at: string | null; source: string; grade: { name: string } }[]).map((g, i) => <li key={i}>{g.grade.name} {g.active ? <Badge tone="green">ativo</Badge> : <Badge tone="gray">revogado {dateBR(g.revoked_at)}</Badge>} <span className="text-muted">· {g.source} · {dateBR(g.granted_at)}</span></li>)}</ul>
          <p className="mt-2 text-muted">Acúmulo de cargo: {p.has_dual_position ? "sim" : "não"} · Solicitações: {(reqs ?? []).length}</p>
        </Section>
        <Section title="Assinatura e pagamentos">
          {(subs ?? []).map((s) => <p key={s.id}>{s.plan?.name} · <b>{s.status}</b> · {brl(s.price_cents)} · até {dateBR(s.current_period_end)}</p>)}
          <ul className="mt-2 space-y-1 text-muted">{(pays ?? []).map((x) => <li key={x.id}>{dateBR(x.due_date)} · {brl(x.amount_cents)} · {x.status}</li>)}</ul>
          {!(subs ?? []).length && <p className="text-muted">Sem assinatura.</p>}
        </Section>
        <Section title="Downloads recentes"><ul className="space-y-1">{((dls ?? []) as unknown as { code: string; created_at: string; file_role: string; material: { title: string } | null }[]).map((d) => <li key={d.code}><span className="font-mono text-xs">{d.code}</span> · {d.material?.title} · <span className="text-muted">{dateBR(d.created_at)}</span></li>)}</ul></Section>
        <Section title="Dispositivos e alertas">
          <ul className="space-y-1">{(devices ?? []).map((d) => <li key={d.id} className="truncate text-muted">{d.label} · {dateBR(d.last_seen_at)}</li>)}</ul>
          <ul className="mt-3 space-y-1">{(alerts ?? []).map((a) => <li key={a.id}><Badge tone="orange">{a.alert_type}</Badge> {a.status} · {dateBR(a.created_at)}</li>)}</ul>
        </Section>
        {ctx.isAdmin && (
          <Section title="Limite de atividades deste professor">
            <form action={setTeacherLimit} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={id} />
              <label className="block font-semibold text-navy">Regra<Select name="mode" defaultValue={!a?.custom ? "default" : a.limit === null ? "none" : "own"} className="mt-1 block h-11 w-52!"><option value="default">Igual aos outros</option><option value="own">Número próprio</option><option value="none">Sem limite</option></Select></label>
              <label className="block font-semibold text-navy">Por mês<Input name="limit" type="number" min={0} max={1000} defaultValue={a?.custom ? a.limit ?? "" : ""} className="mt-1 block h-11 w-28!" /></label>
              <Button size="sm" variant="secondary">Salvar</Button>
            </form>
          </Section>
        )}
        {ctx.isAdmin && (
          <Section title="Ações administrativas">
            <form action={setSuspension} className="space-y-2">
              <input type="hidden" name="id" value={id} /><input type="hidden" name="suspend" value={p.suspended_at ? "0" : "1"} />
              {!p.suspended_at && <Input name="reason" placeholder="Motivo fundamentado (enviado ao professor)" />}
              <Button size="sm" variant={p.suspended_at ? "secondary" : "danger"}>{p.suspended_at ? "Reativar conta" : "Suspender conta"}</Button>
            </form>
            <form action={setRole} className="mt-4 flex gap-2">
              <input type="hidden" name="id" value={id} />
              <Select name="role" defaultValue={p.role} className="h-9"><option value="teacher">Professor</option><option value="editor">Editor</option><option value="reviewer">Revisor pedagógico</option><option value="admin">Administrador</option></Select>
              <Button size="sm" variant="secondary">Alterar papel</Button>
            </form>
          </Section>
        )}
      </div>
    </>
  );
}
