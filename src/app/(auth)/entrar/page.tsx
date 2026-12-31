import Link from "next/link";
import { LoginForm } from "@/components/auth-forms";
import { Alert } from "@/components/ui";

export const metadata = { title: "Entrar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string; confirmado?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-black text-navy">Bem-vindo(a) de volta</h1>
      <p className="mb-6 mt-1 text-muted">Entre para acessar seus materiais.</p>
      {sp.confirmado && <div className="mb-4"><Alert tone="success">E-mail confirmado! Entre com seu e-mail e senha para continuar.</Alert></div>}
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro === "google" ? "O login com Google ainda não está disponível. Use e-mail e senha."
        : sp.erro === "recuperacao-dispositivo" ? "Abra o link de recuperação no mesmo navegador em que você pediu a nova senha, ou peça um novo link."
        : sp.erro === "recuperacao" ? "Link de recuperação inválido ou expirado. Peça um novo em “Esqueci minha senha”."
        : "Link inválido ou expirado. Tente novamente."}</Alert></div>}
      <LoginForm next={sp.next} showGoogle={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} />
      <p className="mt-4 text-center text-sm text-muted">Ainda não tem conta? <Link href="/cadastrar" className="inline-flex h-11 items-center font-semibold text-navy underline underline-offset-4 hover:text-orange-700">Criar conta</Link></p>
    </>
  );
}
