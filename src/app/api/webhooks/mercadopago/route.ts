import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { getPayment, getAuthorizedPayment, getPreapproval, mpConfigured, MpError } from "@/lib/mercadopago";
import { processMpNotification, notificationKey, notificationTopic, type MpNotification } from "@/lib/mp-webhook";
import { verifyMpSignature } from "@/lib/mp-signature";
import { billingRepo } from "@/lib/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret || !mpConfigured() || !hasServiceRole()) return NextResponse.json({ error: "not configured" }, { status: 503 });

  let body: MpNotification;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }
  const url = new URL(req.url);
  const dataId = url.searchParams.get("data.id") ?? (body?.data?.id != null ? String(body.data.id) : null);
  const valid = verifyMpSignature({ signature: req.headers.get("x-signature"), requestId: req.headers.get("x-request-id"), dataId, secret, maxAgeSeconds: 60 * 60 * 24 });
  if (!valid) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  // o id assinado (query) precisa ser o mesmo processado (corpo): impede reaproveitar uma assinatura válida com outro id
  const bodyId = body?.data?.id != null ? String(body.data.id) : null;
  if (bodyId && dataId && bodyId.toLowerCase() !== dataId.toLowerCase()) return NextResponse.json({ error: "data id mismatch" }, { status: 401 });
  if (!notificationTopic(body)) return NextResponse.json({ ok: true, ignored: true });

  const admin = createAdminClient();
  const key = notificationKey(body);
  const ins = await admin.from("webhook_events").insert({ provider: "mercadopago", event_id: key, event_type: notificationTopic(body), payload: body });
  if (ins.error && ins.error.code !== "23505") return NextResponse.json({ error: "db" }, { status: 500 });
  // Mesmo duplicada, a notificação é reprocessada: o estado vem da API e a aplicação é idempotente no banco.

  try {
    const r = await processMpNotification({ getPayment, getAuthorizedPayment, getPreapproval }, billingRepo(admin), body);
    const notProcessed = r.outcome.startsWith("unknown");
    const done = await admin.from("webhook_events").update({
      processed_at: notProcessed ? null : new Date().toISOString(),
      error: ["applied", "reactivated", "refunded", "recorded", "canceled", "duplicate"].includes(r.outcome) ? null : `${r.outcome}${r.detail ? `: ${r.detail}` : ""}`.slice(0, 500),
    }).eq("provider", "mercadopago").eq("event_id", key);
    if (done.error) throw new Error(`marcar evento: ${done.error.message}`);
    console.log("[mp-webhook]", key, r.outcome, r.detail ?? "");
    return NextResponse.json({ ok: !notProcessed, outcome: r.outcome });
  } catch (e) {
    const msg = e instanceof MpError ? `API Mercado Pago ${e.status}: ${e.message}` : (e as Error).message;
    console.error("[mp-webhook] falha", key, msg);
    await admin.from("webhook_events").update({ error: msg.slice(0, 500), processed_at: null }).eq("provider", "mercadopago").eq("event_id", key);
    return NextResponse.json({ ok: false, error: "processing_failed" }, { status: 500 });
  }
}
