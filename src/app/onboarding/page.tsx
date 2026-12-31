import { redirect } from "next/navigation";
import { getContext } from "@/lib/session";
import { Logo } from "@/components/logo";
import { OnboardingWizard } from "./wizard";

export const metadata = { title: "Bem-vindo(a)" };

export default async function Page() {
  const ctx = await getContext();
  if (!ctx) redirect("/entrar");
  if (ctx.profile.onboarded_at) redirect("/app");
  const { supabase } = ctx;
  const [{ data: networks }, { data: grades }, { data: docs }] = await Promise.all([
    supabase.from("networks").select("id,name,short_name,is_commercially_available").order("is_commercially_available", { ascending: false }),
    supabase.from("grades").select("id,name,network_id,position").eq("is_active", true).order("position"),
    supabase.from("legal_documents").select("id,doc_type").eq("is_current", true),
  ]);
  return (
    <div className="min-h-dvh bg-gradient-to-b from-orange-soft/60 to-white px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex justify-center"><Logo href="/" /></div>
        <OnboardingWizard
          defaultName={ctx.profile.full_name ?? ""}
          networks={networks ?? []}
          grades={grades ?? []}
          docIds={(docs ?? []).map((d) => d.id)}
        />
      </div>
    </div>
  );
}
