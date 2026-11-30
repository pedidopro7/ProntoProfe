import Link from "next/link";
import { LoginForm } from "@/components/auth-forms";
import { Alert } from "@/components/ui";

export const metadata = { title: "Entrar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-black text-navy">Bem-vindo(a) de volta</h1>
      <p className="mb-6 mt-1 text-muted">Entre para acessar seus materiais.</p>
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro === "google" ? "O login com Google ainda não está disponível. Use e-mail e senha." : "Link inválido ou expirado. Tente novamente."}</Alert></div>}
      <LoginForm next={sp.next} showGoogle={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} />
      <p className="mt-6 text-center text-sm text-muted">Ainda não tem conta? <Link href="/cadastrar" className="font-semibold text-navy hover:text-orange">Criar conta</Link></p>
    </>
  );
}
