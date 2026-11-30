import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { mapPaymentStatus } from "@/lib/asaas";
import { subscriptionEffect } from "@/lib/billing-events";
import { timingSafeEqualStr } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Payload = {
  id?: string; event: string;
  payment?: { id: string; subscription?: string; externalReference?: string; value: number; netValue?: number; billingType?: string; status: string; dueDate?: string; paymentDate?: string; confirmedDate?: string; invoiceUrl?: string };
  subscription?: { id: string; externalReference?: string };
};

export async function POST(req: NextRequest) {
  const expected = process.env.ASAAS_WEBHOOK_TOKEN;
  const token = req.headers.get("asaas-access-token") ?? "";
  if (!expected || !hasServiceRole()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  if (!timingSafeEqualStr(token, expected)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: Payload;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }
  if (!body?.event) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const admin = createAdminClient();
  const eventId = body.id ?? `${body.event}:${body.payment?.id ?? body.subscription?.id}:${body.payment?.status ?? ""}`;

  // Idempotência: o mesmo evento só é processado uma vez
  const { data: inserted, error: insErr } = await admin.from("webhook_events")
    .insert({ provider: "asaas", event_id: eventId, event_type: body.event, payload: body }).select("id").maybeSingle();
  if (insErr) {
    if (insErr.code === "23505") {
      const { data: prev } = await admin.from("webhook_events").select("processed_at").eq("provider", "asaas").eq("event_id", eventId).single();
      if (prev?.processed_at) return NextResponse.json({ ok: true, duplicate: true });
    } else return NextResponse.json({ error: "db" }, { status: 500 });
  }

  try {
    const providerSubId = body.payment?.subscription ?? body.subscription?.id;
    const { data: sub } = providerSubId
      ? await admin.from("subscriptions").select("id,user_id,plan:plans(interval)").eq("provider_subscription_id", providerSubId).maybeSingle()
      : { data: null };
    if (!sub) throw new Error(`assinatura não encontrada: ${providerSubId}`);
    const cycle = ((sub.plan as unknown as { interval: string })?.interval === "yearly" ? "yearly" : "monthly") as "monthly" | "yearly";

    if (body.payment) {
      const p = body.payment;
      const status = mapPaymentStatus(p.status);
      await admin.from("payments").upsert({
        provider: "asaas", provider_payment_id: p.id, subscription_id: sub.id, user_id: sub.user_id,
        amount_cents: Math.round(p.value * 100), net_amount_cents: p.netValue != null ? Math.round(p.netValue * 100) : null,
        billing_type: p.billingType ?? null, status, due_date: p.dueDate ?? null,
        paid_at: ["confirmed", "received"].includes(status) ? new Date(p.confirmedDate ?? p.paymentDate ?? Date.now()).toISOString() : null,
        invoice_url: p.invoiceUrl ?? null,
      }, { onConflict: "provider_payment_id" });
    }

    const eff = subscriptionEffect(body.event, body.payment, cycle);
    if (eff?.status) {
      const patch: Record<string, unknown> = { status: eff.status };
      if (eff.periodStart) patch.current_period_start = eff.periodStart;
      if (eff.periodEnd) patch.current_period_end = eff.periodEnd;
      if (eff.status === "canceled") patch.canceled_at = new Date().toISOString();
      await admin.from("subscriptions").update(patch).eq("id", sub.id);
      const msg = eff.status === "active" ? ["Pagamento confirmado", "Sua assinatura está ativa. Bom trabalho!"]
        : eff.status === "past_due" ? ["Pagamento em atraso", "Regularize a fatura para manter seu acesso."] : null;
      if (msg) await admin.from("notifications").insert({ user_id: sub.user_id, title: msg[0], body: msg[1], link: "/app/assinatura", category: "billing" });
    }
    await admin.from("webhook_events").update({ processed_at: new Date().toISOString(), error: null }).eq("provider", "asaas").eq("event_id", eventId);
    return NextResponse.json({ ok: true, id: inserted?.id });
  } catch (e) {
    await admin.from("webhook_events").update({ error: (e as Error).message }).eq("provider", "asaas").eq("event_id", eventId);
    // 200 para eventos que não pertencem a nenhuma assinatura (evita fila travada no gateway); erro fica registrado
    return NextResponse.json({ ok: false, error: (e as Error).message });
  }
}
