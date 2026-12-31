import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";

/** Cliente anônimo, sem cookies: só enxerga o que é público (RLS). Permite página estática e cache entre usuários. */
export const publicClient = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type GradeSubject = { id: string; slug: string; name: string; color: string; icon: string };

/** Disciplinas do ano escolar: dado público que quase nunca muda (cache de 1 h). Erro não entra no cache. */
export const gradeSubjects = unstable_cache(async (gradeId: string): Promise<GradeSubject[]> => {
  const { data, error } = await publicClient().from("grade_subjects").select("subject:subjects(id,slug,name,color,icon)").eq("grade_id", gradeId);
  if (error) throw new Error(`disciplinas: ${error.message}`);
  return ((data ?? []) as unknown as { subject: GradeSubject }[]).map((r) => r.subject).sort((a, b) => a.name.localeCompare(b.name));
}, ["grade-subjects"], { revalidate: 3600 });
