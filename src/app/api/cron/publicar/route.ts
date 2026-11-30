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
  const { data: expired } = await admin.from("subscriptions").update({ status: "expired" }).eq("status", "canceled").lt("current_period_end", now).select("id");
  await admin.from("rate_limits").delete().lt("window_start", new Date(Date.now() - 2 * 864e5).toISOString());
  return NextResponse.json({ published, expired: expired?.length ?? 0 });
}
