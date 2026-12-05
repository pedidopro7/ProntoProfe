import { requireAdmin } from "@/lib/session";
import { Alert, Button, Card, PageHeader, Textarea } from "@/components/ui";
import { saveSetting } from "../actions";
import { mpConfigured, mpEnv } from "@/lib/mercadopago";
import { hasServiceRole } from "@/lib/supabase/admin";

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("app_settings").select("*").order("key");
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
      <div className="space-y-4">{(data ?? []).map((s) => (
        <Card key={s.key} className="p-5"><p className="font-bold text-navy">{s.key}</p><p className="text-xs text-muted">{s.description}</p>
          <form action={saveSetting} className="mt-2 space-y-2"><input type="hidden" name="key" value={s.key} /><Textarea name="value" defaultValue={JSON.stringify(s.value, null, 2)} className="min-h-24 font-mono text-xs" /><Button size="sm" variant="secondary">Salvar</Button></form>
        </Card>))}</div>
    </>
  );
}
