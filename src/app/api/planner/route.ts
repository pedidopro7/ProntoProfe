import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";
import { leadSchema } from "@/lib/planner-lead";
import { precoPlanner } from "@/lib/planner-preco";

export const dynamic = "force-dynamic";

/** Pedido público do Planner 2027. Só insere: visitante nunca lê nem altera pedidos (RLS em leads_planner). */
export async function POST(req: NextRequest) {
  const json = req.headers.get("accept")?.includes("application/json");
  const reply = (status: number, erro?: string, extra?: object) => json
    ? NextResponse.json(erro ? { ok: false, erro } : { ok: true, ...extra }, { status })
    : new NextResponse(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Planner 2027</title><p>${erro ?? "Pedido recebido! Vamos preparar seu planner e enviar por WhatsApp e e-mail."}</p><p><a href="/planner2027">Voltar</a></p>`, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });

  let form: FormData;
  try { form = await req.formData(); } catch { return reply(400, "Não foi possível ler o formulário."); }
  if (form.get("site")) return reply(200); // campo invisível: só robôs preenchem
  const parsed = leadSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return reply(400, parsed.error.issues[0].message);
  // limite por IP folgado: uma escola inteira pode sair pela mesma rede
  if (!(await allow("planner-ip", await clientIp(), 60, 3600)) || !(await allow("planner-email", parsed.data.email, 5, 86400))) return reply(429, TOO_MANY);

  const admin = createAdminClient();
  const [{ data, error }, preco] = await Promise.all([admin.from("leads_planner").insert(parsed.data).select("id").single(), json ? precoPlanner(admin).catch(() => null) : null]);
  if (error) {
    console.error("[planner] falha ao salvar pedido", error.code); // sem dados pessoais no log
    return reply(500, "Não foi possível salvar seu pedido agora. Tente de novo em alguns minutos.");
  }
  return reply(200, undefined, { id: data.id, preco: preco?.texto ?? null }); // id: só para gravar a pesquisa opcional
}
