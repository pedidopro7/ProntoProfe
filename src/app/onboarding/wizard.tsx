"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { completeOnboarding } from "./actions";
import { Check } from "lucide-react";

type Net = { id: string; name: string; short_name: string; is_commercially_available: boolean };
type G = { id: string; name: string; network_id: string };

/** Tudo em uma tela: nome (já preenchido), ano e aceite. A rede só aparece como escolha quando houver mais de uma. */
export function OnboardingWizard({ defaultName, networks, grades, docIds }: { defaultName: string; networks: Net[]; grades: G[]; docIds: string[] }) {
  const available = networks.filter((n) => n.is_commercially_available);
  const [name, setName] = useState(defaultName);
  const [networkId, setNetworkId] = useState(available[0]?.id ?? "");
  const [dual, setDual] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [accept, setAccept] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const netGrades = grades.filter((g) => g.network_id === networkId);

  function toggleGrade(id: string) {
    setError(undefined);
    setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : !dual ? [id] : s.length < 2 ? [...s, id] : [s[1], id]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // diz o que falta em vez de deixar o botão apagado sem explicação
    if (name.trim().length < 2) return setError("Escreva o seu nome.");
    if (!networkId) return setError("Escolha a sua rede de ensino.");
    if (!selected.length) return setError("Escolha o ano em que você dá aula.");
    if (!accept) return setError("Para continuar, aceite os Termos de Uso e a Política de Privacidade.");
    setError(undefined);
    start(async () => {
      const r = await completeOnboarding({ name, networkId, gradeIds: selected, dual: dual && selected.length === 2, docIds, marketing });
      if (r?.error) setError(r.error);
    });
  }

  return (
    <Card className="p-5 sm:p-8">
      <form onSubmit={submit} noValidate className="space-y-7">
        <div><h1 className="text-2xl font-black text-navy">Que bom ter você aqui!</h1><p className="mt-1 text-muted">Conte qual é a sua turma e já pode começar.</p></div>

        <Field label="Seu nome"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>

        {available.length > 1 && (
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-semibold text-navy">Sua rede de ensino</legend>
            {available.map((n) => (
              <button key={n.id} type="button" onClick={() => { setNetworkId(n.id); setSelected([]); }} aria-pressed={networkId === n.id}
                className={cn("flex w-full items-center justify-between rounded-xl border-2 p-4 text-left transition", networkId === n.id ? "border-orange bg-orange-soft" : "border-line hover:border-navy-100")}>
                <span><span className="block font-bold text-navy">{n.short_name}</span><span className="text-sm text-muted">{n.name}</span></span>
                {networkId === n.id && <Check className="h-5 w-5 text-orange-700" />}
              </button>
            ))}
          </fieldset>
        )}

        <fieldset>
          <legend className="text-sm font-semibold text-navy">Em qual ano você dá aula?</legend>
          {available.length === 1 && <p className="mt-0.5 text-sm text-muted">Materiais para a {available[0].name} ({available[0].short_name}). Outras redes em breve.</p>}
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {netGrades.map((g) => {
              const on = selected.includes(g.id);
              return (
                <button key={g.id} type="button" onClick={() => toggleGrade(g.id)} aria-pressed={on}
                  className={cn("h-16 rounded-xl border-2 font-display text-lg font-extrabold text-navy transition", on ? "border-orange bg-orange-soft" : "border-line hover:border-navy-100")}>
                  {g.name}
                </button>
              );
            })}
          </div>
          <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 text-[15px]">
            <input type="checkbox" checked={dual} onChange={(e) => { setDual(e.target.checked); if (!e.target.checked) setSelected((s) => s.slice(0, 1)); }} className="mt-0.5 h-5 w-5 shrink-0 accent-[#FF7A00]" />
            <span><span className="font-semibold text-navy">Tenho acúmulo de cargo</span><span className="block text-sm text-muted">{dual ? "Escolha até dois anos." : "Marque se você dá aula em dois anos diferentes."}</span></span>
          </label>
        </fieldset>

        <div className="space-y-3 border-t border-line pt-5">
          <label className="flex min-h-11 cursor-pointer gap-3 text-sm text-muted">
            <input type="checkbox" checked={accept} onChange={(e) => { setAccept(e.target.checked); setError(undefined); }} className="mt-0.5 h-5 w-5 shrink-0 accent-[#FF7A00]" />
            <span>Aceito os <Link href="/termos" target="_blank" className="font-semibold text-navy underline">Termos de Uso</Link> e a <Link href="/privacidade" target="_blank" className="font-semibold text-navy underline">Política de Privacidade</Link>.</span>
          </label>
          <label className="flex min-h-11 cursor-pointer gap-3 text-sm text-muted">
            <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#FF7A00]" />
            <span>Quero receber novidades e dicas por e-mail (opcional).</span>
          </label>
          <p className="text-sm text-muted">A assinatura é individual. Durante o ano letivo, a troca de ano é pedida no seu perfil.</p>
          {error && <Alert tone="error">{error}</Alert>}
          <Button size="lg" className="w-full" disabled={pending}>{pending ? "Preparando..." : "Começar a usar"}</Button>
        </div>
      </form>
    </Card>
  );
}
