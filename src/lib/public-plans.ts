import "server-only";
import { publicClient } from "@/lib/public-data";

export type PublicPlan = {
  id: string; slug: string; name: string; description: string | null;
  price_cents: number; interval: string; max_grades: number; features: string[];
};

/** Planos públicos, sem cookies — permite que a landing seja estática (cache de 5 min). */
export async function getPublicPlans(): Promise<PublicPlan[]> {
  const { data } = await publicClient().from("plans")
    .select("id,slug,name,description,price_cents,interval,max_grades,features")
    .eq("is_active", true).eq("is_public", true).order("sort_order");
  return (data ?? []) as PublicPlan[];
}
