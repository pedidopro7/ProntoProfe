"use server";
import { getContext } from "@/lib/session";

/** Marca a apresentação como vista na conta (vale em qualquer aparelho). */
export async function markTourSeen() {
  const ctx = await getContext();
  if (!ctx?.user) return;
  const prefs = { ...(ctx.profile?.preferences ?? {}), tour_seen_at: new Date().toISOString() };
  await ctx.supabase.from("profiles").update({ preferences: prefs }).eq("id", ctx.user.id);
}
