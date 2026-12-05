import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import { createPixPreference } from "@/lib/mercadopago";
import type { BillingRepo, Sub } from "@/lib/mp-webhook";

type Admin = ReturnType<typeof createAdminClient>;
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const must = (r: { error: { message: string } | null }, what: string) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); };

/** Repositório Supabase para o webhook: falhas lançam erro (nunca silenciadas). */
export function billingRepo(admin: Admin): BillingRepo {
  const sel = "id,user_id,status,price_cents,provider_subscription_id";
  const one = async (col: string, v: string) => { const r = await admin.from("subscriptions").select(sel).eq(col, v).maybeSingle(); must(r, "consulta assinatura"); return r.data as Sub | null; };
  return {
    subById: (id) => one("id", id),
    subByPreapproval: (id) => one("provider_subscription_id", id),
    chargeById: async (id) => { const r = await admin.from("charges").select("id,subscription_id,amount_cents,status").eq("id", id).maybeSingle(); must(r, "consulta cobrança"); return r.data; },
    linkPreapproval: async (subId, pid) => must(await admin.from("subscriptions").update({ provider_subscription_id: pid }).eq("id", subId), "vincular preapproval"),
    applyPayment: async (a) => {
      const r = await admin.rpc("billing_apply_payment", { p_subscription: a.subscriptionId, p_provider_payment_id: a.paymentId, p_status: a.status, p_amount_cents: a.amountCents, p_method: a.method, p_paid_at: a.paidAt, p_charge: a.chargeId });
      must(r, "aplicar pagamento");
      return String(r.data);
    },
    markCanceledByProvider: async (subId) => must(await admin.from("subscriptions").update({ status: "canceled", canceled_at: new Date().toISOString(), cancel_at_period_end: true }).eq("id", subId), "cancelar assinatura"),
  };
}

/**
 * Garante UMA cobrança Pix por assinatura e vencimento.
 * O índice único (subscription_id, due_date) impede duplicatas mesmo com cliques simultâneos ou cron repetido;
 * a preferência no Mercado Pago usa a cobrança como chave de idempotência.
 */
export async function ensurePixCharge(admin: Admin, sub: { id: string; user_id: string; price_cents: number }, dueDate: string, payerEmail: string, planName: string) {
  const findLive = () => admin.from("charges").select("*").eq("subscription_id", sub.id).eq("due_date", dueDate).in("status", ["creating", "pending", "paid"]).maybeSingle();
  let { data: charge } = await findLive();
  if (charge?.status === "paid") return { charge, reused: true };
  if (charge?.status === "pending" && charge.checkout_url && (!charge.expires_at || new Date(charge.expires_at) > new Date())) return { charge, reused: true };
  if (charge?.status === "pending") { // expirou: encerra e gera nova para o mesmo vencimento
    await admin.from("charges").update({ status: "expired" }).eq("id", charge.id);
    charge = null;
  }
  if (!charge) {
    const ins = await admin.from("charges").insert({ subscription_id: sub.id, user_id: sub.user_id, amount_cents: sub.price_cents, due_date: dueDate, status: "creating" }).select("*").single();
    if (ins.error) {
      if (ins.error.code !== "23505") throw new Error(`criar cobrança: ${ins.error.message}`);
      charge = (await findLive()).data; // outra requisição criou ao mesmo tempo
      if (charge?.checkout_url) return { charge, reused: true };
    } else charge = ins.data;
  }
  if (!charge) throw new Error("cobrança não encontrada após criação");
  const expiresAt = new Date(Math.max(new Date(dueDate + "T23:59:59-03:00").getTime(), Date.now()) + 10 * 864e5);
  const pref = await createPixPreference({
    chargeId: charge.id, title: `ProntoProfe — ${planName} (venc. ${dueDate.split("-").reverse().join("/")})`, amount: charge.amount_cents / 100,
    payerEmail, notificationUrl: `${siteUrl()}/api/webhooks/mercadopago?source_news=webhooks`, backUrl: `${siteUrl()}/app/assinatura`, expiresAt,
  });
  const upd = await admin.from("charges").update({ status: "pending", provider_preference_id: pref.id, checkout_url: pref.init_point, expires_at: expiresAt.toISOString() }).eq("id", charge.id).select("*").single();
  must(upd, "salvar cobrança");
  return { charge: upd.data, reused: false };
}
