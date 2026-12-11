import { Lock, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import type { Gate } from "@/lib/access";

/** Uso da conta gratuita no mês (some para assinantes ou quando não há limite). */
export function FreeLimitNotice({ g, noun }: { g: Gate; noun: string }) {
  if (g.subscriber || g.limit == null) return null;
  const left = Math.max(0, g.limit - (g.used ?? 0));
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-orange-100 bg-orange-soft/40 px-4 py-3 text-sm">
      <Sparkles className="h-4 w-4 shrink-0 text-orange" />
      <p className="text-navy">
        {g.limit === 0
          ? <>Criar {noun} é um recurso para assinantes.</>
          : <>Conta gratuita: <strong>{g.used ?? 0} de {g.limit}</strong> {noun} criados este mês{left === 0 ? " — limite atingido." : "."}</>}
        <span className="text-muted"> Os que você já fez continuam disponíveis.</span>
      </p>
      <ButtonLink href="/app/assinatura" size="sm" className="ml-auto">Assinar</ButtonLink>
    </div>
  );
}

/** Recurso exclusivo de assinantes, no lugar do formulário. */
export function LockedFeature({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-canvas p-5 sm:flex-row sm:items-center">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy text-white"><Lock className="h-5 w-5" /></span>
      <div className="flex-1"><p className="font-bold text-navy">{title}</p><p className="text-sm text-muted">{text}</p></div>
      <ButtonLink href="/app/assinatura" size="sm">Conhecer os planos</ButtonLink>
    </div>
  );
}
