import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { KIND_LABEL, type MaterialKind } from "@/lib/constants";

export async function plannerOptions(supabase: SupabaseClient, gradeIds: string[]) {
  const { data } = await supabase.from("grade_subjects").select("subject:subjects(id,name)").in("grade_id", gradeIds);
  const map = new Map<string, { id: string; name: string }>();
  ((data ?? []) as unknown as { subject: { id: string; name: string } }[]).forEach((r) => map.set(r.subject.id, r.subject));
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Recomenda materiais autorizados (RLS) do mesmo ano/disciplina, priorizando o tema. */
export async function recommend(supabase: SupabaseClient, p: { grade_id?: string | null; subject_id?: string | null; theme?: string | null; content?: string | null }) {
  if (!p.grade_id) return [];
  let q = supabase.from("materials").select("id,title,kind").eq("status", "published").eq("grade_id", p.grade_id);
  if (p.subject_id) q = q.eq("subject_id", p.subject_id);
  const terms = [p.theme, p.content].filter(Boolean).join(" ").split(/\W+/u).filter((w) => w.length > 3).slice(0, 6).join(" or ");
  if (terms) {
    const { data } = await q.textSearch("search", terms, { type: "websearch", config: "portuguese" }).limit(8);
    if (data?.length) return data.map((m) => ({ id: m.id, title: m.title, kind: KIND_LABEL[m.kind as MaterialKind] }));
  }
  const { data } = await q.order("published_at", { ascending: false }).limit(8);
  return (data ?? []).map((m) => ({ id: m.id, title: m.title, kind: KIND_LABEL[m.kind as MaterialKind] }));
}

/** Materiais já ligados ao planejamento, na ordem em que foram escolhidos (a RLS descarta os não autorizados). */
export async function linkedOptions(supabase: SupabaseClient, ids: string[]) {
  const valid = ids.filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 50);
  if (!valid.length) return [];
  const { data } = await supabase.from("materials").select("id,title,kind,cover_url,is_free_sample,subject:subjects(name,color,icon)").in("id", valid);
  const rows = (data ?? []) as unknown as { id: string; title: string; kind: MaterialKind; cover_url: string | null; is_free_sample: boolean; subject: { name: string; color: string; icon?: string } | null }[];
  return rows.sort((a, b) => valid.indexOf(a.id) - valid.indexOf(b.id)).map((m) => ({ ...m, kind: KIND_LABEL[m.kind] as string }));
}
