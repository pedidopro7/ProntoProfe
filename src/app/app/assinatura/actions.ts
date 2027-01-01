"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { mpConfigured, mpChargingAllowed, createPreapproval, getPreapproval, cancelPreapproval, MpError, getPayment, getAuthorizedPayment, searchPayments } from "@/lib/mercadopago";
import { billingRepo, ensurePixCharge, siteUrl } from "@/lib/billing";
import { reconcile } from "@/lib/mp-webhook";
import { allow } from "@/lib/rate-limit";
import { finalPrice } from "@/lib/pricing";

type Admin = ReturnType<typeof createAdminClient>;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

/**
 * Libera a cobrança quando: ambiente sandbox; OU billing.charge_real_payments = true;
 * OU o plano está na lista billing.test_plans (plano oculto de teste interno, ex.: R$ 1,00).
 */
async function guard(planSlug?: string | null) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  if (!mpConfigured() || !hasServiceRole()) return { error: "Os pagamentos estão em fase de homologação e ainda não foram ativados. Avisaremos você assim que estiverem disponíveis." } as const;
  const admin = createAdminClient();
  const { data: billing } = await admin.from("app_settings").select("value").eq("key", "billing").single();
  const cfg = (billing?.value ?? {}) as { charge_real_payments?: boolean; test_plans?: string[] };
  const testPlan = !!planSlug && Array.isArray(cfg.test_plans) && cfg.test_plans.includes(planSlug);
  if (!mpChargingAllowed(Boolean(cfg.charge_real_payments)) && !testPlan)
    return { error: "A cobrança ainda não foi liberada. Avisaremos você assim que estiver disponível." } as const;
  return { user, admin, testPlan } as const;
}
async function planSlugOf(planId: string) {
  if (!hasServiceRole() || !/^[0-9a-f-]{36}$/i.test(planId)) return null;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/entrar"); // service role só depois de validar a sessão
  const { data } = await createAdminClient().from("plans").select("slug").eq("id", planId).maybeSingle();
  return data?.slug ?? null;
}

function friendly(e: unknown) {
  if (e && typeof e === "object" && "digest" in e) throw e; // redirect do Next
  return { error: e instanceof MpError ? `Não foi possível falar com o Mercado Pago (${e.status}). Tente novamente em instantes.` : "Não foi possível iniciar o pagamento. Tente novamente." };
}

/** Inicia a assinatura. Cliques repetidos reaproveitam a mesma assinatura pendente e o mesmo link de pagamento. */
export async function startCheckout(_: unknown, fd: FormData) {
  const g = await guard(await planSlugOf(String(fd.get("plan_id") ?? "")));
  if ("error" in g) return { error: g.error };
  const { user, admin, testPlan } = g;
  const method = fd.get("method") === "pix" ? "pix" : "card";
  const [{ data: plan }, { count: gradesCount }] = await Promise.all([
    admin.from("plans").select("*").eq("id", String(fd.get("plan_id"))).eq("is_active", true).single(),
    admin.from("teacher_grades").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("active", true),
  ]);
  // plano oculto só é vendável se estiver explicitamente na lista de planos de teste
  if (!plan || (!plan.is_public && !testPlan)) return { error: "Plano indisponível." };
  if ((gradesCount ?? 1) > plan.max_grades) return { error: "Você tem dois anos escolares: escolha o plano de acúmulo de cargo." };

  const code = String(fd.get("coupon") ?? "").trim().toUpperCase();
  const { data: coupon } = code ? await admin.from("coupons").select("*").eq("code", code).maybeSingle() : { data: null };
  if (code && !coupon) return { error: "Cupom inválido." };
  if (coupon) {
    // regra única no banco (validade, plano, uso por professor, limite); o gatilho repete a checagem na gravação
    const { data: problem, error } = await admin.rpc("coupon_problem", { p_coupon: coupon.id, p_user: user.id, p_plan: plan.id, p_method: method });
    if (error || problem) return { error: problem ?? "Não foi possível conferir o cupom. Tente novamente." };
  }
  const price = finalPrice(plan, gradesCount ?? 1, coupon), listPrice = finalPrice(plan, gradesCount ?? 1, null);
  const couponId = coupon?.id ?? null;
  if (price <= 0) return { error: "Valor inválido para cobrança." };

  try {
    // Reaproveita assinatura pendente idêntica (clique repetido) ou descarta a pendente diferente
    const { data: live } = await admin.from("subscriptions").select("*").eq("user_id", user.id).in("status", ["pending", "trialing", "active", "past_due"]).maybeSingle();
    if (live && live.status !== "pending") return { error: "Você já possui uma assinatura ativa." };
    let sub = live;
    if (sub && (sub.plan_id !== plan.id || sub.billing_method !== method || sub.price_cents !== price || sub.coupon_id !== couponId)) {
      // Só descarta se AINDA estiver pendente: um pagamento pode ter acabado de ativá-la (webhook concorrente).
      const disc = await admin.from("subscriptions").update({ status: "expired" }).eq("id", sub.id).eq("status", "pending").select("id");
      if (disc.error) throw new Error(disc.error.message);
      if (!disc.data?.length) return { error: "Sua assinatura acabou de ser atualizada. Recarregue a página para ver a situação atual." };
      if (sub.provider_subscription_id) await cancelPreapproval(sub.provider_subscription_id).catch((err) => console.error("[checkout] falha ao cancelar preapproval descartada", sub!.id, err));
      await admin.from("charges").update({ status: "canceled" }).eq("subscription_id", sub.id).in("status", ["creating", "pending"]);
      sub = null;
    }
    if (!sub) {
      const ins = await admin.from("subscriptions").insert({ user_id: user.id, plan_id: plan.id, coupon_id: couponId, status: "pending", price_cents: price, list_price_cents: listPrice, provider: "mercadopago", billing_method: method }).select("*").single();
      if (ins.error) {
        if (ins.error.code === "PC001") return { error: ins.error.message }; // cupom esgotou entre a checagem e a gravação
        if (ins.error.code !== "23505") throw new Error(ins.error.message);
        sub = (await admin.from("subscriptions").select("*").eq("user_id", user.id).eq("status", "pending").maybeSingle()).data; // corrida entre cliques
        if (sub && (sub.plan_id !== plan.id || sub.billing_method !== method || sub.price_cents !== price || sub.coupon_id !== couponId))
          return { error: "Outro pagamento foi iniciado ao mesmo tempo. Recarregue a página e tente novamente." };
      } else {
        sub = ins.data; // o uso do cupom é contado no banco quando o pagamento ativa a assinatura (migration 017)
      }
    }
    if (!sub) return { error: "Não foi possível iniciar a assinatura." };

    if (method === "card") {
      if (!sub.checkout_url) {
        const pre = await createPreapproval({ subscriptionId: sub.id, reason: `ProntoProfe — ${plan.name}`, amount: price / 100, payerEmail: user.email!, backUrl: `${siteUrl()}/app/assinatura?retorno=cartao`, yearly: plan.interval === "yearly" });
        const upd = await admin.from("subscriptions").update({ provider_subscription_id: pre.id, checkout_url: pre.init_point }).eq("id", sub.id).select("checkout_url").single();
        if (upd.error) throw new Error(upd.error.message);
        sub.checkout_url = upd.data.checkout_url;
      }
      redirect(sub.checkout_url!);
    }
    const { charge } = await ensurePixCharge(admin, sub, today(), user.email!, plan.name);
    redirect(charge.checkout_url);
  } catch (e) {
    return friendly(e);
  }
}

/** Professor no Pix: abre (ou gera) a cobrança do vencimento atual. Idempotente. */
export async function payPixNow() {
  const pre = await createClient();
  const { data: { user: u0 } } = await pre.auth.getUser();
  let slug: string | null = null;
  if (u0 && hasServiceRole()) {
    const { data: s0 } = await createAdminClient().from("subscriptions").select("plan:plans(slug)").eq("user_id", u0.id).eq("billing_method", "pix").in("status", ["pending", "active", "past_due"]).maybeSingle();
    slug = (s0?.plan as unknown as { slug: string } | null)?.slug ?? null;
  }
  const g = await guard(slug);
  if ("error" in g) redirect("/app/assinatura?erro=indisponivel");
  const { user, admin } = g;
  const { data: sub } = await admin.from("subscriptions").select("*, plan:plans(name)").eq("user_id", user.id).eq("billing_method", "pix").in("status", ["pending", "active", "past_due"]).maybeSingle();
  if (!sub) redirect("/app/assinatura");
  const due = sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) : today();
  let url: string;
  try {
    const { charge } = await ensurePixCharge(admin, sub, due, user.email!, sub.plan?.name ?? "Assinatura");
    url = charge.checkout_url;
  } catch { redirect("/app/assinatura?erro=pix"); }
  redirect(url);
}

/** "Já paguei": confere no Mercado Pago na hora, sem depender do aviso automático. Só as cobranças do próprio professor. */
export async function checkPix() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/entrar");
  if (!mpConfigured() || !hasServiceRole()) redirect("/app/assinatura?erro=indisponivel");
  if (!(await allow("pix-check", user.id, 10, 600))) redirect("/app/assinatura?conferido=aguarde");
  const admin = createAdminClient();
  const { data: open } = await admin.from("charges").select("id").eq("user_id", user.id).eq("status", "pending").limit(5);
  if (!open?.length) { revalidatePath("/app", "layout"); redirect("/app/assinatura"); } // o aviso automático chegou antes
  let applied = 0, failed = false;
  for (const c of open ?? []) {
    try { applied += await reconcile({ getPayment, getAuthorizedPayment, getPreapproval, searchPayments }, billingRepo(admin), `charge:${c.id}`); }
    catch (e) { failed = true; console.error("[pix-check]", c.id, (e as Error).message); }
  }
  revalidatePath("/app", "layout");
  redirect(`/app/assinatura?${applied ? "conferido=pago" : failed ? "erro=pix" : "conferido=aguarde"}`);
}

/**
 * Cancelamento. Cartão: cancela a assinatura no Mercado Pago e CONFIRMA pela API que ficou "cancelled"
 * antes de marcar como cancelada. O acesso segue até o fim do período pago.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function cancelMySubscription(_prev: unknown, _fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  if (!hasServiceRole()) return { error: "Cancelamento indisponível no momento. Fale com o atendimento." };
  const admin: Admin = createAdminClient();
  const { data: sub } = await admin.from("subscriptions").select("*").eq("user_id", user.id).in("status", ["pending", "trialing", "active", "past_due"]).maybeSingle();
  if (!sub) return { error: "Nenhuma assinatura ativa." };
  if (sub.billing_method === "card" && sub.provider_subscription_id) {
    if (!mpConfigured()) return { error: "Cancelamento indisponível no momento. Fale com o atendimento." };
    try {
      // se já estava cancelada lá (e o aviso não chegou), o pedido é recusado: quem decide é a situação consultada em seguida
      await cancelPreapproval(sub.provider_subscription_id).catch((e) => { if (!(e instanceof MpError) || e.status >= 500) throw e; });
      const check = await getPreapproval(sub.provider_subscription_id);
      if (check.status !== "cancelled") return { error: "O Mercado Pago ainda não confirmou o cancelamento. Tente novamente em instantes." };
    } catch (e) {
      return { error: e instanceof MpError ? `Não foi possível cancelar no Mercado Pago (${e.status}). Nenhuma alteração foi feita; tente novamente.` : "Não foi possível cancelar agora." };
    }
  }
  await admin.from("charges").update({ status: "canceled" }).eq("subscription_id", sub.id).in("status", ["creating", "pending"]);
  const neverPaid = !sub.current_period_end || new Date(sub.current_period_end) < new Date();
  const upd = await admin.from("subscriptions").update({ status: neverPaid && sub.status === "pending" ? "expired" : "canceled", canceled_at: new Date().toISOString(), cancel_at_period_end: true }).eq("id", sub.id);
  if (upd.error) return { error: "Não foi possível registrar o cancelamento. Tente novamente." };
  await admin.from("audit_logs").insert({ actor_id: user.id, action: "subscription.canceled_by_user", entity: "subscription", entity_id: sub.id, details: { method: sub.billing_method } });
  revalidatePath("/app", "layout");
  redirect(`/app/assinatura?cancelada=${sub.status === "pending" && neverPaid ? "pendente" : "1"}`);
}
