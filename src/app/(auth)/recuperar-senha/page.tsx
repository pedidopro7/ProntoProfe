import Link from "next/link";
import { ResetRequestForm } from "@/components/auth-forms";
export const metadata = { title: "Recuperar senha" };
export default function Page() {
  return (
    <>
      <h1 className="text-2xl font-black text-navy">Recuperar senha</h1>
      <p className="mb-6 mt-1 text-muted">Enviaremos um link para você criar uma nova senha.</p>
      <ResetRequestForm />
      <p className="mt-6 text-center text-sm"><Link href="/entrar" className="inline-flex h-11 items-center font-semibold text-navy">← Voltar para o login</Link></p>
    </>
  );
}
