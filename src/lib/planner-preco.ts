import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Preço mensal mostrado na pesquisa: vem de `plans`, nunca do código. */
export async function precoPlanner(admin: SupabaseClient) {
  const { data } = await admin.from("plans").select("price_cents").eq("slug", "mensal-1-ano").eq("is_active", true).maybeSingle();
  if (!data?.price_cents) return null;
  return { cents: data.price_cents as number, texto: (data.price_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) };
}
