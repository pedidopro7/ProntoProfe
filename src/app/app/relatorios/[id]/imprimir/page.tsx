import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { PrintButton } from "@/components/print-button";
import { dateBR } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireTeacher();
  const { data: r } = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();
  if (!r.reviewed_at) redirect(`/app/relatorios/${id}`); // revisão obrigatória
  const [head, ...rest] = r.body.split("\n\n");
  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-4 flex justify-between"><Link href={`/app/relatorios/${id}`} className="text-sm font-semibold text-muted">← Voltar</Link><PrintButton /></div>
      <article className="print-sheet rounded-2xl border border-line bg-white p-8 shadow-sm">
        <header className="border-b-2 border-navy pb-3 whitespace-pre-line text-sm"><span className="block text-lg font-black text-navy">{head.split("\n")[0]}</span>{head.split("\n").slice(1).join("\n")}</header>
        {rest.map((block: string, i: number) => {
          const [first, ...lines] = block.split("\n");
          return lines.length
            ? <section key={i} className="mt-5 break-inside-avoid"><h2 className="text-sm font-extrabold uppercase tracking-wide text-navy">{first}</h2><p className="mt-1 whitespace-pre-line leading-relaxed">{lines.join("\n")}</p></section>
            : <p key={i} className="mt-5 whitespace-pre-line leading-relaxed">{block}</p>;
        })}
        <footer className="mt-12 grid grid-cols-2 gap-8 text-sm">
          <div className="border-t border-ink pt-2">{profile.full_name}<br /><span className="text-muted">Professor(a)</span></div>
          <div className="border-t border-ink pt-2">Data: {dateBR(new Date())}</div>
        </footer>
      </article>
    </div>
  );
}
