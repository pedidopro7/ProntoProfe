"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { normalizaWhatsapp } from "@/lib/planner-lead";

const v = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
function back(kind: "erro" | "ok", msg: string): never {
  revalidatePath("/admin/fundadoras");
  redirect(`/admin/fundadoras?${kind}=${encodeURIComponent(msg)}`);
}
// P0001 = mensagens escritas por nós no banco; o resto não vai para a tela
const msgOf = (e: { code?: string; message: string }) => {
  if (e.code === "P0001") return e.message;
  console.error("[fundadoras]", e.code, e.message);
  return "Não foi possível salvar. Confira nome, e-mail e telefone.";
};

export async function registrar(fd: FormData) {
  const { supabase } = await requireAdmin();
  const whatsapp = normalizaWhatsapp(v(fd, "whatsapp"));
  if (!/^[1-9]\d{9,10}$/.test(whatsapp)) back("erro", "WhatsApp inválido: informe o DDD e o número.");
  const { data, error } = await supabase.rpc("founder_register", {
    p_name: v(fd, "name"), p_email: v(fd, "email"), p_whatsapp: whatsapp, p_method: v(fd, "method") === "card" ? "card" : "pix",
    p_paid_on: v(fd, "paid_on") || null, p_grade: v(fd, "grade") || null, p_notes: v(fd, "notes") || null,
  });
  if (error) back("erro", msgOf(error));
  back("ok", (data as { status: string }).status);
}

export async function tentarLiberar(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("founder_retry", { p_id: v(fd, "id"), p_email: v(fd, "email") || null, p_grade: v(fd, "grade") || null });
  if (error) back("erro", msgOf(error));
  back("ok", String(data));
}

export async function cancelar(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("founder_cancel", { p_id: v(fd, "id"), p_reason: v(fd, "reason") });
  if (error) back("erro", msgOf(error));
  back("ok", "cancelada");
}
