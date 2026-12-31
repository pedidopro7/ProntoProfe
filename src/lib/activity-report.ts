import type { SupabaseClient } from "@supabase/supabase-js";

export type TeacherRow = {
  id: string; name: string | null; license_code: string; suspended: boolean; grades: string | null;
  week: number; month: number; total: number; last_at: string | null; top_subject: string | null; top_n: number | null; limit: number | null; used: number;
};
export type Report = {
  teachers: TeacherRow[]; subjects: { name: string; n: number }[]; grades: { name: string; n: number }[];
  top: { k: string; title: string; n: number }[]; activities: number; active_teachers: number;
};
export const PERIODS = [[7, "7 dias"], [30, "30 dias"], [90, "90 dias"], [365, "12 meses"]] as const;
export const SORTS = { mes: "Mais atividades no mês", semana: "Mais atividades na semana", total: "Mais atividades no total", parados: "Sem baixar há mais tempo", nome: "Nome" } as const;
export type Sort = keyof typeof SORTS;

export async function loadReport(supabase: SupabaseClient, days: number) {
  const { data, error } = await supabase.rpc("admin_activity_report", { p_days: days });
  if (error) throw new Error(`relatório de atividades: ${error.message}`);
  return data as Report;
}

export function sortTeachers(rows: TeacherRow[], sort: Sort) {
  const name = (r: TeacherRow) => r.name ?? "";
  const by: Record<Sort, (a: TeacherRow, b: TeacherRow) => number> = {
    mes: (a, b) => b.month - a.month, semana: (a, b) => b.week - a.week, total: (a, b) => b.total - a.total,
    parados: (a, b) => (a.last_at ?? "").localeCompare(b.last_at ?? ""), nome: () => 0,
  };
  return [...rows].sort((a, b) => by[sort](a, b) || name(a).localeCompare(name(b), "pt-BR"));
}
