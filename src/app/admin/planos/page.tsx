import { requireAdmin } from "@/lib/session";
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { savePlan, saveCoupon } from "../actions";
import { brl, dateBR } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase } = await requireAdmin();
  const [{ data: plans }, { data: coupons }] = await Promise.all([supabase.from("plans").select("*").order("sort_order"), supabase.from("coupons").select("*").order("created_at", { ascending: false })]);
  const PlanForm = ({ p }: { p?: Record<string, unknown> }) => (
    <form action={savePlan} className="grid gap-3 sm:grid-cols-4">
      {p && <input type="hidden" name="id" value={String(p.id)} />}
      {!p && <Field label="Slug"><Input name="slug" required /></Field>}
      <Field label="Nome"><Input name="name" defaultValue={String(p?.name ?? "")} required /></Field>
      <Field label="Preço (R$)"><Input name="price" defaultValue={p ? (Number(p.price_cents) / 100).toFixed(2) : ""} required /></Field>
      <Field label="Ciclo"><Select name="interval" defaultValue={String(p?.interval ?? "monthly")}><option value="monthly">Mensal</option><option value="yearly">Anual</option></Select></Field>
      <Field label="Anos escolares"><Select name="max_grades" defaultValue={String(p?.max_grades ?? 1)}><option value="1">1</option><option value="2">2 (acúmulo)</option></Select></Field>
      <Field label="Adicional acúmulo (R$)"><Input name="addon" defaultValue={p ? (Number(p.dual_position_addon_cents) / 100).toFixed(2) : "0"} /></Field>
      <Field label="Dias de teste"><Input name="trial_days" type="number" defaultValue={String(p?.trial_days ?? 0)} /></Field>
      <Field label="Ordem"><Input name="sort_order" type="number" defaultValue={String(p?.sort_order ?? 0)} /></Field>
      <Field label="Descrição" className="sm:col-span-2"><Input name="description" defaultValue={String(p?.description ?? "")} /></Field>
      <Field label="Benefícios (um por linha)" className="sm:col-span-2"><Textarea name="features" defaultValue={((p?.features as string[]) ?? []).join("\n")} className="min-h-20" /></Field>
      <div className="flex items-center gap-4 text-sm sm:col-span-4">
        <label className="flex gap-2"><input type="checkbox" name="is_active" defaultChecked={p ? Boolean(p.is_active) : true} />Ativo</label>
        <label className="flex gap-2"><input type="checkbox" name="is_public" defaultChecked={p ? Boolean(p.is_public) : true} />Público</label>
        <Button size="sm">{p ? "Salvar" : "Criar plano"}</Button>
      </div>
    </form>
  );
  return (
    <>
      <PageHeader title="Planos e cupons" subtitle="Preços e condições são configuráveis — nada fixo no código. Alterações não afetam assinaturas já criadas no gateway." />
      {erro && <div className="mb-4"><Alert tone="error">{erro.slice(0, 200)}</Alert></div>}
      <div className="space-y-4">
        {(plans ?? []).map((p) => <Card key={p.id} className="p-5"><p className="mb-3 font-extrabold text-navy">{p.name} · {brl(p.price_cents)} {!p.is_active && <Badge tone="gray">inativo</Badge>}</p><PlanForm p={p} /></Card>)}
        <Card className="p-5"><p className="mb-3 font-extrabold text-navy">Novo plano</p><PlanForm /></Card>
      </div>
      <h2 className="mb-3 mt-10 text-xl font-extrabold text-navy">Cupons</h2>
      <Card className="p-5">
        <form action={saveCoupon} className="grid gap-3 sm:grid-cols-4">
          <Field label="Código"><Input name="code" required className="uppercase" /></Field>
          <Field label="% de desconto"><Input name="percent_off" type="number" step="0.01" /></Field>
          <Field label="ou valor (R$)"><Input name="amount_off" /></Field>
          <Field label="Válido até"><Input name="valid_until" type="date" /></Field>
          <Field label="Pagamentos com desconto" hint="Vazio = sempre. Com número, o cupom vale só no Pix."><Input name="duration_cycles" type="number" min={1} /></Field>
          <Field label="Limite de usos"><Input name="max_redemptions" type="number" min={1} /></Field>
          <Field label="Usos por professor" hint="Vazio = sem limite"><Input name="max_per_user" type="number" min={1} defaultValue={1} /></Field>
          <Field label="Descrição" className="sm:col-span-2"><Input name="description" /></Field>
          <fieldset className="sm:col-span-4"><legend className="text-sm font-semibold text-navy">Planos (nenhum marcado = todos)</legend>
            <div className="mt-1 flex flex-wrap gap-4 text-sm">{(plans ?? []).filter((p) => p.is_active && p.is_public).map((p) => <label key={p.id} className="flex items-center gap-2"><input type="checkbox" name="plan_ids" value={p.id} />{p.name}</label>)}</div></fieldset>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked />Ativo</label>
          <Button size="sm">Salvar cupom</Button>
        </form>
        <ul className="mt-4 divide-y divide-line text-sm">{(coupons ?? []).map((c) => <li key={c.id} className="flex justify-between py-2"><span><b className="font-mono">{c.code}</b> · {c.percent_off ? `${c.percent_off}%` : c.amount_off_cents ? brl(c.amount_off_cents) : "—"} · usos {c.redemptions}{c.max_redemptions ? `/${c.max_redemptions}` : ""}</span><span>{c.is_active ? <Badge tone="green">ativo</Badge> : <Badge tone="gray">inativo</Badge>} {c.valid_until && `até ${dateBR(c.valid_until)}`}</span></li>)}</ul>
      </Card>
    </>
  );
}
