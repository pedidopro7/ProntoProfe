import { clientIp } from "@/lib/rate-limit";
import { NextResponse, type NextRequest } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { personalizePdf } from "@/lib/watermark";
import { hmac } from "@/lib/security";
import { abbreviateName, dateBR, slugify } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONTENT_ROOT = path.join(process.cwd(), "content");

const MAX_RESPONSE_BYTES = 4_400_000;

async function loadOriginal(bucket: string, p: string): Promise<Uint8Array> {
  if (bucket === "bundled") {
    // materiais demonstrativos versionados no repositório (fora de /public)
    const full = path.normalize(path.join(CONTENT_ROOT, p));
    if (!full.startsWith(CONTENT_ROOT + path.sep)) throw new Error("caminho inválido");
    return new Uint8Array(await readFile(full));
  }
  if (!hasServiceRole()) throw new Error("STORAGE_NAO_CONFIGURADO");
  const { data, error } = await createAdminClient().storage.from(bucket).download(p);
  if (error || !data) throw new Error("arquivo não encontrado");
  return new Uint8Array(await data.arrayBuffer());
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const role = url.searchParams.get("arquivo") ?? "main";
  const inline = url.searchParams.get("imprimir") === "1"; // abre no navegador para imprimir
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Material inválido." }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL(`/entrar?next=/app/material/${id}`, req.url));

  const ip = await clientIp(); // x-real-ip da Vercel (x-forwarded-for pode vir do cliente)
  const ua = req.headers.get("user-agent") ?? "";
  const device = req.cookies.get("pp_device")?.value ?? crypto.randomUUID();

  const { data, error } = await supabase.rpc("register_download", {
    p_material: id, p_file_role: role, p_ip_hash: hmac(ip), p_user_agent: ua.slice(0, 300), p_device_hash: hmac(device),
  });
  if (error) {
    if (error.message.includes("ASSINATURA_NECESSARIA")) return NextResponse.redirect(new URL("/app/assinatura?motivo=download", req.url), 303);
    if (error.message.includes("LIMITE_MENSAL")) return NextResponse.redirect(new URL(`/app/material/${id}`, req.url), 303);
    const status = error.code === "42501" ? 403 : error.code === "P0003" ? 429 : 400;
    return new NextResponse(errorPage(error.message), { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  const info = data as { code: string; license_code: string; full_name: string | null; bucket: string; path: string; title: string; slug: string; watermark: { show_name?: string } };

  try {
    const original = await loadOriginal(info.bucket, info.path);
    const holder = info.watermark?.show_name === "none" ? "" : info.watermark?.show_name === "full" ? (info.full_name ?? "") : abbreviateName(info.full_name);
    const pdf = await personalizePdf(original, { holder, licenseCode: info.license_code, downloadCode: info.code, date: dateBR(new Date()) });
    // A resposta de uma função da Vercel é limitada a 4,5 MB: acima disso o professor receberia erro genérico.
    if (pdf.byteLength > MAX_RESPONSE_BYTES) throw new Error(`PDF_GRANDE:${pdf.byteLength}`);
    const suffix = role === "answer_key" ? "-guia-do-professor" : role === "main_bw" ? "-pb" : role === "coloring" ? "-para-colorir" : "";
    const res = new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="prontoprofe-${slugify(info.slug || info.title)}${suffix}.pdf"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
    if (!req.cookies.get("pp_device")) res.cookies.set("pp_device", device, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
    return res;
  } catch (e) {
    // O download já foi registrado (e contou na cota) antes de carregar o arquivo: desfaz o registro para não
    // consumir a cota de quem não recebeu nada, e deixa o motivo no log.
    console.error("[download] falha ao preparar", { material: id, role, code: info.code, error: e instanceof Error ? e.message : String(e) });
    if (hasServiceRole()) {
      const del = await createAdminClient().from("downloads").delete().eq("code", info.code).eq("user_id", user.id);
      if (del.error) console.error("[download] falha ao desfazer registro", info.code, del.error.message);
    }
    const msg = e instanceof Error && e.message === "STORAGE_NAO_CONFIGURADO"
      ? "O armazenamento de arquivos ainda está sendo configurado. Tente novamente mais tarde."
      : "Não foi possível preparar o arquivo agora. Tente novamente.";
    return new NextResponse(errorPage(msg), { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

function errorPage(msg: string) {
  const safe = msg.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ProntoProfe</title>
<body style="font-family:system-ui;background:#FFF2E5;color:#0B2D5B;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center">
<div><h1 style="font-size:20px">Não foi possível baixar</h1><p style="color:#5b6577">${safe}</p><p><a href="javascript:history.back()" style="color:#0B2D5B;font-weight:700">← Voltar</a></p></div></body>`;
}
