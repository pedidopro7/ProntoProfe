import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com privilégios de serviço. SOMENTE no servidor, e SOMENTE após
 * validar a identidade e a autorização do usuário. Nunca importar em componentes cliente.
 */
export function hasServiceRole() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
