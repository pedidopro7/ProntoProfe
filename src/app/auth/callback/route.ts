import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Retorno dos links de e-mail (confirmação e recuperação) no fluxo PKCE.
 * O código só pode ser trocado no MESMO navegador que iniciou o fluxo. Se o professor abrir o e-mail em outro
 * aparelho, a conta já foi confirmada pelo Supabase; então orientamos a entrar em vez de mostrar "link inválido".
 */
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const nextRaw = searchParams.get("next") ?? "/app";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/app";
  const recovery = next.startsWith("/redefinir-senha");
  if (searchParams.get("error_description") || searchParams.get("error")) {
    return NextResponse.redirect(`${origin}/entrar?erro=${recovery ? "recuperacao" : "link"}`);
  }
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return NextResponse.redirect(`${origin}/entrar?${recovery ? "erro=recuperacao-dispositivo" : "confirmado=1"}`);
  }
  return NextResponse.redirect(`${origin}/entrar?erro=link`);
}
