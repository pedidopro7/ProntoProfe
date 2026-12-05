"use client";
import { useActionState } from "react";
import { Alert, Button } from "@/components/ui";
import { cancelMySubscription } from "@/app/app/assinatura/actions";

export function CancelSubscription({ card }: { card: boolean }) {
  const [s, action, pending] = useActionState(cancelMySubscription, undefined);
  if (s?.ok) return <Alert tone="success">{s.ok}</Alert>;
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Confirmar o cancelamento da assinatura?")) e.preventDefault(); }} className="space-y-2">
      <p className="text-sm text-muted">{card ? "As próximas cobranças no cartão serão interrompidas no Mercado Pago." : "Não geraremos novas cobranças Pix."} Você mantém o acesso até o fim do período já pago. Sem multa.</p>
      {s?.error && <Alert tone="error">{s.error}</Alert>}
      <Button variant="danger" size="sm" disabled={pending}>{pending ? "Cancelando..." : "Cancelar assinatura"}</Button>
    </form>
  );
}
