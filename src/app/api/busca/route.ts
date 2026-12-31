import { NextResponse, type NextRequest } from "next/server";
import { requireTeacher } from "@/lib/session";
import { searchMaterials } from "@/lib/material-search";

/** Resultados enquanto o professor digita no Início. Exige login; só devolve o que a RLS permite. */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  const ctx = await requireTeacher();
  const { rows, count } = q.length < 2 ? { rows: [], count: 0 } : await searchMaterials(ctx, q, 5);
  const items = rows.map(({ id, title, cover_url, subject }) => ({ id, title, cover_url, subject }));
  return NextResponse.json({ items, count }, { headers: { "Cache-Control": "private, no-store" } });
}
