import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";
import { pesquisaSchema } from "@/lib/planner-lead";
import { precoPlanner } from "@/lib/planner-preco";

export const dynamic = "force-dynamic";

/**
 * Pesquisa opcional após o pedido. O id (aleatório) só é devolvido a quem fez o pedido;
 * com ele dá para gravar respostas por 24 h, nunca ler nem alterar os dados pessoais.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, erro: "Resposta inválida." }, { status: 400 }); }
  const p = pesquisaSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ ok: false, erro: p.error.issues[0].message }, { status: 400 });
  if (!(await allow("pesquisa-ip", await clientIp(), 240, 3600))) return NextResponse.json({ ok: false, erro: TOO_MANY }, { status: 429 });

  const preco = p.data.pagaria ? p.data.preco ?? null : null; // a pergunta do preço só existe para quem disse sim
  const admin = createAdminClient();
  const { data, error } = await admin.from("leads_planner").update({
    pesquisa_pagaria: p.data.pagaria, pesquisa_preco: preco,
    pesquisa_preco_cents: preco === null ? null : (await precoPlanner(admin))?.cents ?? null,
    pesquisa_dificuldade: p.data.dificuldade || null, pesquisa_em: new Date().toISOString(),
  }).eq("id", p.data.id).gt("created_at", new Date(Date.now() - 864e5).toISOString()).select("id");
  if (error) { console.error("[planner] falha ao salvar pesquisa", error.code); return NextResponse.json({ ok: false, erro: "Não foi possível salvar agora." }, { status: 500 }); }
  if (!data.length) return NextResponse.json({ ok: false, erro: "Pedido não encontrado." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
