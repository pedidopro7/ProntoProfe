import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const scope = new URL(req.url).searchParams.get("scope") === "global" ? "global" : "local";
  await supabase.auth.signOut({ scope });
  return NextResponse.redirect(new URL("/", req.url), { status: 303 });
}
