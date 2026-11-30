import { ButtonLink } from "@/components/ui";
export const metadata = { title: "Atendimento" };
export default function Page() {
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-3xl font-black text-navy">Fale com a gente</h1>
      <p className="mt-3 text-lg text-muted">Assinantes e usuários cadastrados podem abrir um atendimento diretamente pela plataforma — respondemos em dias úteis.</p>
      <div className="mt-8 flex justify-center gap-3"><ButtonLink href="/app/suporte">Abrir atendimento</ButtonLink><ButtonLink href="/#duvidas" variant="secondary">Perguntas frequentes</ButtonLink></div>
      <p className="mt-6 text-sm text-muted">Canais adicionais (e-mail e WhatsApp comercial) serão publicados aqui antes do lançamento.</p>
    </section>
  );
}
