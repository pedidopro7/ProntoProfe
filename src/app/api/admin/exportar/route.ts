import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
// células que começam com = + - @ viram texto (evita fórmulas maliciosas ao abrir no Excel/Sheets)
const esc = (v: unknown) => { let s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const tipo = new URL(req.url).searchParams.get("tipo");
  const table = tipo === "auditoria" ? "audit_logs" : tipo === "downloads" ? "downloads" : tipo === "planner" ? "leads_planner" : tipo === "fundadoras" ? "founders" : "payments";
  // o banco devolve no máximo 1000 linhas por consulta: busca em páginas para a planilha não sair cortada
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    const { data, error } = await supabase.from(table).select("*").order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) return NextResponse.json({ error: "db" }, { status: 500 });
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  return new NextResponse("﻿" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${table}.csv"`, "Cache-Control": "no-store" } });
}
