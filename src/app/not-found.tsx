import { ButtonLink } from "@/components/ui";

export const metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center bg-canvas px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-bold uppercase tracking-wider text-orange-700">Erro 404</p>
        <h1 className="mt-2 text-3xl font-black text-navy">Página não encontrada</h1>
        <p className="mt-3 text-muted">O endereço pode ter mudado, ou o material não está disponível para a sua conta (por exemplo, é de outro ano escolar ou foi arquivado).</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/app">Ir para o início</ButtonLink>
          <ButtonLink href="/app/atividades" variant="secondary">Ver o acervo</ButtonLink>
        </div>
      </div>
    </main>
  );
}
