export default function Loading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Carregando">
      <div className="h-40 rounded-3xl bg-navy-50" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-16 rounded-2xl bg-white ring-1 ring-line" />)}</div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-72 rounded-2xl bg-white ring-1 ring-line" />)}</div>
    </div>
  );
}
