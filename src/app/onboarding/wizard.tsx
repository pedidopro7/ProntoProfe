"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { completeOnboarding } from "./actions";
import { Check } from "lucide-react";

type Net = { id: string; name: string; short_name: string; is_commercially_available: boolean };
type G = { id: string; name: string; network_id: string };

export function OnboardingWizard({ defaultName, networks, grades, docIds }: { defaultName: string; networks: Net[]; grades: G[]; docIds: string[] }) {
  const available = networks.filter((n) => n.is_commercially_available);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(defaultName);
  const [networkId, setNetworkId] = useState(available[0]?.id ?? "");
  const [dual, setDual] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [accept, setAccept] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const netGrades = grades.filter((g) => g.network_id === networkId);
  const max = dual ? 2 : 1;

  function toggleGrade(id: string) {
    setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : max === 1 ? [id] : s.length < 2 ? [...s, id] : [s[1], id]);
  }

  const steps = ["Você", "Rede", "Ano escolar", "Confirmar"];
  const canNext = [name.trim().length >= 2, !!networkId, selected.length >= 1 && selected.length <= max, accept][step];

  function submit() {
    setError(undefined);
    start(async () => {
      const r = await completeOnboarding({ name, networkId, gradeIds: selected, dual: dual && selected.length === 2, docIds, marketing });
      if (r?.error) setError(r.error);
    });
  }

  return (
    <Card className="p-6 sm:p-8">
      <ol className="mb-8 flex items-center gap-2" aria-label="Etapas">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-1 flex-col gap-1.5">
            <span className={cn("h-1.5 rounded-full", i <= step ? "bg-orange" : "bg-line")} />
            <span className={cn("text-xs font-semibold", i === step ? "text-navy" : "text-muted")}>{s}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="space-y-5 fade-in">
          <div><h1 className="text-2xl font-black text-navy">Que bom ter você aqui!</h1><p className="mt-1 text-muted">Vamos deixar tudo pronto para você em poucos passos.</p></div>
          <Field label="Como você se chama?"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus autoComplete="name" /></Field>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4 fade-in">
          <div><h1 className="text-2xl font-black text-navy">Em qual rede você trabalha?</h1><p className="mt-1 text-muted">Os materiais seguem o currículo da sua rede.</p></div>
          {networks.map((n) => (
            <button key={n.id} type="button" disabled={!n.is_commercially_available} onClick={() => setNetworkId(n.id)}
              className={cn("flex w-full items-center justify-between rounded-xl border-2 p-4 text-left transition",
                networkId === n.id ? "border-orange bg-orange-soft" : "border-line hover:border-navy-100", !n.is_commercially_available && "opacity-50")}>
              <span><span className="block font-bold text-navy">{n.short_name}</span><span className="text-sm text-muted">{n.name}</span></span>
              {networkId === n.id && <Check className="h-5 w-5 text-orange" />}
            </button>
          ))}
          <p className="text-sm text-muted">Outras redes de ensino chegarão em breve.</p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5 fade-in">
          <div><h1 className="text-2xl font-black text-navy">Em qual ano você leciona?</h1><p className="mt-1 text-muted">Você terá acesso a todas as disciplinas do ano escolhido.</p></div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-canvas p-4">
            <input type="checkbox" checked={dual} onChange={(e) => { setDual(e.target.checked); if (!e.target.checked) setSelected((s) => s.slice(0, 1)); }} className="mt-0.5 h-5 w-5 accent-[#FF7A00]" />
            <span><span className="block font-bold text-navy">Tenho acúmulo de cargo</span><span className="text-sm text-muted">Leciono em duas escolas ou dois cargos, em anos diferentes. Poderei escolher até dois anos.</span></span>
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {netGrades.map((g) => {
              const on = selected.includes(g.id);
              return (
                <button key={g.id} type="button" onClick={() => toggleGrade(g.id)} aria-pressed={on}
                  className={cn("h-16 rounded-xl border-2 font-display text-lg font-extrabold transition", on ? "border-orange bg-orange-soft text-navy" : "border-line text-navy hover:border-navy-100")}>
                  {g.name}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-muted">{dual ? "Selecione um ou dois anos." : "Leciona no mesmo ano em duas escolas? Basta escolher um ano — você pode usar os materiais nas duas turmas."}</p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5 fade-in">
          <div><h1 className="text-2xl font-black text-navy">Tudo certo?</h1></div>
          <dl className="divide-y divide-line rounded-xl border border-line text-sm">
            <div className="flex justify-between p-3"><dt className="text-muted">Nome</dt><dd className="font-semibold text-navy">{name}</dd></div>
            <div className="flex justify-between p-3"><dt className="text-muted">Rede</dt><dd className="font-semibold text-navy">{networks.find((n) => n.id === networkId)?.short_name}</dd></div>
            <div className="flex justify-between p-3"><dt className="text-muted">Ano(s)</dt><dd className="font-semibold text-navy">{netGrades.filter((g) => selected.includes(g.id)).map((g) => g.name).join(" e ")}</dd></div>
          </dl>
          <Alert tone="info">Sua assinatura é individual. Durante o ano letivo, mudanças de ano escolar são feitas por solicitação no seu perfil.</Alert>
          <label className="flex gap-3 text-sm text-muted">
            <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#FF7A00]" />
            <span>Aceito os <Link href="/termos" target="_blank" className="font-semibold text-navy underline">Termos de Uso</Link> e a <Link href="/privacidade" target="_blank" className="font-semibold text-navy underline">Política de Privacidade</Link>.</span>
          </label>
          <label className="flex gap-3 text-sm text-muted">
            <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#FF7A00]" />
            <span>Quero receber novidades e dicas por e-mail (opcional).</span>
          </label>
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      )}

      <div className="mt-8 flex justify-between gap-3">
        <Button variant="ghost" type="button" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || pending}>Voltar</Button>
        {step < 3
          ? <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext}>Continuar</Button>
          : <Button type="button" onClick={submit} disabled={!canNext || pending}>{pending ? "Preparando..." : "Começar a usar"}</Button>}
      </div>
    </Card>
  );
}
