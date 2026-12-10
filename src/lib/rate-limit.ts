import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { hmac } from "@/lib/security";

/** IP do cliente: na Vercel, x-real-ip é definido pela plataforma (x-forwarded-for pode vir do cliente). */
export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "0.0.0.0";
}

/**
 * Limite de tentativas por chave (janela fixa, contador no banco via hit_rate_limit).
 * Retorna true se ainda pode prosseguir. Falha aberta se o banco não responder (não bloqueia login legítimo).
 */
export async function allow(scope: string, key: string, max: number, windowSeconds: number) {
  try {
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", { p_bucket: `${scope}:${hmac(key)}`, p_max: max, p_window_seconds: windowSeconds });
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}

export const TOO_MANY = "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.";
