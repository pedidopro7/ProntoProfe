import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Recursos com regra gratuito × assinante (configurados em app_settings.access; aplicados no banco por feature_gate). */
export type Feature = "planner.create" | "planner.week_builder" | "reports.create" | "reports.class_batch" | "calendar.personal_events";
export type Gate = { allowed: boolean; subscriber?: boolean; limit?: number | null; used?: number };

/** Consulta o banco (fonte da verdade). Em falha, não bloqueia a tela — o banco ainda recusa na gravação. */
export async function gate(supabase: SupabaseClient, feature: Feature): Promise<Gate> {
  const { data, error } = await supabase.rpc("feature_gate", { p_feature: feature });
  if (error || !data) return { allowed: true };
  return data as Gate;
}

export async function gates<F extends Feature>(supabase: SupabaseClient, features: F[]) {
  const list = await Promise.all(features.map((f) => gate(supabase, f)));
  return Object.fromEntries(features.map((f, i) => [f, list[i]])) as Record<F, Gate>;
}

const MESSAGES: Record<Feature, string> = {
  "planner.create": "Você usou os planejamentos gratuitos deste mês. Assine para criar sem limite — os que você já fez continuam disponíveis.",
  "planner.week_builder": "A semana em 1 clique é um recurso para assinantes.",
  "reports.create": "Você usou os relatórios gratuitos deste mês. Assine para criar sem limite — os que você já fez continuam disponíveis.",
  "reports.class_batch": "Relatórios da turma em lote são um recurso para assinantes.",
  "calendar.personal_events": "Compromissos pessoais no calendário são um recurso para assinantes.",
};

export const lockedMessage = (f: Feature) => MESSAGES[f];

/** Traduz o erro do banco (trigger enforce_free_access) para a mensagem ao professor, ou null se for outro erro. */
export function limitMessage(err: { message?: string } | null | undefined): string | null {
  const m = err?.message?.match(/LIMITE_GRATUITO:([\w.]+)/);
  return m && m[1] in MESSAGES ? MESSAGES[m[1] as Feature] : null;
}
