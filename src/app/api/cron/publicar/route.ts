import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { mpConfigured, cancelPreapproval, getPayment, getAuthorizedPayment, getPreapproval, searchPayments } from "@/lib/mercadopago";
import { billingRepo, ensurePixCharge } from "@/lib/billing";
import { reconcile } from "@/lib/mp-webhook";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Rotina diária: publica agendados, confere pagamentos cujo aviso não chegou, expira assinaturas, gera a cobrança Pix de cada vencimento e expira Pix vencidos. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasServiceRole()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();
  const { data: published } = await admin.rpc("publish_due_materials");
  const { data: cfg } = await admin.from("app_settings").select("value").eq("key", "billing").maybeSingle();
  const billing = (cfg?.value ?? {}) as { grace_days?: number; pix_days_before_due?: number };
  const graceDays = Number(billing.grace_days ?? 3);

  // antes de marcar atrasos: pagamentos aprovados no Mercado Pago que não chegaram por aviso
  let recovered = 0;
  if (mpConfigured()) {
    const since = new Date(Date.now() - 15 * 864e5).toISOString();
    const [{ data: pend }, { data: cards }] = await Promise.all([
      admin.from("charges").select("id").eq("status", "pending").gte("created_at", since).order("created_at", { ascending: false }).limit(100),
      admin.from("subscriptions").select("id").eq("billing_method", "card")
        .or(`and(status.eq.pending,created_at.gte.${since}),and(status.in.(active,past_due),current_period_end.lt.${nowIso})`).limit(100),
    ]);
    const until = Date.now() + 12_000, api = { getPayment, getAuthorizedPayment, getPreapproval, searchPayments }, repo = billingRepo(admin);
    for (const ref of [...(pend ?? []).map((c) => `charge:${c.id}`), ...(cards ?? []).map((s) => `sub:${s.id}`)]) {
      if (Date.now() > until) { console.error("[cron] conferência interrompida pelo tempo"); break; }
      try { recovered += await reconcile(api, repo, ref); } catch (e) { console.error("[cron] conferência", ref, (e as Error).message); }
    }
  }

  const { data: expired, error: e1 } = await admin.from("subscriptions").update({ status: "expired" }).eq("status", "canceled").lt("current_period_end", nowIso).select("id");
  // vencida sem pagamento: active → past_due; past_due além da carência → expired
  const { data: overdue, error: e2 } = await admin.from("subscriptions").update({ status: "past_due" }).eq("status", "active").lt("current_period_end", nowIso).select("id");
  const { data: lapsed, error: e3 } = await admin.from("subscriptions").update({ status: "expired" }).eq("status", "past_due")
    .lt("current_period_end", new Date(Date.now() - graceDays * 864e5).toISOString()).select("id");
  const { data: oldCharges, error: e4 } = await admin.from("charges").update({ status: "expired" }).eq("status", "pending").lt("expires_at", nowIso).select("id");
  if (e4) console.error("[cron] falha ao expirar cobranças", e4.message);
  if (e1 || e2 || e3) { console.error("[cron] falha ao atualizar assinaturas", e1?.message, e2?.message, e3?.message); return NextResponse.json({ error: "db" }, { status: 500 }); }

  // checkout com cupom abandonado há mais de 11 dias (o link do Pix dura 10): encerra e devolve a vaga do cupom
  const { data: stale, error: e6 } = await admin.from("subscriptions").select("id,provider_subscription_id").eq("status", "pending").not("coupon_id", "is", null)
    .lt("created_at", new Date(Date.now() - 11 * 864e5).toISOString()).limit(50);
  if (e6) console.error("[cron] cupons abandonados", e6.message);
  for (const s of stale ?? []) {
    try {
      if (s.provider_subscription_id) await cancelPreapproval(s.provider_subscription_id);
      const { data: done } = await admin.from("subscriptions").update({ status: "expired" }).eq("id", s.id).eq("status", "pending").select("id");
      if (done?.length) await admin.from("charges").update({ status: "canceled" }).eq("subscription_id", s.id).in("status", ["creating", "pending"]);
    } catch (e) { console.error("[cron] cupom abandonado", s.id, (e as Error).message); }
  }

  // fundadoras aguardando a professora criar/confirmar a conta (até 50 vagas)
  let founders = 0;
  const { data: waiting, error: e5 } = await admin.from("founders").select("id").is("activated_at", null).is("canceled_at", null);
  if (e5) console.error("[cron] fundadoras", e5.message);
  for (const f of waiting ?? []) {
    const { data: st, error } = await admin.rpc("founder_try_activate", { p_id: f.id });
    if (error) console.error("[cron] fundadora", f.id, error.message);
    else if (st === "activated") founders++;
  }

  // Pix: nova cobrança a cada vencimento (idempotente por assinatura + vencimento)
  let pixCreated = 0, pixFailed = 0, pixSkipped = 0, pixDeferred = 0;
  if (mpConfigured()) {
    const limit = new Date(Date.now() + Number(billing.pix_days_before_due ?? 5) * 864e5).toISOString();
    const { data: due } = await admin.from("subscriptions").select("id,user_id,price_cents,current_period_end,plan:plans(name)")
      .eq("billing_method", "pix").in("status", ["active", "past_due"]).lte("current_period_end", limit)
      .order("current_period_end", { ascending: true }).limit(1000);
    const started = Date.now();
    for (const s of due ?? []) {
      // orçamento de tempo: o restante fica para a próxima execução (idempotente) — nunca estoura maxDuration
      if (Date.now() - started > 32_000) { pixDeferred = (due?.length ?? 0) - pixCreated - pixFailed - pixSkipped; break; }
      try {
        const dueDate = new Date(s.current_period_end).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
        // já existe cobrança viva para este vencimento? pula sem chamar Auth nem Mercado Pago
        const { data: live } = await admin.from("charges").select("status,expires_at").eq("subscription_id", s.id).eq("due_date", dueDate).in("status", ["pending", "paid"]).maybeSingle();
        if (live && (live.status === "paid" || (live.expires_at && new Date(live.expires_at) > new Date()))) { pixSkipped++; continue; }
        const { data: u } = await admin.auth.admin.getUserById(s.user_id);
        const r = await ensurePixCharge(admin, s, dueDate, u.user?.email ?? "", (s.plan as unknown as { name: string } | null)?.name ?? "Assinatura");
        if (!r.reused) {
          pixCreated++;
          await admin.from("notifications").insert({ user_id: s.user_id, title: "Sua cobrança Pix está disponível", body: `Vencimento em ${dueDate.split("-").reverse().join("/")}.`, link: "/app/assinatura", category: "billing" });
        }
      } catch (e) { pixFailed++; console.error("[cron] pix", s.id, (e as Error).message); }
    }
  }
  await admin.from("rate_limits").delete().lt("window_start", new Date(Date.now() - 2 * 864e5).toISOString());
  const out = { published, founders, recovered, expired: (expired?.length ?? 0) + (lapsed?.length ?? 0), past_due: overdue?.length ?? 0, pix_created: pixCreated, pix_failed: pixFailed, pix_deferred: pixDeferred, pix_expired: oldCharges?.length ?? 0 };
  console.log("[cron] ok", out);
  return NextResponse.json(out, { status: pixFailed ? 207 : 200 });
}
