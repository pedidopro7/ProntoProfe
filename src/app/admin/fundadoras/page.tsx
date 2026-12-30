import { requireAdmin } from "@/lib/session";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select } from "@/components/ui";
import { brl, dateBR, todaySP } from "@/lib/format";
import { siteUrl } from "@/lib/billing";
import { SITUACAO, mensagemConvite } from "@/lib/fundadoras";
import { cancelar, registrar, tentarLiberar } from "./actions";

export const metadata = { title: "Fundadoras" };
type Cfg = { seats: number; starts_on: string; ends_on: string; price_pix_cents: number; price_card_cents: number; early_access: boolean };
type Row = { id: string; name: string; email: string; whatsapp: string; grade_id: string | null; method: string; amount_cents: number; paid_on: string; notes: string | null; user_id: string | null; activated_at: string | null; canceled_at: string | null; cancel_reason: string | null };
const dia = (d: string) => d.split("-").reverse().join("/"); // data pura, sem fuso

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const [{ data: rows, error }, { data: cfgRow }, { data: grades }] = await Promise.all([
    supabase.from("founders").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("app_settings").select("value").eq("key", "founders").single(),
    supabase.from("grades").select("id,name").eq("is_active", true).order("position"),
  ]);
  if (error || !cfgRow) throw new Error("Não foi possível carregar as fundadoras.");
  const cfg = cfgRow.value as Cfg;
  const list = (rows ?? []) as Row[];
  const vivas = list.filter((r) => !r.canceled_at);
  const gradeName = new Map((grades ?? []).map((g) => [g.id, g.name]));
  const options = <><option value="">Ano escolar (a professora escolhe)</option>{(grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</>;
  return (
    <>
      <PageHeader title="Fundadoras" subtitle={`Acesso de ${dia(cfg.starts_on)} a ${dia(cfg.ends_on)} · um ano escolar`} />
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro}</Alert></div>}
      {sp.ok && <div className="mb-4"><Alert tone={sp.ok === "has_subscription" || sp.ok === "two_grades" ? "warn" : "success"}>{sp.ok === "cancelada" ? "Vaga cancelada e acesso retirado. A devolução do dinheiro é feita por você, fora do sistema." : SITUACAO[sp.ok] ?? "Salvo."}</Alert></div>}
      <p className="mb-4 text-sm text-muted"><b className="text-navy">{vivas.length} de {cfg.seats} vagas</b> · {vivas.filter((r) => r.activated_at).length} liberadas · {vivas.filter((r) => !r.activated_at).length} aguardando. <a className="font-semibold text-navy underline" href="/api/admin/exportar?tipo=fundadoras">Exportar CSV</a></p>

      {vivas.length >= cfg.seats ? <div className="mb-5"><Alert tone="warn">As {cfg.seats} vagas esgotaram. Lembre de tirar a página /fundadoras do ar.</Alert></div> : (
        <Card className="mb-5 p-5">
          <p className="mb-1 font-extrabold text-navy">Registrar compra</p>
          <p className="mb-4 text-xs text-muted">Registre só depois de receber o pagamento. O sistema não cobra nada aqui.</p>
          <form action={registrar} className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome"><Input name="name" required minLength={2} maxLength={80} /></Field>
            <Field label="E-mail da conta"><Input name="email" type="email" required maxLength={254} /></Field>
            <Field label="WhatsApp com DDD"><Input name="whatsapp" type="tel" required placeholder="(11) 90000-0000" /></Field>
            <Field label="Ano escolar"><Select name="grade" defaultValue="">{options}</Select></Field>
            <Field label="Pagamento"><Select name="method" defaultValue="pix"><option value="pix">Pix — {brl(cfg.price_pix_cents)}</option><option value="card">Cartão — {brl(cfg.price_card_cents)}</option></Select></Field>
            <Field label="Recebido em"><Input name="paid_on" type="date" required defaultValue={todaySP()} max={todaySP()} /></Field>
            <Field label="Observação (opcional)" className="sm:col-span-2"><Input name="notes" maxLength={500} /></Field>
            <div className="sm:col-span-2"><Button>Registrar vaga</Button></div>
          </form>
        </Card>
      )}

      {list.length ? <div className="space-y-3">{list.map((r) => (
        <Card key={r.id} className="p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <b className="text-navy">{r.name}</b> <Badge tone={r.canceled_at ? "gray" : r.activated_at ? "green" : "orange"}>{r.canceled_at ? "Cancelada" : r.activated_at ? "Liberada" : "Aguardando conta"}</Badge>
              <p>{r.grade_id ? gradeName.get(r.grade_id) : "Ano a escolher"} · {brl(r.amount_cents)} no {r.method === "pix" ? "Pix" : "cartão"} · pago em {dia(r.paid_on)}</p>
              <p className="break-all text-xs text-muted">{r.whatsapp} · {r.email}{r.activated_at && ` · liberada em ${dateBR(r.activated_at)}`}</p>
              {r.notes && <p className="mt-1 break-words text-xs">{r.notes}</p>}
              {r.cancel_reason && <p className="mt-1 break-words text-xs">Motivo: {r.cancel_reason}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {r.user_id && <a className="font-semibold text-navy underline" href={`/admin/professores/${r.user_id}`}>Ver conta</a>}
              {!r.canceled_at && !r.activated_at && <a className="font-semibold text-navy underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/55${r.whatsapp}?text=${encodeURIComponent(mensagemConvite(r.name, r.email, siteUrl(), dia(cfg.starts_on)))}`}>Enviar convite no WhatsApp</a>}
            </div>
          </div>
          {!r.canceled_at && <div className="mt-3 flex flex-wrap gap-5 border-t border-line pt-3">
            {!r.activated_at && <details><summary className="cursor-pointer text-xs text-muted">Corrigir ou liberar agora</summary>
              <form action={tentarLiberar} className="mt-2 grid gap-2"><input type="hidden" name="id" value={r.id} /><Input name="email" type="email" required defaultValue={r.email} aria-label="E-mail da conta" /><Select name="grade" defaultValue={r.grade_id ?? ""} aria-label="Ano escolar">{options}</Select><Button size="sm">Salvar e tentar liberar</Button></form></details>}
            <details><summary className="cursor-pointer text-xs text-muted">Cancelar vaga</summary>
              <form action={cancelar} className="mt-2 grid gap-2"><input type="hidden" name="id" value={r.id} /><Input name="reason" required minLength={3} maxLength={300} placeholder="Motivo (ex.: desistência em 7 dias)" aria-label="Motivo" /><Button size="sm" variant="danger">Cancelar e retirar acesso</Button></form></details>
          </div>}
        </Card>))}</div> : <EmptyState title="Nenhuma fundadora registrada ainda" />}
    </>
  );
}
