"use client";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui";

/** Falha inesperada dentro da área do professor: mensagem clara + tentar de novo, sem detalhes técnicos. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-black text-navy">Algo não carregou como deveria</h1>
      <p className="mt-3 text-muted">Pode ter sido uma instabilidade de conexão. Tente de novo; se continuar, fale com o Atendimento{error.digest ? ` informando o código ${error.digest}` : ""}.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Tentar de novo</Button>
        <ButtonLink href="/app/suporte" variant="secondary">Atendimento</ButtonLink>
      </div>
    </div>
  );
}
