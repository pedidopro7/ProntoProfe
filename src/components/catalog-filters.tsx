"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Select } from "@/components/ui";

type Opt = readonly [string, string];
/** Filtros que valem na hora: digitar ou escolher já atualiza a lista (sem botão "Filtrar"). */
export function CatalogFilters({ basePath, params, selects }: {
  basePath: string; params: Record<string, string | undefined>; selects: { name: string; label: string; all: string; options: Opt[] }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.q ?? "");
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // "Limpar filtros" ou voltar no navegador: acompanha o endereço, sem atrapalhar quem está digitando
  useEffect(() => { if (document.activeElement !== input.current) setQ(params.q ?? ""); }, [params.q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (patch: Record<string, string>) => {
    clearTimeout(timer.current);
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...params, q, ...patch, pagina: "" })) if (v) p.set(k, v);
    start(() => router.replace(`${basePath}${p.size ? `?${p}` : ""}`, { scroll: false }));
  };
  const type = (v: string) => { setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => go({ q: v.trim() }), 500); };

  return (
    <form action={basePath} role="search" onSubmit={(e) => { e.preventDefault(); go({ q: q.trim() }); input.current?.blur(); }} className="mb-4 flex flex-wrap gap-2">
      {["ano", "disciplina", "letra"].map((k) => params[k] && <input key={k} type="hidden" name={k} value={params[k]} />)}
      <label className="flex h-12 min-w-0 flex-[1_1_100%] items-center gap-2 rounded-xl border border-line bg-white pl-3.5 focus-within:border-navy-200 focus-within:ring-4 focus-within:ring-navy-50 sm:flex-[1_1_16rem]">
        {pending ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-orange-700" aria-label="Atualizando a lista" /> : <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden />}
        <input ref={input} name="q" value={q} onChange={(e) => type(e.target.value)} enterKeyHint="search" autoComplete="off" placeholder="Buscar: frações, fábula, água…" aria-label="Buscar por tema ou conteúdo"
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted/80" />
        {q && <button type="button" onClick={() => { setQ(""); go({ q: "" }); input.current?.focus(); }} className="grid h-11 w-11 shrink-0 place-items-center text-muted hover:text-navy" aria-label="Limpar busca"><X className="h-4 w-4" /></button>}
      </label>
      {selects.map((s) => (
        <Select key={s.name} name={s.name} value={params[s.name] ?? ""} onChange={(e) => go({ [s.name]: e.target.value })} aria-label={s.label} className="h-12 flex-1 sm:w-48 sm:flex-none">
          <option value="">{s.all}</option>
          {s.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      ))}
    </form>
  );
}
