"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";

/** Pedido de exclusão do titular (LGPD): apaga o registro definitivamente. */
export async function excluirPedido(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("leads_planner").delete().eq("id", String(fd.get("id")));
  if (error) throw new Error("Não foi possível excluir o pedido.");
  revalidatePath("/admin/planner");
}

export async function marcarEnviado(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("leads_planner").update({ enviado_em: fd.get("enviado") === "1" ? new Date().toISOString() : null }).eq("id", String(fd.get("id")));
  if (error) throw new Error("Não foi possível atualizar o pedido.");
  revalidatePath("/admin/planner");
}
