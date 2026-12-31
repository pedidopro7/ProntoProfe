import { requireAdmin } from "@/lib/session";
import { Alert, Button, Card, Input, PageHeader, Textarea } from "@/components/ui";
import { saveAccess, saveActivityRules, saveSetting } from "../actions";
import { PreviewBatch } from "@/components/admin/preview-batch";
import { mpConfigured, mpEnv } from "@/lib/mercadopago";
import { hasServiceRole } from "@/lib/supabase/admin";

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const [{ data }, { count: noMark }] = await Promise.all([
    supabase.from("app_settings").select("*").order("key"),
    supabase.from("materials").select("id", { count: "exact", head: true }).like("cover_url", "%/material-covers/%"),
  ]);
  const setting = (k: string) => (data ?? []).find((x) => x.key === k)?.value ?? {};
  const checks: [string, boolean, string][] = [
    ["Chave de serviço do Supabase (servidor)", hasServiceRole(), "Necessária para webhooks, storage privado, exclusão de conta e cron."],
    ["Mercado Pago", mpConfigured(), mpConfigured() ? (mpEnv() === "sandbox" ? "Homologação (credenciais de teste)" : "PRODUÇÃO — cobrança real só com billing.charge_real_payments = true") : "Defina MP_ACCESS_TOKEN e MP_ENV"],
    ["Assinatura secreta do webhook Mercado Pago", Boolean(process.env.MP_WEBHOOK_SECRET), "Defina MP_WEBHOOK_SECRET"],
    ["Segredo da aplicação", Boolean(process.env.APP_SECRET), "Defina APP_SECRET"],
    ["Segredo do cron", Boolean(process.env.CRON_SECRET), "Defina CRON_SECRET"],
    ["E-mail transacional (Resend)", Boolean(process.env.RESEND_API_KEY), "Opcional; Supabase Auth envia e-mails de conta"],
  ];
  return (
    <>
      <PageHeader title="Configurações" />
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro}</Alert></div>}
      <Card className="mb-5 p-5"><p className="mb-3 font-extrabold text-navy">Integrações</p>
        <ul className="space-y-2 text-sm">{checks.map(([l, ok, h]) => <li key={l} className="flex justify-between gap-3"><span>{l}<span className="block text-xs text-muted">{h}</span></span><span className={ok ? "font-bold text-emerald-700" : "font-bold text-orange-700"}>{ok ? "Configurado" : "Pendente"}</span></li>)}</ul>
      </Card>
      <Card id="atividades" className="mb-5 scroll-mt-6 p-5">
        <p className="font-extrabold text-navy">Atividades por professor</p>
        <p className="mt-1 max-w-2xl text-sm text-muted">Conta só atividade diferente. Baixar a mesma de novo, em cor, preto e branco, para colorir, em letra maiúscula ou o guia não conta. O que já foi baixado continua livre nos meses seguintes. Vale também para as fundadoras. A equipe não tem limite. Se mudar o número, o texto da página /fundadoras também precisa mudar.</p>
        {sp.ok === "atividades" && <div className="mt-3"><Alert tone="success">Regras salvas. Já estão valendo.</Alert></div>}
        <form action={saveActivityRules} className="mt-4 flex flex-wrap items-end gap-4">
          <label className="block text-sm font-semibold text-navy">Atividades diferentes por mês<Input name="activities_per_month" type="number" min={0} max={1000} defaultValue={setting("downloads").activities_per_month ?? ""} placeholder="sem limite" className="mt-1 max-w-40" /></label>
          <label className="block text-sm font-semibold text-navy">Mostrar datas comemorativas quantos dias antes<Input name="days_before" type="number" min={1} max={120} required defaultValue={setting("holidays").days_before ?? 25} className="mt-1 max-w-40" /></label>
          <Button size="sm">Salvar</Button>
        </form>
      </Card>
      <Card id="previas" className="mb-5 scroll-mt-6 p-5">
        <p className="font-extrabold text-navy">Marca d&apos;água nas prévias</p>
        <p className="mb-4 mt-1 max-w-2xl text-sm text-muted">Folhas novas já recebem a marca no envio. O PDF que o professor baixa não muda.</p>
        <PreviewBatch pending={noMark ?? 0} />
      </Card>
      <AccessCard value={(data ?? []).find((x) => x.key === "access")?.value} saved={sp.ok === "acesso"} />
      <div className="space-y-4">{(data ?? []).filter((x) => !["access", "holidays"].includes(x.key)).map((s) => (
        <Card key={s.key} className="p-5"><p className="font-bold text-navy">{s.key}</p><p className="text-xs text-muted">{s.description}</p>
          <form action={saveSetting} className="mt-2 space-y-2"><input type="hidden" name="key" value={s.key} /><Textarea name="value" defaultValue={JSON.stringify(s.value, null, 2)} className="min-h-24 font-mono text-xs" /><Button size="sm" variant="secondary">Salvar</Button></form>
        </Card>))}</div>
    </>
  );
}

type Access = { planner?: { free_per_month?: number | null; week_builder_free?: boolean }; reports?: { free_per_month?: number | null; class_batch_free?: boolean }; calendar?: { personal_events_free?: boolean } };

/** Gratuito × assinante: a regra é aplicada no banco (feature_gate). Assinantes e equipe não têm limites. */
function AccessCard({ value, saved }: { value?: Access; saved: boolean }) {
  const v = value ?? {};
  const check = (name: string, label: string, on?: boolean) => (
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={on ?? true} className="h-4 w-4 accent-[#FF7A00]" />{label}</label>
  );
  const limit = (name: string, label: string, n?: number | null) => (
    <label className="block text-sm font-semibold text-navy">{label}
      <Input name={name} type="number" min={0} max={1000} defaultValue={n ?? ""} placeholder="sem limite" className="mt-1 max-w-32" />
    </label>
  );
  return (
    <Card id="acesso" className="mb-5 scroll-mt-6 p-5">
      <p className="font-extrabold text-navy">Gratuito × assinante</p>
      <p className="text-xs text-muted">Vale para contas sem assinatura ativa. Assinantes e equipe usam estas ferramentas sem limite. Os limites contam o que foi criado no mês (horário de Brasília); o que o professor já criou continua acessível. O acervo completo é sempre exclusivo de assinantes (amostras grátis à parte).</p>
      {saved && <div className="mt-3"><Alert tone="success">Regras de acesso salvas.</Alert></div>}
      <form action={saveAccess} className="mt-4 grid gap-5 sm:grid-cols-3">
        <fieldset className="space-y-2"><legend className="mb-1 text-sm font-bold text-navy">Planejador</legend>
          {limit("planner_limit", "Planejamentos por mês", v.planner?.free_per_month)}
          {check("week_builder_free", "Semana em 1 clique liberada", v.planner?.week_builder_free)}
        </fieldset>
        <fieldset className="space-y-2"><legend className="mb-1 text-sm font-bold text-navy">Relatórios</legend>
          {limit("reports_limit", "Relatórios por mês", v.reports?.free_per_month)}
          {check("class_batch_free", "Relatórios da turma em lote liberados", v.reports?.class_batch_free)}
        </fieldset>
        <fieldset className="space-y-2"><legend className="mb-1 text-sm font-bold text-navy">Calendário</legend>
          <p className="text-sm text-muted">Datas pedagógicas: sempre gratuitas.</p>
          {check("personal_events_free", "Compromissos pessoais liberados", v.calendar?.personal_events_free)}
        </fieldset>
        <div className="sm:col-span-3"><Button size="sm">Salvar regras de acesso</Button></div>
      </form>
    </Card>
  );
}
