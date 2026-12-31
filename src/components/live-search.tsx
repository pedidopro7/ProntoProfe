"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Loader2, Search, X } from "lucide-react";
import { MaterialLine, type MaterialRow } from "@/components/material-card";
import { cn } from "@/lib/cn";

const WAIT = 350; // pausa na digitação antes de pesquisar
const HINT = "Frações, fábula, água…";
const url = (q: string) => `/app/busca${q ? `?q=${encodeURIComponent(q)}` : ""}`;

function Box({ value, onChange, onClear, busy, autoFocus, input, className }: {
  value: string; onChange: (v: string) => void; onClear: () => void; busy: boolean; autoFocus?: boolean; input: React.RefObject<HTMLInputElement | null>; className?: string;
}) {
  return (
    <label className={cn("flex min-w-0 items-center gap-2 rounded-xl border pl-3.5", !value && "pr-3.5", className)}>
      {busy ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-orange-700" aria-hidden /> : <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden />}
      <input ref={input} name="q" value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} maxLength={80} enterKeyHint="search" autoComplete="off" placeholder={HINT} aria-label="Buscar por tema ou conteúdo"
        className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted" />
      {value && <button type="button" onClick={onClear} aria-label="Limpar busca" className="grid h-11 w-11 shrink-0 place-items-center text-muted hover:text-navy"><X className="h-4 w-4" /></button>}
    </label>
  );
}

/** Página Buscar e barra lateral: digitar já atualiza a lista. O endereço acompanha, para voltar e compartilhar. */
export function LiveSearch({ q = "", variant = "page" }: { q?: string; variant?: "page" | "sidebar" }) {
  const router = useRouter();
  const path = usePathname();
  const [value, setValue] = useState(q);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (variant === "page" && document.activeElement !== input.current) setValue(q); }, [q, variant]);
  useEffect(() => () => clearTimeout(timer.current), []);
  // ao sair da busca, a barra lateral volta vazia
  useEffect(() => { if (variant === "sidebar" && path !== "/app/busca" && document.activeElement !== input.current) setValue(""); }, [path, variant]);

  const go = (v: string) => {
    clearTimeout(timer.current);
    const t = v.trim();
    if (t.length === 1 || (!t && path !== "/app/busca")) return;
    // só a entrada na busca cria um passo no "voltar"; cada letra não
    start(() => (path === "/app/busca" ? router.replace : router.push)(url(t), { scroll: false }));
  };
  const type = (v: string) => { setValue(v); clearTimeout(timer.current); timer.current = setTimeout(() => go(v), WAIT); };

  return (
    <form action="/app/busca" role="search" onSubmit={(e) => { e.preventDefault(); go(value); input.current?.blur(); }}>
      <Box value={value} onChange={type} onClear={() => { setValue(""); go(""); input.current?.focus(); }} busy={pending} autoFocus={variant === "page" && !q} input={input}
        className={variant === "page" ? "h-13 border-line bg-white focus-within:border-navy-200 focus-within:ring-4 focus-within:ring-navy-50" : "h-11 border-line bg-canvas focus-within:ring-2 focus-within:ring-orange"} />
    </form>
  );
}

type Item = Pick<MaterialRow, "id" | "title" | "cover_url" | "subject">;

/** Início: os resultados aparecem logo abaixo, sem sair da tela nem fechar o teclado. */
export function QuickSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [res, setRes] = useState<{ q: string; items: Item[]; count: number; error?: boolean }>();
  const input = useRef<HTMLInputElement>(null);
  const q = value.trim();

  useEffect(() => {
    if (q.length < 2) return;
    const stop = new AbortController(); // resposta antiga nunca passa por cima da nova
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/busca?q=${encodeURIComponent(q)}`, { signal: stop.signal });
        if (r.redirected) return location.assign(url(q)); // sessão terminou: o login assume
        if (!r.ok) throw new Error();
        setRes({ q, ...(await r.json()) });
      } catch { if (!stop.signal.aborted) setRes({ q, items: [], count: 0, error: true }); }
    }, WAIT);
    return () => { clearTimeout(t); stop.abort(); };
  }, [q]);

  const open = q.length >= 2;
  const busy = open && res?.q !== q;
  return (
    <div className="mt-2.5 max-w-2xl">
      <form action="/app/busca" role="search" onSubmit={(e) => { e.preventDefault(); if (open) router.push(url(q)); }}>
        <Box value={value} onChange={setValue} onClear={() => { setValue(""); input.current?.focus(); }} busy={busy} input={input} className="h-13 border-navy-200 bg-white focus-within:border-navy focus-within:ring-4 focus-within:ring-navy-50" />
      </form>
      {open && res && (
        <div className={cn("mt-2 rounded-2xl bg-canvas p-2 text-ink transition-opacity", busy && "opacity-60")} aria-busy={busy}>
          <p role="status" className="px-2 py-1.5 text-sm text-muted">
            {res.error ? "Não foi possível buscar agora. Confira a internet." : res.count === 0 ? `Nenhuma atividade para “${res.q}”. Tente uma palavra só.` : `${res.count} ${res.count === 1 ? "atividade" : "atividades"}`}
          </p>
          {res.items.length > 0 && <ul className="space-y-2">{res.items.map((m) => <li key={m.id}><MaterialLine m={m} /></li>)}</ul>}
          {!res.error && <Link href={url(q)} className="mt-1 flex min-h-11 items-center justify-center gap-2 text-sm font-bold text-navy hover:underline">{res.count > res.items.length ? `Ver todas as ${res.count}` : "Abrir na busca"}<ArrowRight className="h-4 w-4" aria-hidden /></Link>}
        </div>
      )}
    </div>
  );
}
