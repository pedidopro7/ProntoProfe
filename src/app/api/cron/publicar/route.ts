import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Publica materiais agendados e expira assinaturas vencidas. Chamado pelo Vercel Cron. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasServiceRole()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const admin = createAdminClient();
  const { data: published } = await admin.rpc("publish_due_materials");
  const now = new Date().toISOString();
  const { data: grace } = await admin.from("app_settings").select("value").eq("key", "billing").maybeSingle();
  const graceDays = Number((grace?.value as { grace_days?: number } | null)?.grace_days ?? 3);
  const { data: expired, error: e1 } = await admin.from("subscriptions").update({ status: "expired" }).eq("status", "canceled").lt("current_period_end", now).select("id");
  const { data: overdue, error: e2 } = await admin.from("subscriptions").update({ status: "expired" }).eq("status", "past_due")
    .lt("current_period_end", new Date(Date.now() - graceDays * 864e5).toISOString()).select("id");
  if (e1 || e2) { console.error("[cron] falha ao expirar assinaturas", e1?.message, e2?.message); return NextResponse.json({ error: "db" }, { status: 500 }); }
  await admin.from("rate_limits").delete().lt("window_start", new Date(Date.now() - 2 * 864e5).toISOString());
  console.log("[cron] ok", { published, expired: (expired?.length ?? 0) + (overdue?.length ?? 0) });
  return NextResponse.json({ published, expired: (expired?.length ?? 0) + (overdue?.length ?? 0) });
}
