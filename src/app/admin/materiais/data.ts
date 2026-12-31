import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
export async function taxonomy(supabase: SupabaseClient) {
  const [{ data: networks }, { data: grades }, { data: subjects }, { data: gradeSubjects }, { data: holidays }, { data: used }] = await Promise.all([
    supabase.from("networks").select("id,name").order("name"),
    supabase.from("grades").select("id,name,network_id").order("position"),
    supabase.from("subjects").select("id,name").order("name"),
    supabase.from("grade_subjects").select("grade_id,subject_id"),
    supabase.from("holidays").select("slug,name").order("name"),
    supabase.from("materials").select("theme").not("theme", "is", null).or("code.is.null,code.not.like.*-MAI").limit(1000),
  ]);
  return { networks: networks ?? [], grades: grades ?? [], subjects: subjects ?? [], gradeSubjects: gradeSubjects ?? [],
    holidays: holidays ?? [], themes: [...new Set((used ?? []).map((m) => m.theme as string))].sort((a, b) => a.localeCompare(b, "pt-BR")) };
}
