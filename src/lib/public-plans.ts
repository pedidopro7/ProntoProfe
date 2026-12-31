import "server-only";
import { publicClient } from "@/lib/public-data";

export type PublicPlan = {
  id: string; slug: string; name: string; description: string | null;
  price_cents: number; interval: string; max_grades: number; features: string[];
};

/** Planos públicos, sem cookies — permite que a landing seja estática (cache de 5 min). */
export async function getPublicPlans(): Promise<PublicPlan[]> {
  const db = publicClient();
  const [{ data }, { data: limit }] = await Promise.all([
    db.from("plans").select("id,slug,name,description,price_cents,interval,max_grades,features").eq("is_active", true).eq("is_public", true).order("sort_order"),
    db.rpc("activities_per_month"),
  ]);
  return withLimit((data ?? []) as PublicPlan[], limit);
}

/** O limite do mês vem do painel e aparece em todos os planos, antes da compra. */
export const withLimit = <P extends { features: string[] }>(plans: P[], limit: number | null): P[] =>
  limit === null ? plans : plans.map((p) => ({ ...p, features: [`${limit} atividades diferentes por mês, em todas as versões`, ...p.features] }));
