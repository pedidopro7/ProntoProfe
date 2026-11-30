"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { asaasConfigured, createCustomer, createSubscription, listSubscriptionPayments, cancelSubscription as asaasCancel } from "@/lib/asaas";
import { isValidCpf } from "@/lib/cpf";
import { finalPrice } from "@/lib/pricing";

export async function startCheckout(_: unknown, fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  if (!asaasConfigured() || !hasServiceRole()) return { error: "Os pagamentos estão em fase de homologação e ainda não foram ativados. Avisaremos você assim que estiverem disponíveis." };

  const cpf = String(fd.get("cpf") ?? "").replace(/\D/g, "");
  if (!isValidCpf(cpf)) return { error: "CPF inválido. Ele é exigido pelo gateway para emitir a cobrança e não fica armazenado no ProntoProfe." };

  const admin = createAdminClient();
  const [{ data: plan }, { data: profile }, { count: gradesCount }] = await Promise.all([
    admin.from("plans").select("*").eq("id", String(fd.get("plan_id"))).eq("is_active", true).single(),
    admin.from("profiles").select("full_name").eq("id", user.id).single(),
    admin.from("teacher_grades").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("active", true),
  ]);
  if (!plan) return { error: "Plano indisponível." };
  if ((gradesCount ?? 1) > plan.max_grades) return { error: "Você tem dois anos escolares: escolha o plano de acúmulo de cargo." };

  const { data: existing } = await admin.from("subscriptions").select("id,status").eq("user_id", user.id).in("status", ["active", "trialing", "past_due", "pending"]).maybeSingle();
  if (existing && existing.status !== "pending") return { error: "Você já possui uma assinatura ativa." };

  const code = String(fd.get("coupon") ?? "").trim().toUpperCase();
  const { data: coupon } = code ? await admin.from("coupons").select("*").eq("code", code).maybeSingle() : { data: null };
  if (code && !coupon) return { error: "Cupom inválido." };
  const price = finalPrice(plan, gradesCount ?? 1, coupon);

  // Reaproveita assinatura pendente (evita duplicidade em cliques repetidos)
  let subId = existing?.id;
  if (!subId) {
    const { data: sub, error } = await admin.from("subscriptions").insert({ user_id: user.id, plan_id: plan.id, coupon_id: coupon?.id ?? null, status: "pending", price_cents: price }).select("id").single();
    if (error) return { error: "Não foi possível iniciar a assinatura." };
    subId = sub.id;
  }

  try {
    const customer = await createCustomer({ name: profile?.full_name || user.email!, email: user.email!, cpfCnpj: cpf, externalReference: user.id });
    const today = new Date().toISOString().slice(0, 10);
    const asaasSub = await createSubscription({
      customer: customer.id, value: price / 100, cycle: plan.interval === "yearly" ? "YEARLY" : "MONTHLY",
      description: `ProntoProfe — ${plan.name}`, externalReference: subId!, nextDueDate: today,
    });
    await admin.from("subscriptions").update({ provider_customer_id: customer.id, provider_subscription_id: asaasSub.id, plan_id: plan.id, price_cents: price, coupon_id: coupon?.id ?? null }).eq("id", subId);
    if (coupon) await admin.from("coupons").update({ redemptions: coupon.redemptions + 1 }).eq("id", coupon.id);
    const { data: payments } = await listSubscriptionPayments(asaasSub.id);
    const first = payments?.[0];
    if (first?.invoiceUrl) redirect(first.invoiceUrl);
    return { ok: "Assinatura criada. Você receberá a cobrança por e-mail." };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect
    return { error: `Não foi possível falar com o gateway de pagamento: ${(e as Error).message}` };
  }
}

export async function cancelMySubscription() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !hasServiceRole()) return;
  const admin = createAdminClient();
  const { data: sub } = await admin.from("subscriptions").select("*").eq("user_id", user.id).in("status", ["active", "trialing", "past_due", "pending"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!sub) return;
  if (sub.provider_subscription_id && asaasConfigured()) await asaasCancel(sub.provider_subscription_id).catch(() => null);
  // Mantém acesso até o fim do período já pago
  await admin.from("subscriptions").update({ status: sub.status === "pending" ? "expired" : "canceled", canceled_at: new Date().toISOString(), cancel_at_period_end: true }).eq("id", sub.id);
  await admin.from("audit_logs").insert({ actor_id: user.id, action: "subscription.canceled_by_user", entity: "subscription", entity_id: sub.id });
  revalidatePath("/app", "layout");
}
