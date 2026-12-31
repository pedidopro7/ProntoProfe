import "server-only";
import { MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { gradeSubjects } from "@/lib/public-data";
import { materialFilters, titleScore, yearInQuery } from "@/lib/search";
import type { requireTeacher } from "@/lib/session";

/** Busca de materiais usada na página Buscar e na busca do Início. A RLS decide o que cada professor vê. */
export async function searchMaterials(ctx: Pick<Awaited<ReturnType<typeof requireTeacher>>, "supabase" | "grades">, q: string, limit: number) {
  const subjects = (await Promise.all(ctx.grades.map((g) => gradeSubjects(g.id)))).flat();
  const filters = materialFilters(q, [...new Map(subjects.map((s) => [s.id, s])).values()]);
  const year = yearInQuery(q);
  if (!filters.length && !year) return { rows: [] as MaterialRow[], count: 0 };
  let mq = ctx.supabase.from("materials").select(year ? MATERIAL_SELECT.replace("grades(", "grades!inner(") : MATERIAL_SELECT, { count: "exact" }).eq("status", "published");
  if (!/mai[uú]scula/i.test(q)) mq = mq.or("code.is.null,code.not.like.*-MAI"); // a mesma folha em maiúscula não repete na lista
  if (year) mq = mq.eq("grade.position", year);
  for (const f of filters) mq = mq.or(f);
  const { data, count, error } = await mq.order("code", { ascending: true, nullsFirst: false }).limit(200);
  if (error) throw new Error("Falha na busca de materiais");
  const rows = (data ?? []) as unknown as MaterialRow[];
  // quem tem a palavra no título vem antes; empate segue a sequência do código
  const top = rows.map((m) => ({ m, s: titleScore(q, m.title) })).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.m);
  return { rows: top, count: count ?? rows.length };
}
