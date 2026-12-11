import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { MONTHS } from "@/lib/constants";
import { cn } from "@/lib/cn";

export const metadata = { title: "Cobertura curricular" };

type Cell = { grade_id: string; subject_id: string; reference_month: number; published: number; published_reviewed: number; in_pipeline: number; curriculum_codes: number; formats: number };

/** Escala sequencial de um só tom (azul da marca): quanto mais escuro, mais material publicado. O número sempre aparece na célula. */
function tone(n: number) {
  if (n >= 20) return "bg-navy-600 text-white";
  if (n >= 10) return "bg-navy-200 text-navy";
  if (n >= 5) return "bg-navy-100 text-navy";
  return "bg-navy-50 text-navy";
}
const SCHOOL_MONTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; // ano letivo: fevereiro a dezembro

export default async function Page({ searchParams }: { searchParams: Promise<{ ano?: string; letivo?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireStaff();
  const letivo = /^\d{4}$/.test(sp.letivo ?? "") ? Number(sp.letivo) : null;
  const [{ data: grades }, { data: subjects }, { data, error }] = await Promise.all([
    supabase.from("grades").select("id,name").order("position"),
    supabase.from("subjects").select("id,name").order("name"),
    supabase.rpc("coverage_matrix", { p_school_year: letivo }),
  ]);
  if (error) return <p className="text-sm text-muted">Não foi possível carregar a cobertura agora.</p>;
  const cells = (data ?? []) as Cell[];
  const gradeList = grades ?? [];
  const subjectList = subjects ?? [];
  const grade = gradeList.find((g) => g.id === sp.ano) ?? gradeList[0];

  // Visão por ano: totais de publicados por ano × disciplina
  const byGS = new Map<string, Cell[]>();
  cells.forEach((c) => { const k = `${c.grade_id}:${c.subject_id}`; byGS.set(k, [...(byGS.get(k) ?? []), c]); });
  const sum = (list: Cell[] | undefined, f: keyof Cell) => (list ?? []).reduce((a, c) => a + Number(c[f]), 0);

  // Matriz do ano escolhido: disciplina × mês
  const gradeCells = cells.filter((c) => c.grade_id === grade?.id);
  const at = new Map(gradeCells.map((c) => [`${c.subject_id}:${c.reference_month}`, c]));
  const months = [...new Set([...SCHOOL_MONTHS, ...gradeCells.map((c) => c.reference_month)])].sort((a, b) => a - b);
  const totalSlots = subjectList.length * SCHOOL_MONTHS.length;
  const covered = subjectList.reduce((a, s) => a + SCHOOL_MONTHS.filter((m) => (at.get(`${s.id}:${m}`)?.published ?? 0) > 0).length, 0);
  const pub = sum(gradeCells, "published"), rev = sum(gradeCells, "published_reviewed"), pipe = sum(gradeCells, "in_pipeline");
  const q = (extra: Record<string, string | undefined>) => {
    const u = new URLSearchParams(); const all = { ano: grade?.id, letivo: sp.letivo, ...extra };
    Object.entries(all).forEach(([k, v]) => v && u.set(k, v)); return `/admin/cobertura?${u}`;
  };

  return (
    <>
      <PageHeader title="Cobertura curricular" subtitle="Onde há material publicado e revisado — e onde faltam atividades — por ano, disciplina e mês." />

      <Card className="mb-6 overflow-x-auto p-5">
        <p className="font-extrabold text-navy">Publicados por ano e disciplina</p>
        <p className="text-xs text-muted">Escolha um ano para ver mês a mês. &ldquo;Sem material&rdquo; marca as lacunas.</p>
        <table className="mt-3 w-full min-w-[640px] text-center text-sm">
          <thead><tr><th className="sticky left-0 z-10 bg-white p-2 text-left text-xs text-muted">Disciplina</th>{gradeList.map((g) => (
            <th key={g.id} className="p-2 text-xs"><Link href={q({ ano: g.id })} className={cn("whitespace-nowrap rounded-lg px-2 py-1", g.id === grade?.id ? "bg-navy text-white" : "text-muted hover:text-navy")}>{g.name}</Link></th>
          ))}</tr></thead>
          <tbody className="divide-y divide-line">
            {subjectList.map((s) => (
              <tr key={s.id}><td className="sticky left-0 z-10 bg-white p-2 text-left font-semibold text-navy">{s.name}</td>
                {gradeList.map((g) => {
                  const n = sum(byGS.get(`${g.id}:${s.id}`), "published");
                  return <td key={g.id} className="p-1">{n
                    ? <span className={cn("block rounded-lg py-1.5 font-bold", tone(n))}>{n}</span>
                    : <span className="block rounded-lg border border-dashed border-orange/60 bg-orange-soft py-1.5 text-xs font-semibold text-orange-700">Sem material</span>}</td>;
                })}</tr>
            ))}
          </tbody>
        </table>
      </Card>

      {grade && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {([
              [`${covered} de ${totalSlots}`, `Disciplina × mês com material (${grade.name}, fev–dez)`],
              [String(pub), "Publicados"],
              [pub ? `${Math.round((rev / pub) * 100)}%` : "—", `Publicados com revisão aprovada (${rev})`],
              [String(pipe), "Em produção ou revisão"],
            ] as const).map(([v, l]) => (
              <Card key={l} className="p-4"><p className="font-display text-2xl font-black text-navy">{v}</p><p className="text-xs text-muted">{l}</p></Card>
            ))}
          </div>

          <Card className="overflow-x-auto p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-extrabold text-navy">{grade.name}: disciplina × mês</p>
                <p className="text-xs text-muted">Número grande: publicados. Abaixo: revisados ✓ · em produção ⧗ · códigos curriculares distintos #. Passe o mouse para o detalhe; clique para ver a lista.</p>
              </div>
              <ul className="flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="Legenda">
                <li className="flex items-center gap-1"><span className="inline-block h-3 w-5 rounded border border-dashed border-orange/60 bg-orange-soft" />sem material</li>
                <li className="flex items-center gap-1"><span className="inline-block h-3 w-5 rounded bg-navy-50" />1–4</li>
                <li className="flex items-center gap-1"><span className="inline-block h-3 w-5 rounded bg-navy-100" />5–9</li>
                <li className="flex items-center gap-1"><span className="inline-block h-3 w-5 rounded bg-navy-200" />10–19</li>
                <li className="flex items-center gap-1"><span className="inline-block h-3 w-5 rounded bg-navy-600" />20+</li>
              </ul>
            </div>
            <table className="mt-4 w-full min-w-[860px] border-separate border-spacing-0.5 text-center text-sm">
              <thead><tr><th className="sticky left-0 z-10 bg-white p-2 text-left text-xs text-muted">Disciplina</th>{months.map((m) => <th key={m} className="p-1 text-xs font-semibold text-muted">{MONTHS[m - 1].slice(0, 3)}</th>)}</tr></thead>
              <tbody>
                {subjectList.map((s) => (
                  <tr key={s.id}>
                    <td className="sticky left-0 z-10 max-w-[9rem] bg-white p-2 text-left font-semibold leading-tight text-navy sm:max-w-none sm:whitespace-nowrap">{s.name}</td>
                    {months.map((m) => {
                      const c = at.get(`${s.id}:${m}`);
                      const n = c?.published ?? 0;
                      const tip = `${s.name} · ${MONTHS[m - 1]}: ${n} publicado(s), ${c?.published_reviewed ?? 0} com revisão aprovada, ${c?.in_pipeline ?? 0} em produção/revisão, ${c?.curriculum_codes ?? 0} código(s) curricular(es), ${c?.formats ?? 0} formato(s) didático(s)`;
                      const href = `/admin/materiais?ano=${grade.id}&disciplina=${s.id}&mes=${m}`;
                      if (!n) return (
                        <td key={m}><Link href={href} title={tip} aria-label={tip} className="block rounded-md border border-dashed border-orange/60 bg-orange-soft px-1 py-2 text-xs font-semibold text-orange-700 hover:bg-orange-100">
                          —{c?.in_pipeline ? <span className="block font-normal">⧗{c.in_pipeline}</span> : null}
                        </Link></td>
                      );
                      return (
                        <td key={m}><Link href={href} title={tip} aria-label={tip} className={cn("block rounded-md px-1 py-1.5 hover:ring-2 hover:ring-orange", tone(n))}>
                          <span className="block text-base font-black leading-tight">{n}</span>
                          <span className="block text-[10px] leading-tight opacity-80">✓{c!.published_reviewed} · #{c!.curriculum_codes}{c!.in_pipeline ? ` · ⧗${c!.in_pipeline}` : ""}</span>
                        </Link></td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">Códigos curriculares contam apenas o que foi informado no cadastro de cada material (fonte: Currículo da Cidade). Materiais demonstrativos não entram na conta.</p>
          </Card>
        </>
      )}
    </>
  );
}
