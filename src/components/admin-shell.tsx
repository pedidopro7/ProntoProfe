"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/cn";

const NAV = [
  ["/admin", "Visão geral"], ["/admin/materiais", "Conteúdos"], ["/admin/revisao", "Revisão pedagógica"], ["/admin/cobertura", "Cobertura curricular"], ["/admin/professores", "Professores"], ["/admin/solicitacoes", "Alterações de série"],
  ["/admin/alertas", "Alertas de uso"], ["/admin/financeiro", "Financeiro"], ["/admin/planos", "Planos e cupons"], ["/admin/planner", "Planner 2027"], ["/admin/fundadoras", "Fundadoras"], ["/admin/suporte", "Atendimento"],
  ["/admin/calendario", "Calendário"], ["/admin/curriculo", "Currículo"], ["/admin/notificacoes", "Notificações"], ["/admin/configuracoes", "Configurações"], ["/admin/auditoria", "Auditoria"],
];

export function AdminShell({ children, role, name }: { children: React.ReactNode; role: string; name: string }) {
  const path = usePathname();
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-line bg-navy-950 text-white lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-0">
        <div className="flex items-center justify-between gap-3 p-4 lg:block">
          <span className="inline-block shrink-0 rounded-lg bg-white px-2 py-1"><Logo href="/admin" /></span>
          <p className="min-w-0 text-right text-xs text-white/60 lg:mt-3 lg:text-left">{name} · {role}</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {NAV.map(([h, l]) => (
            <Link key={h} href={h} className={cn("flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm lg:min-h-9 font-semibold", (h === "/admin" ? path === h : path.startsWith(h)) ? "bg-white/10 text-white" : "text-white/70 hover:text-white")}>{l}</Link>
          ))}
          <Link href="/app" className="flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm lg:min-h-9 font-semibold text-orange lg:mt-4">← Área do professor</Link>
        </nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-8"><div className="mx-auto max-w-6xl">{children}</div></main>
    </div>
  );
}
