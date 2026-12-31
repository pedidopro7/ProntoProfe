import Link from "next/link";
import { cn } from "@/lib/cn";
import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { EmptyIllustration } from "@/components/illustrations";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "navy";
const variants: Record<Variant, string> = {
  primary: "bg-orange text-navy-950 hover:bg-orange-600 shadow-sm",
  navy: "bg-navy text-white hover:bg-navy-800 shadow-sm",
  secondary: "bg-white text-navy border border-line hover:border-navy-200 hover:bg-navy-50",
  ghost: "text-navy hover:bg-navy-50",
  danger: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
};
const sizes = { sm: "h-11 px-3.5 text-sm lg:h-9 lg:px-3", md: "h-11 px-5 text-[15px]", lg: "h-13 px-7 text-base" };

export function buttonClass(variant: Variant = "primary", size: keyof typeof sizes = "md", extra?: string) {
  return cn("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none select-none", variants[variant], sizes[size], extra);
}

export function Button({ variant = "primary", size = "md", className, ...p }: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button className={buttonClass(variant, size, className)} {...p} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={buttonClass(variant, size, className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-white border border-line shadow-[var(--shadow-soft)]", className)} {...p} />;
}

export function Badge({ tone = "navy", className, ...p }: ComponentProps<"span"> & { tone?: "navy" | "orange" | "green" | "gray" | "red" }) {
  const tones = {
    navy: "bg-navy-50 text-navy", orange: "bg-orange-soft text-orange-700", green: "bg-emerald-50 text-emerald-700",
    gray: "bg-gray-100 text-gray-600", red: "bg-red-50 text-red-700",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)} {...p} />;
}

const field = "w-full rounded-xl border border-line bg-white px-3.5 text-base text-ink sm:text-[15px] placeholder:text-muted/80 focus:border-navy-200 focus:outline-none focus:ring-4 focus:ring-navy-50";
export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cn(field, "h-11", className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "py-3 min-h-28 leading-relaxed", className)} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={cn(field, "h-11 pr-8", className)} {...p} />;
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-semibold text-navy">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function PageHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-center gap-4">
        {icon && <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-orange-soft text-orange-700 ring-1 ring-orange-100 sm:grid [&>svg]:h-7 [&>svg]:w-7">{icon}</span>}
        <div>
        <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Bloco que abre e fecha: guarda o que é opcional sem esconder que existe. Os campos fechados continuam sendo enviados. */
export function Disclosure({ title, hint, open, children, className }: { title: ReactNode; hint?: ReactNode; open?: boolean; children: ReactNode; className?: string }) {
  return (
    <details open={open} className={cn("group/d rounded-2xl border border-line bg-white", className)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex-1"><span className="block text-[15px] font-bold text-navy">{title}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open/d:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-4 pt-1">{children}</div>
    </details>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-navy-100 bg-white px-6 py-10 text-center">
      <EmptyIllustration className="mx-auto mb-3 h-24 w-24" />
      <p className="font-display text-lg font-bold text-navy">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "success"; children: ReactNode }) {
  const t = { info: "bg-navy-50 text-navy border-navy-100", warn: "bg-orange-soft text-orange-700 border-orange-100",
    error: "bg-red-50 text-red-800 border-red-100", success: "bg-emerald-50 text-emerald-800 border-emerald-100" };
  return <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", t[tone])}>{children}</div>;
}
