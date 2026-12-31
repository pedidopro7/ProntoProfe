import { Logo } from "@/components/logo";
import { HeroIllustration } from "@/components/illustrations";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-white md:flex">
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-orange/20 blur-3xl" aria-hidden />
        <span className="rounded-xl bg-white px-3 py-2 self-start"><Logo /></span>
        <HeroIllustration className="relative mx-auto w-full max-w-sm rounded-3xl bg-white/95 p-4" />
        <div className="relative">
          <p className="font-display text-4xl font-black leading-tight">Sua aula pronta.<br /><span className="text-orange">Seu tempo de volta.</span></p>
          <p className="mt-4 max-w-sm text-white/70">Porque sua vida não termina na sala de aula.</p>
        </div>
        <p className="relative text-xs text-white/50">Empresa independente — não é plataforma oficial da Prefeitura de São Paulo.</p>
      </aside>
      <main className="flex flex-col items-center bg-white px-5 py-8 md:justify-center">
        <div className="mb-8 self-start md:hidden"><Logo /></div>
        <div className="w-full max-w-sm fade-in">{children}</div>
      </main>
    </div>
  );
}
