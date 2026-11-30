import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/components/auth-forms";
import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "Nova senha" };
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/recuperar-senha");
  return (
    <>
      <h1 className="text-2xl font-black text-navy">Crie uma nova senha</h1>
      <p className="mb-6 mt-1 text-muted">Use pelo menos 8 caracteres, com letras e números.</p>
      <NewPasswordForm />
    </>
  );
}
