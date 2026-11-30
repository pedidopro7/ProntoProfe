import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-semibold text-navy md:flex">
          <Link href="/#como-funciona" className="hover:text-orange">Como funciona</Link>
          <Link href="/#materiais" className="hover:text-orange">Materiais</Link>
          <Link href="/amostras" className="hover:text-orange">Amostras grátis</Link>
          <Link href="/#planos" className="hover:text-orange">Planos</Link>
          <Link href="/#duvidas" className="hover:text-orange">Dúvidas</Link>
        </nav>
        <div className="flex items-center gap-2">
          <ButtonLink href="/entrar" variant="ghost" size="sm">Entrar</ButtonLink>
          <ButtonLink href="/cadastrar" size="sm">Criar conta</ButtonLink>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-muted">Sua aula pronta. Seu tempo de volta. Materiais pedagógicos e ferramentas para a rotina de professores do Ensino Fundamental I.</p>
          <p className="mt-4 max-w-sm text-xs text-muted">O ProntoProfe é uma empresa independente. Não é uma plataforma oficial nem conveniada à Prefeitura de São Paulo ou à Secretaria Municipal de Educação.</p>
        </div>
        <div>
          <p className="text-sm font-bold text-navy">Produto</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/#materiais" className="hover:text-navy">Materiais</Link></li>
            <li><Link href="/amostras" className="hover:text-navy">Amostras grátis</Link></li>
            <li><Link href="/#planos" className="hover:text-navy">Planos</Link></li>
            <li><Link href="/entrar" className="hover:text-navy">Entrar</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-bold text-navy">Institucional</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/termos" className="hover:text-navy">Termos de uso</Link></li>
            <li><Link href="/privacidade" className="hover:text-navy">Política de privacidade</Link></li>
            <li><Link href="/politica-de-assinatura" className="hover:text-navy">Assinatura e cancelamento</Link></li>
            <li><Link href="/contato" className="hover:text-navy">Atendimento</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">© {new Date().getFullYear()} ProntoProfe. Todos os direitos reservados.</div>
    </footer>
  );
}
