"use client";
import Link from "next/link";
import { NavProgress } from "@/components/nav-progress";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/cn";
import {
  Home, BookOpen, NotebookPen, FileText, CalendarDays, FolderHeart, Bell, User, CreditCard, LifeBuoy, LogOut, Shield, LayoutGrid, X, Search,
} from "lucide-react";
import { InstallApp } from "@/components/install-app";

type Item = { href: string; label: string; short?: string; icon: typeof Home; also?: string[] };
const NAV: Item[] = [
  { href: "/app", label: "Início", icon: Home },
  { href: "/app/atividades", label: "Atividades", icon: BookOpen, also: ["/app/avaliacoes", "/app/jogos", "/app/material", "/app/busca"] },
  { href: "/app/planejador", label: "Planejador", icon: NotebookPen },
  { href: "/app/relatorios", label: "Relatórios", icon: FileText },
  { href: "/app/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/app/biblioteca", label: "Minha biblioteca", short: "Biblioteca", icon: FolderHeart },
];
const ACCOUNT: Item[] = [
  { href: "/app/notificacoes", label: "Notificações", icon: Bell },
  { href: "/app/assinatura", label: "Assinatura", icon: CreditCard },
  { href: "/app/perfil", label: "Meu perfil", icon: User },
  { href: "/app/suporte", label: "Atendimento", icon: LifeBuoy },
];
/** Barra de baixo no celular: o que se usa todo dia. O resto fica em "Mais", a um toque. */
const MOBILE = [NAV[0], NAV[1], NAV[2], NAV[5]];
const MORE = [NAV[3], NAV[4], ...ACCOUNT];

const isActive = (path: string, i: Item) => (i.href === "/app" ? path === "/app" : [i.href, ...(i.also ?? [])].some((h) => path.startsWith(h)));

export function AppShell({ children, name, grades, unread, isStaff }: {
  children: React.ReactNode; name: string; grades: string; unread: number; isStaff: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  const more = useRef<HTMLDialogElement>(null);
  useEffect(() => { more.current?.close(); }, [path]);

  const link = (i: Item) => (
    <Link key={i.href} href={i.href} aria-current={isActive(path, i) ? "page" : undefined}
      className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition",
        isActive(path, i) ? "bg-orange-soft text-navy" : "text-muted hover:bg-canvas hover:text-navy")}>
      <i.icon className={cn("h-5 w-5", isActive(path, i) ? "text-orange-700" : "")} aria-hidden />{i.label}
      {i.href === "/app/notificacoes" && unread > 0 && <span className="ml-auto rounded-full bg-orange px-2 text-xs font-bold text-navy-950">{unread}</span>}
    </Link>
  );
  const moreActive = MORE.some((i) => isActive(path, i));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <NavProgress />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-navy">Pular para o conteúdo</a>

      <aside className="no-print sticky top-0 hidden h-dvh overflow-y-auto border-r border-line bg-white py-5 lg:block">
        <div className="flex h-full flex-col">
          <div className="px-4 pb-5"><Logo href="/app" /></div>
          <form onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get("q") ?? "").trim(); if (q) router.push(`/app/busca?q=${encodeURIComponent(q)}`); }} className="mx-3 mb-4" role="search">
            <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-canvas px-3 text-sm focus-within:border-navy-200 focus-within:bg-white">
              <Search className="h-4 w-4 text-muted" aria-hidden /><input name="q" type="search" placeholder="Buscar tema ou conteúdo" className="w-full bg-transparent outline-none placeholder:text-muted" aria-label="Buscar materiais, planejamentos e relatórios" />
            </label>
          </form>
          <nav className="space-y-0.5 px-2" aria-label="Principal">{NAV.map(link)}</nav>
          <div className="mt-auto px-2 pt-6">
            <InstallApp />
            <p className="mb-1 mt-3 truncate px-3 text-sm font-bold text-navy">{name} <span className="font-normal text-muted">{grades && `· ${grades}`}</span></p>
            <nav aria-label="Conta">{ACCOUNT.map(link)}
              {isStaff && <Link href="/admin" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-muted hover:bg-canvas hover:text-navy"><Shield className="h-5 w-5" />Painel administrativo</Link>}
            </nav>
            <form action="/auth/sair" method="post">
              <button className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-muted hover:bg-canvas hover:text-navy"><LogOut className="h-5 w-5" />Sair</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/95 pl-4 pr-2 backdrop-blur lg:hidden">
          <Logo href="/app" />
          <div className="flex items-center">
            <Link href="/app/busca" className="grid h-11 w-11 place-items-center rounded-xl text-navy" aria-label="Buscar"><Search className="h-5 w-5" aria-hidden /></Link>
            <Link href="/app/notificacoes" className="relative grid h-11 w-11 place-items-center rounded-xl text-navy" aria-label={unread > 0 ? `Notificações: ${unread} não lidas` : "Notificações"}>
              <Bell className="h-5 w-5" aria-hidden />{unread > 0 && <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-orange ring-2 ring-white" />}
            </Link>
          </div>
        </header>

        <main id="conteudo" className="min-w-0 px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-10 lg:pb-12 lg:pt-10">
          <div className="mx-auto max-w-6xl fade-in">{children}</div>
        </main>
      </div>

      <nav className="no-print safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white lg:hidden" aria-label="Atalhos">
        {MOBILE.map((i) => {
          const on = isActive(path, i);
          return (
            <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={cn("relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold", on ? "text-orange-700" : "text-muted")}>
              {on && <span className="absolute top-0 h-1 w-8 rounded-b-full bg-orange" aria-hidden />}
              <i.icon className="h-5 w-5" aria-hidden />{i.short ?? i.label}
            </Link>
          );
        })}
        <button type="button" onClick={() => more.current?.showModal()} aria-haspopup="dialog" className={cn("relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold", moreActive ? "text-orange-700" : "text-muted")}>
          {moreActive && <span className="absolute top-0 h-1 w-8 rounded-b-full bg-orange" aria-hidden />}
          <LayoutGrid className="h-5 w-5" aria-hidden />Mais
        </button>
      </nav>

      <dialog ref={more} className="sheet" aria-label="Mais opções" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="min-w-0 pl-1"><span className="block truncate font-bold text-navy">{name}</span><span className="block text-sm text-muted">{grades}</span></p>
            <button type="button" onClick={() => more.current?.close()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-navy hover:bg-canvas" aria-label="Fechar"><X className="h-5 w-5" /></button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {MORE.map((i) => (
              <Link key={i.href} href={i.href} aria-current={isActive(path, i) ? "page" : undefined} className={cn("flex min-h-14 items-center gap-3 rounded-2xl border px-3 text-[15px] font-semibold text-navy", isActive(path, i) ? "border-orange bg-orange-soft" : "border-line bg-white")}>
                <i.icon className="h-5 w-5 shrink-0 text-orange-700" aria-hidden />{i.label}
                {i.href === "/app/notificacoes" && unread > 0 && <span className="ml-auto rounded-full bg-orange px-2 text-xs font-bold text-navy-950">{unread}</span>}
              </Link>
            ))}
          </div>
          <div className="mt-3 space-y-1">
            <InstallApp />
            {isStaff && <Link href="/admin" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-muted"><Shield className="h-5 w-5" />Painel administrativo</Link>}
            <form action="/auth/sair" method="post"><button className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-muted"><LogOut className="h-5 w-5" />Sair</button></form>
          </div>
        </div>
      </dialog>
    </div>
  );
}
