export function LegalPage({ title, version, children }: { title: string; version: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <h1 className="text-3xl font-black text-navy md:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Versão {version}</p>
      <p className="mt-4 rounded-xl bg-orange-soft p-4 text-sm text-orange-700">Minuta preparada para revisão jurídica antes do lançamento comercial.</p>
      <div className="prose-pp mt-8 space-y-4 leading-relaxed text-ink [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-navy [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </article>
  );
}
