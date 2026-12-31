/** Gráficos simples do painel: uma cor só (é quantidade, não categoria), número escrito ao lado da barra. */
export type Count = { name: string; n: number };

export function BarList({ rows, empty = "Nada no período.", unit = ["atividade", "atividades"] }: { rows: Count[]; empty?: string; unit?: [string, string] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} title={`${r.name}: ${r.n} ${r.n === 1 ? unit[0] : unit[1]}`}>
          <p className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate text-ink">{r.name}</span><span className="font-bold tabular-nums text-navy">{r.n}</span></p>
          <div className="mt-1 h-2 rounded-r bg-navy-50"><div className="h-2 rounded-r bg-navy-600" style={{ width: `${(r.n / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Colunas no tempo. `label` curto embaixo; `full` na dica ao passar o mouse e para leitores de tela. */
export function Columns({ rows, caption }: { rows: { label: string; full: string; n: number }[]; caption: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ol className="flex h-44 items-stretch gap-0.5" aria-label={caption}>
      {rows.map((r) => (
        <li key={r.full} title={`${r.full}: ${r.n}`} aria-label={`${r.full}: ${r.n}`} className="group flex min-w-0 flex-1 flex-col text-center">
          <span className="flex flex-1 flex-col justify-end border-b border-navy-200 px-[12%]">
            <span className="text-xs font-bold tabular-nums text-navy">{r.n || ""}</span>
            <span className="mx-auto block w-full max-w-6 rounded-t bg-navy-600 group-hover:bg-navy" style={{ height: `${(r.n / max) * 78}%` }} />
          </span>
          <span className="-mx-3 mt-1.5 whitespace-nowrap text-xs text-muted max-sm:group-odd:invisible">{r.label}</span>
        </li>
      ))}
    </ol>
  );
}
