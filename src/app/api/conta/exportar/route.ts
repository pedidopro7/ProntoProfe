import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const q = (t: string, col = "user_id") => supabase.from(t).select("*").eq(col, user.id);
  const [profile, grades, requests, subs, pays, favs, cols, downloads, plans, reports, events, consents, tickets, devices] = await Promise.all([
    q("profiles", "id"), q("teacher_grades"), q("grade_change_requests"), q("subscriptions"), q("payments"), q("favorites"),
    supabase.from("collections").select("*, collection_items(*)").eq("user_id", user.id), q("downloads"), q("lesson_plans"), q("reports"),
    q("personal_events"), q("consents"), q("support_tickets"), q("user_devices"),
  ]);
  const body = {
    exported_at: new Date().toISOString(), account: { id: user.id, email: user.email, created_at: user.created_at },
    profile: profile.data, teacher_grades: grades.data, grade_change_requests: requests.data, subscriptions: subs.data, payments: pays.data,
    favorites: favs.data, collections: cols.data, downloads: downloads.data, lesson_plans: plans.data, reports: reports.data,
    personal_events: events.data, consents: consents.data, support_tickets: tickets.data, devices: devices.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="prontoprofe-meus-dados.json"', "Cache-Control": "no-store" },
  });
}
