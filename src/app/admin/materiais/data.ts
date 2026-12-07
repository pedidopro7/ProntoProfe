import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
export async function taxonomy(supabase: SupabaseClient) {
  const [{ data: networks }, { data: grades }, { data: subjects }, { data: gradeSubjects }] = await Promise.all([
    supabase.from("networks").select("id,name").order("name"),
    supabase.from("grades").select("id,name,network_id").order("position"),
    supabase.from("subjects").select("id,name").order("name"),
    supabase.from("grade_subjects").select("grade_id,subject_id"),
  ]);
  return { networks: networks ?? [], grades: grades ?? [], subjects: subjects ?? [], gradeSubjects: gradeSubjects ?? [] };
}
