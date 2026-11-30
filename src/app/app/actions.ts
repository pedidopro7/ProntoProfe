"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function uid() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  return { supabase, userId: user.id };
}

export async function toggleFavorite(materialId: string, on: boolean) {
  const { supabase, userId } = await uid();
  if (on) await supabase.from("favorites").upsert({ user_id: userId, material_id: materialId });
  else await supabase.from("favorites").delete().eq("user_id", userId).eq("material_id", materialId);
  revalidatePath(`/app/material/${materialId}`);
  revalidatePath("/app/biblioteca");
}

export async function createCollection(fd: FormData) {
  const { supabase, userId } = await uid();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  await supabase.from("collections").insert({ user_id: userId, name });
  revalidatePath("/app/biblioteca");
}

export async function renameCollection(fd: FormData) {
  const { supabase } = await uid();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (name) await supabase.from("collections").update({ name }).eq("id", String(fd.get("id")));
  revalidatePath("/app/biblioteca");
}

export async function deleteCollection(fd: FormData) {
  const { supabase } = await uid();
  await supabase.from("collections").delete().eq("id", String(fd.get("id")));
  revalidatePath("/app/biblioteca");
}

export async function addToCollection(fd: FormData) {
  const { supabase } = await uid();
  const materialId = String(fd.get("material_id"));
  const { error } = await supabase.from("collection_items").upsert({ collection_id: String(fd.get("collection_id")), material_id: materialId });
  if (error) throw new Error("Não foi possível adicionar.");
  revalidatePath(`/app/material/${materialId}`);
  revalidatePath("/app/biblioteca");
}

export async function removeFromCollection(fd: FormData) {
  const { supabase } = await uid();
  await supabase.from("collection_items").delete().eq("collection_id", String(fd.get("collection_id"))).eq("material_id", String(fd.get("material_id")));
  revalidatePath("/app/biblioteca");
}

export async function markAllNotificationsRead() {
  const { supabase, userId } = await uid();
  const { data } = await supabase.from("notifications").select("id").limit(200);
  if (data?.length) await supabase.from("notification_reads").upsert(data.map((n) => ({ notification_id: n.id, user_id: userId })));
  revalidatePath("/app", "layout");
}
