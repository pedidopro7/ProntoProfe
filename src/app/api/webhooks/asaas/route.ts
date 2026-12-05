import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { processAsaasEvent, eventKey, type AsaasPayload, type BillingRepo, type SubRow } from "@/lib/asaas-webhook";
import { timingSafeEqualStr } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Admin = ReturnType<typeof createAdminClient>;

/** Repositório Supabase: toda falha de gravação lança erro (nunca é silenciada). */
function supabaseRepo(admin: Admin): BillingRepo {
  const must = (r: { error: { message: string } | null }, what: string) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); };
  const find = async (col: "id" | "provider_subscription_id", v: string): Promise<SubRow | null> => {
    const r = await admin.from("subscriptions").select("id,user_id,status,provider_subscription_id,current_period_start,current_period_end,plan:plans(interval)").eq(col, v).maybeSingle();
    must(r, "consulta assinatura");
    if (!r.data) return null;
    const d = r.data as unknown as SubRow & { plan: { interval: string } | null };
    return { ...d, interval: d.plan?.interval === "yearly" ? "yearly" : "monthly" };
  };
  return {
    findSubByProviderId: (v) => find("provider_subscription_id", v),
    findSubById: (v) => find("id", v),
    linkProvider: async (id, pid) => must(await admin.from("subscriptions").update({ provider_subscription_id: pid }).eq("id", id), "vincular assinatura"),
    upsertPayment: async (row) => must(await admin.from("payments").upsert(row, { onConflict: "provider_payment_id" }), "gravar pagamento"),
    updateSub: async (id, patch) => must(await admin.from("subscriptions").update(patch).eq("id", id), "atualizar assinatura"),
    notify: async (user_id, title, body) => { await admin.from("notifications").insert({ user_id, title, body, link: "/app/assinatura", category: "billing" }); }, // não crítico
  };
}

export async function POST(req: NextRequest) {
  const expected = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!expected || !hasServiceRole()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  if (!timingSafeEqualStr(req.headers.get("asaas-access-token") ?? "", expected)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: AsaasPayload;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }
  if (!body?.event) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const admin = createAdminClient();
  const key = eventKey(body);
  const ins = await admin.from("webhook_events").insert({ provider: "asaas", event_id: key, event_type: body.event, payload: body }).select("id").maybeSingle();
  if (ins.error) {
    if (ins.error.code !== "23505") return NextResponse.json({ error: "db" }, { status: 500 });
    const prev = await admin.from("webhook_events").select("processed_at").eq("provider", "asaas").eq("event_id", key).single();
    if (prev.data?.processed_at) return NextResponse.json({ ok: true, duplicate: true });
    // reentrega de evento que falhou antes: reprocessa
  }

  try {
    const result = await processAsaasEvent(supabaseRepo(admin), body);
    const done = await admin.from("webhook_events").update({
      processed_at: result.outcome === "unknown_subscription" ? null : new Date().toISOString(),
      error: result.outcome === "unknown_subscription" ? result.detail : result.outcome === "ignored" ? `ignorado: ${result.detail}` : null,
    }).eq("provider", "asaas").eq("event_id", key);
    if (done.error) throw new Error(`marcar evento: ${done.error.message}`);
    // assinatura desconhecida: 200 para não travar a fila do Asaas com eventos de outra origem; fica registrado como não processado
    return NextResponse.json({ ok: result.outcome !== "unknown_subscription", outcome: result.outcome });
  } catch (e) {
    console.error("[asaas-webhook] falha", key, (e as Error).message);
    await admin.from("webhook_events").update({ error: (e as Error).message.slice(0, 500), processed_at: null }).eq("provider", "asaas").eq("event_id", key);
    return NextResponse.json({ ok: false, error: "processing_failed" }, { status: 500 }); // Asaas reenvia
  }
}
