"use client";
import { useActionState, useState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { startCheckout } from "@/app/app/assinatura/actions";
import { brl } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CheckCircle2 } from "lucide-react";

type P = { id: string; name: string; description: string | null; price_cents: number; interval: string; max_grades: number; features: string[] };

export function CheckoutForm({ plans, gradesCount }: { plans: P[]; gradesCount: number }) {
  const [state, action, pending] = useActionState(startCheckout, undefined);
  const eligible = plans.filter((p) => p.max_grades >= gradesCount);
  const [planId, setPlanId] = useState(eligible[0]?.id);
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {plans.map((p) => {
          const ok = p.max_grades >= gradesCount;
          return (
            <label key={p.id} className={cn("cursor-pointer rounded-2xl border-2 p-5 transition", planId === p.id ? "border-orange bg-orange-soft/60" : "border-line", !ok && "cursor-not-allowed opacity-50")}>
              <input type="radio" name="plan_id" value={p.id} checked={planId === p.id} disabled={!ok} onChange={() => setPlanId(p.id)} className="sr-only" />
              <p className="font-extrabold text-navy">{p.name}</p>
              <p className="text-sm text-muted">{p.description}</p>
              <p className="mt-3 font-display text-2xl font-black text-navy">{brl(p.price_cents)}<span className="text-sm font-semibold text-muted">/{p.interval === "yearly" ? "ano" : "mês"}</span></p>
              <ul className="mt-3 space-y-1 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-orange" />{f}</li>)}</ul>
              {!ok && <p className="mt-2 text-xs font-semibold text-muted">Indisponível para dois anos escolares.</p>}
            </label>
          );
        })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="CPF do titular" hint="Exigido pelo gateway para emitir a cobrança. Não armazenamos o CPF."><Input name="cpf" inputMode="numeric" autoComplete="off" required placeholder="000.000.000-00" /></Field>
        <Field label="Cupom (opcional)"><Input name="coupon" className="uppercase" /></Field>
      </div>
      <p className="text-sm text-muted">Você será direcionado(a) à página segura do gateway para pagar com <b>Pix, boleto ou cartão</b>. A renovação é automática e você pode cancelar quando quiser.</p>
      {state?.error && <Alert tone="error">{state.error}</Alert>}{state?.ok && <Alert tone="success">{state.ok}</Alert>}
      <Button size="lg" disabled={pending || !planId}>{pending ? "Preparando pagamento..." : "Continuar para pagamento"}</Button>
    </form>
  );
}
