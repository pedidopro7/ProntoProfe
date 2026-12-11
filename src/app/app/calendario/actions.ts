"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { limitMessage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

export async function addPersonalEvent(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const title = String(fd.get("title") ?? "").trim().slice(0, 120);
  const starts_on = String(fd.get("starts_on") ?? "");
  if (!user || !title || !/^\d{4}-\d{2}-\d{2}$/.test(starts_on)) return;
  const { error } = await supabase.from("personal_events").insert({ user_id: user.id, title, starts_on, notes: String(fd.get("notes") ?? "").slice(0, 1000) || null, remind: fd.get("remind") === "on" });
  if (error) redirect(`/app/calendario?erro=${encodeURIComponent(limitMessage(error) ?? "Não foi possível salvar o compromisso.")}`);
  revalidatePath("/app/calendario");
}

export async function deletePersonalEvent(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("personal_events").delete().eq("id", String(fd.get("id")));
  revalidatePath("/app/calendario");
}
