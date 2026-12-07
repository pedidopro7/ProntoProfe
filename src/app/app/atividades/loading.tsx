export default function Loading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Carregando">
      <div className="h-9 w-56 rounded-xl bg-navy-50" />
      <div className="h-12 rounded-2xl bg-white ring-1 ring-line" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-64 rounded-2xl bg-white ring-1 ring-line" />)}</div>
    </div>
  );
}
