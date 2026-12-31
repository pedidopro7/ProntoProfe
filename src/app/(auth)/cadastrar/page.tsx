import Link from "next/link";
import { SignUpForm } from "@/components/auth-forms";

export const metadata = { title: "Criar conta" };

export default function Page() {
  return (
    <>
      <h1 className="text-2xl font-black text-navy">Crie sua conta</h1>
      <p className="mb-6 mt-1 text-muted">Leva menos de um minuto.</p>
      <SignUpForm showGoogle={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} />
      <p className="mt-4 text-center text-sm text-muted">Já tem conta? <Link href="/entrar" className="inline-flex h-11 items-center font-semibold text-navy underline underline-offset-4 hover:text-orange-700">Entrar</Link></p>
    </>
  );
}
