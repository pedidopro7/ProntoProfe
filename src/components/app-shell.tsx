"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/cn";
import {
  Home, BookOpen, ClipboardList, Gamepad2, NotebookPen, FileText, CalendarDays, FolderHeart, Bell, User, CreditCard, LifeBuoy, LogOut, Shield, Menu, X,
} from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { InstallApp } from "@/components/install-app";
import { Search } from "lucide-react";

const NAV = [
  { href: "/app", label: "Início", icon: Home },
  { href: "/app/atividades", label: "Atividades", icon: BookOpen },
  { href: "/app/avaliacoes", label: "Avaliações", icon: ClipboardList },
  { href: "/app/jogos", label: "Jogos", icon: Gamepad2 },
  { href: "/app/planejador", label: "Planejador", icon: NotebookPen },
  { href: "/app/relatorios", label: "Relatórios", icon: FileText },
  { href: "/app/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/app/biblioteca", label: "Minha biblioteca", icon: FolderHeart },
];
const SECONDARY = [
  { href: "/app/notificacoes", label: "Notificações", icon: Bell },
  { href: "/app/assinatura", label: "Assinatura", icon: CreditCard },
  { href: "/app/perfil", label: "Meu perfil", icon: User },
  { href: "/app/suporte", label: "Atendimento", icon: LifeBuoy },
];
const MOBILE = [NAV[0], NAV[1], NAV[4], NAV[7]];

function isActive(path: string, href: string) {
  return href === "/app" ? path === "/app" : path.startsWith(href);
}

export function AppShell({ children, name, grades, unread, isStaff }: {
  children: React.ReactNode; name: string; grades: string; unread: number; isStaff: boolean;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const link = (i: (typeof NAV)[number]) => (
    <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
      className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition",
        isActive(path, i.href) ? "bg-orange-soft text-navy" : "text-muted hover:bg-canvas hover:text-navy")}>
      <i.icon className={cn("h-5 w-5", isActive(path, i.href) && "text-orange")} />{i.label}
      {i.href === "/app/notificacoes" && unread > 0 && <span className="ml-auto rounded-full bg-orange px-2 text-xs text-white">{unread}</span>}
    </Link>
  );
  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-3 pb-6 pt-1"><Logo href="/app" /></div>
      <div className="mx-3 mb-4 rounded-xl bg-navy-50 px-3 py-2.5">
        <p className="truncate text-sm font-bold text-navy">{name}</p>
        <p className="text-xs text-muted">{grades || "—"}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get("q"); setOpen(false); router.push(`/app/busca?q=${encodeURIComponent(String(q ?? ""))}`); }} className="mx-3 mb-3" role="search">
        <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-canvas px-3 text-sm focus-within:border-navy-200 focus-within:bg-white">
          <Search className="h-4 w-4 text-muted" /><input name="q" placeholder="Buscar..." className="w-full bg-transparent outline-none placeholder:text-muted" aria-label="Buscar materiais, planejamentos e relatórios" />
        </label>
      </form>
      <nav className="space-y-0.5 px-2" aria-label="Principal">{NAV.map(link)}</nav>
      <div className="mx-4 my-4 h-px bg-line" />
      <nav className="space-y-0.5 px-2" aria-label="Conta">
        {SECONDARY.map(link)}
        {isStaff && <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold text-muted hover:bg-canvas hover:text-navy"><Shield className="h-5 w-5" />Painel administrativo</Link>}
      </nav>
      <div className="mt-auto px-2 pt-6"><InstallApp /></div>
      <form action="/auth/sair" method="post" className="px-2 pt-1">
        <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold text-muted hover:bg-canvas hover:text-navy"><LogOut className="h-5 w-5" />Sair</button>
      </form>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-line bg-white py-5 lg:block">{sidebar}</aside>

      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:hidden">
        <Logo href="/app" />
        <div className="flex items-center gap-1">
          <Link href="/app/busca" className="grid h-10 w-10 place-items-center rounded-xl text-navy" aria-label="Buscar"><Search className="h-5 w-5" /></Link>
          <InstallApp compact />
          <Link href="/app/notificacoes" className="relative grid h-10 w-10 place-items-center rounded-xl text-navy" aria-label="Notificações">
            <Bell className="h-5 w-5" />{unread > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-orange" />}
          </Link>
          <button className="grid h-10 w-10 place-items-center rounded-xl text-navy" onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu className="h-5 w-5" /></button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal>
          <div className="absolute inset-0 bg-navy-950/40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-[84%] max-w-xs overflow-y-auto bg-white py-5 shadow-xl fade-in">
            <button className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-xl" onClick={() => setOpen(false)} aria-label="Fechar menu"><X className="h-5 w-5" /></button>
            {sidebar}
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <div className="mx-auto max-w-6xl fade-in">{children}</div>
      </main>

      <nav className="no-print safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white lg:hidden" aria-label="Atalhos">
        {MOBILE.map((i) => (
          <Link key={i.href} href={i.href} className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold", isActive(path, i.href) ? "text-orange" : "text-muted")}>
            <i.icon className="h-5 w-5" />{i.label.replace("Minha b", "B")}
          </Link>
        ))}
      </nav>
    </div>
  );
}
