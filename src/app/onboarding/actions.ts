"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function completeOnboarding(input: {
  name: string; networkId: string; gradeIds: string[]; dual: boolean; docIds: string[]; marketing: boolean;
}) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_onboarding", {
    p_full_name: input.name, p_network: input.networkId, p_grade_ids: input.gradeIds,
    p_dual: input.dual, p_legal_doc_ids: input.docIds, p_marketing: input.marketing,
  });
  if (error) return { error: error.message };
  // compra da oferta fundadora com este e-mail: libera agora (se falhar, a rotina diária tenta de novo)
  const { error: founderError } = await supabase.rpc("claim_founder");
  if (founderError) console.error("[onboarding] fundadora", founderError.message);
  redirect("/app?bemvindo=1");
}
