import { notFound } from "next/navigation";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { PrintButton } from "@/components/print-button";
import { PLAN_TYPES, KIND_LABEL, type MaterialKind } from "@/lib/constants";
import { dateBR } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireTeacher();
  const { data: p } = await ctx.supabase.from("lesson_plans").select("*, grade:grades(name), subject:subjects(name)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: mats } = p.linked_material_ids?.length
    ? await ctx.supabase.from("materials").select("id,title,kind").in("id", p.linked_material_ids) : { data: [] };
  const rows: [string, string | null][] = [
    ["Conteúdo", p.content], ["Objetivos de aprendizagem", p.objectives], ["Metodologia", p.methodology],
    ["Recursos pedagógicos", p.resources], ["Avaliação", p.assessment], ["Observações", p.notes],
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-4 flex justify-between"><Link href={`/app/planejador/${id}`} className="text-sm font-semibold text-muted">← Voltar</Link><PrintButton /></div>
      <article className="print-sheet rounded-2xl border border-line bg-white p-8 shadow-sm">
        <header className="border-b-2 border-orange pb-4">
          <p className="text-xs font-bold uppercase tracking-wider text-orange-700">Planejamento {PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES]}</p>
          <h1 className="mt-1 text-2xl font-black text-navy">{p.title}</h1>
          <p className="mt-2 text-sm text-muted">{[p.grade?.name, p.subject?.name, p.class_name && `Turma ${p.class_name}`, p.start_date && `${dateBR(p.start_date)}${p.end_date ? ` a ${dateBR(p.end_date)}` : ""}`, p.lesson_count && `${p.lesson_count} aula(s)${p.lesson_minutes ? ` de ${p.lesson_minutes} min` : ""}`].filter(Boolean).join(" · ")}</p>
          {p.theme && <p className="mt-1 text-sm"><b className="text-navy">Tema:</b> {p.theme}</p>}
        </header>
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <section key={k} className="mt-5 break-inside-avoid"><h2 className="text-sm font-extrabold uppercase tracking-wide text-navy">{k}</h2><p className="mt-1 whitespace-pre-line leading-relaxed">{v}</p></section>
        ))}
        {(mats ?? []).length > 0 && (
          <section className="mt-5"><h2 className="text-sm font-extrabold uppercase tracking-wide text-navy">Materiais ProntoProfe</h2>
            <ul className="mt-1 list-disc pl-5">{mats!.map((m) => <li key={m.id}>{m.title} ({KIND_LABEL[m.kind as MaterialKind]})</li>)}</ul></section>
        )}
        <footer className="mt-8 border-t border-line pt-3 text-xs text-muted">Elaborado por {ctx.profile.full_name} · ProntoProfe</footer>
      </article>
    </div>
  );
}
