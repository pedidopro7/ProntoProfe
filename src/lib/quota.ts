import type { SupabaseClient } from "@supabase/supabase-js";
import { MONTHS } from "@/lib/constants";

/** limit nulo = sem limite. Quem barra de verdade é o banco (register_download); aqui é só para avisar antes. */
export type Quota = { limit: number | null; used: number; left: number | null; month: string; resets_on: string };

export async function getQuota(supabase: SupabaseClient): Promise<Quota | null> {
  const { data, error } = await supabase.rpc("my_download_quota");
  if (error || !data) return null; // sem a informação, não mostra o contador (o download continua valendo pela regra do banco)
  const q = data as { limit: number | null; used: number; resets_on: string };
  const next = Number(q.resets_on.slice(5, 7)); // 1º dia do mês seguinte
  return { ...q, left: q.limit === null ? null : Math.max(0, q.limit - q.used), month: MONTHS[(next + 10) % 12].toLowerCase() };
}

/** A folha em letra comum e a em MAIÚSCULA são a mesma atividade (mesma regra de public.activity_key). */
export const activityKey = (m: { code: string | null; id: string }) => m.code?.replace(/-MAI$/, "") ?? m.id;

/** Atividades que o professor já baixou um dia: podem ser baixadas de novo sem contar. */
export async function downloadedKeys(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("downloads").select("material:materials(id,code)").eq("user_id", userId).order("created_at", { ascending: false }).limit(1000);
  return new Set(((data ?? []) as unknown as { material: { id: string; code: string | null } | null }[]).flatMap((d) => (d.material ? [activityKey(d.material)] : [])));
}
