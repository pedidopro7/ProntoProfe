"use client";
import { useState } from "react";
import { Alert, Button, Disclosure, Input } from "@/components/ui";
import { useKeepForm } from "@/components/ui/client";
import { startCheckout } from "@/app/app/assinatura/actions";
import { brl } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CheckCircle2, CreditCard, QrCode } from "lucide-react";

type P = { id: string; name: string; description: string | null; price_cents: number; interval: string; max_grades: number; features: string[] };

export function CheckoutForm({ plans, gradesCount }: { plans: P[]; gradesCount: number }) {
  const { state, pending, form } = useKeepForm(startCheckout);
  const eligible = plans.filter((p) => p.max_grades >= gradesCount);
  const [planId, setPlanId] = useState(eligible[0]?.id);
  const [method, setMethod] = useState<"card" | "pix">("card");
  return (
    <form {...form} className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {plans.map((p) => {
          const ok = p.max_grades >= gradesCount;
          return (
            <label key={p.id} className={cn("cursor-pointer rounded-2xl border-2 p-5 transition has-focus-visible:ring-4 has-focus-visible:ring-orange/40", planId === p.id ? "border-orange bg-orange-soft/60" : "border-line", !ok && "cursor-not-allowed opacity-50")}>
              <input type="radio" name="plan_id" value={p.id} checked={planId === p.id} disabled={!ok} onChange={() => setPlanId(p.id)} className="sr-only" />
              <p className="font-extrabold text-navy">{p.name}</p>
              <p className="text-sm text-muted">{p.description}</p>
              <p className="mt-3 font-display text-2xl font-black text-navy">{brl(p.price_cents)}<span className="text-sm font-semibold text-muted">/{p.interval === "yearly" ? "ano" : "mês"}</span></p>
              <ul className="mt-3 space-y-1 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-orange-700" />{f}</li>)}</ul>
              {!ok && <p className="mt-2 text-xs font-semibold text-muted">Indisponível para dois anos escolares.</p>}
            </label>
          );
        })}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-navy">Forma de pagamento</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["card", "Cartão de crédito", "Renovação automática todo mês. Cancele quando quiser.", CreditCard], ["pix", "Pix", "Você paga a cada mês pelo link que aparece no seu painel.", QrCode]] as const).map(([v, l, d, Icon]) => (
            <label key={v} className={cn("flex cursor-pointer gap-3 rounded-2xl border-2 p-4 has-focus-visible:ring-4 has-focus-visible:ring-orange/40", method === v ? "border-orange bg-orange-soft/60" : "border-line")}>
              <input type="radio" name="method" value={v} checked={method === v} onChange={() => setMethod(v)} className="sr-only" />
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-orange-700" />
              <span><span className="block font-bold text-navy">{l}</span><span className="text-sm text-muted">{d}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <Disclosure title="Tenho um cupom"><Input name="coupon" aria-label="Código do cupom" placeholder="Digite o código" autoCapitalize="characters" autoComplete="off" className="uppercase placeholder:normal-case" /></Disclosure>
      <p className="text-sm text-muted">O pagamento é feito no ambiente seguro do <b>Mercado Pago</b>. O ProntoProfe não recebe nem armazena dados do seu cartão.</p>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button size="lg" className="w-full sm:w-auto" disabled={pending || !planId}>{pending ? "Abrindo o Mercado Pago..." : method === "card" ? "Assinar com cartão" : "Gerar Pix"}</Button>
    </form>
  );
}
