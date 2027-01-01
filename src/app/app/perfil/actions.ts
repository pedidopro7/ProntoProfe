"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";

export async function updateProfile(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const full_name = String(fd.get("full_name") ?? "").trim().slice(0, 120);
  if (full_name.length < 2) return { error: "Informe seu nome." };
  const { error } = await supabase.from("profiles").update({ full_name, marketing_opt_in: fd.get("marketing") === "on" }).eq("id", user.id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/app", "layout");
  return { ok: "Dados atualizados." };
}

export async function requestGradeChange(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const grades = fd.getAll("grades").map(String).filter(Boolean);
  const dual = fd.get("dual") === "on";
  const { data, error } = await supabase.rpc("request_grade_change", { p_grade_ids: grades, p_dual: dual, p_reason: String(fd.get("reason") ?? "") });
  if (error) return { error: error.message };
  revalidatePath("/app", "layout");
  return { ok: data?.auto_approved ? "Alteração aplicada. Seus materiais já foram atualizados." : "Solicitação enviada. Nossa equipe responderá em breve." };
}

export async function cancelGradeRequest(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("grade_change_requests").update({ status: "canceled" }).eq("id", String(fd.get("id"))).eq("status", "pending");
  revalidatePath("/app/perfil");
}

export async function removeDevice(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("user_devices").delete().eq("id", String(fd.get("id")));
  revalidatePath("/app/perfil");
}

export async function contestAlert(fd: FormData) {
  // Contestação registrada via ticket de suporte (o usuário não pode alterar alertas diretamente)
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("support_tickets").insert({ user_id: user.id, subject: "Contestação de alerta de uso", message: String(fd.get("message") ?? "").slice(0, 3000) || "Gostaria de contestar um alerta na minha conta." });
  revalidatePath("/app/suporte");
  redirect("/app/suporte?enviado=1");
}

export async function deleteAccount(_: unknown, fd: FormData) {
  if (fd.get("confirm") !== "EXCLUIR") return { error: "Digite EXCLUIR para confirmar." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  if (!hasServiceRole()) return { error: "A exclusão automática ainda está sendo configurada. Envie um pedido pelo Atendimento e excluiremos sua conta." };
  const admin = createAdminClient();
  const { data: subs } = await admin.from("subscriptions").select("provider,status").eq("user_id", user.id).in("status", ["active", "trialing", "past_due", "pending"]);
  // liberada pelo admin (fundadoras): não há botão de cancelar, o atendimento encerra a vaga e exclui
  if (subs?.some((x) => x.provider === "manual")) return { error: "Sua vaga de fundadora está ativa. Peça a exclusão da conta pelo Atendimento e faremos o encerramento." };
  if (subs?.length) return { error: "Cancele sua assinatura antes de excluir a conta." };
  // a exclusão apaga os pagamentos junto; o registro financeiro exigido em lei fica na auditoria, sem nome nem e-mail
  const { data: paid, error: payError } = await admin.from("payments").select("provider,provider_payment_id,amount_cents,status,paid_at").eq("user_id", user.id).not("paid_at", "is", null);
  const log = payError ? payError : (await admin.from("audit_logs").insert({ actor_id: null, action: "account.deleted", entity: "profile", entity_id: user.id, details: { payments: paid } })).error;
  if (log) { console.error("[excluir-conta]", log.message); return { error: "Não foi possível excluir agora. Tente novamente." }; }
  const { error } = await admin.auth.admin.deleteUser(user.id); // cascata remove perfil, planejamentos, relatórios etc.
  if (error) return { error: "Não foi possível excluir agora. Tente novamente." };
  await supabase.auth.signOut();
  redirect("/?conta=excluida");
}
