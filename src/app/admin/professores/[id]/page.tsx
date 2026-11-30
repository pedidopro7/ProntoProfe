import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Badge, Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { setSuspension, setRole } from "../../actions";
import { brl, dateBR } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireStaff();
  const { supabase } = ctx;
  const { data: p } = await supabase.from("profiles").select("*, network:networks(short_name)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: grades }, { data: reqs }, { data: subs }, { data: pays }, { data: dls }, { data: alerts }, { data: devices }] = await Promise.all([
    supabase.from("teacher_grades").select("active,granted_at,revoked_at,source,slot,grade:grades(name)").eq("user_id", id).order("granted_at", { ascending: false }),
    supabase.from("grade_change_requests").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("subscriptions").select("*, plan:plans(name)").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("payments").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("downloads").select("code,created_at,file_role,material:materials(title)").eq("user_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("abuse_alerts").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("user_devices").select("*").eq("user_id", id).order("last_seen_at", { ascending: false }),
  ]);
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <Card className="p-5"><p className="mb-3 font-extrabold text-navy">{title}</p><div className="text-sm">{children}</div></Card>;
  return (
    <>
      <Link href="/admin/professores" className="mb-3 inline-block text-sm font-semibold text-muted">← Professores</Link>
      <PageHeader title={p.full_name ?? "(sem nome)"} subtitle={<>Licença <b>{p.license_code}</b> · {p.network?.short_name ?? "—"} · cadastro {dateBR(p.created_at)} {p.suspended_at && <Badge tone="red">Suspenso: {p.suspension_reason}</Badge>}</>} />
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
