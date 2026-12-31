"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
import { Button, Input } from "@/components/ui";
import type { ComponentProps, ReactNode } from "react";

/**
 * Formulário que não apaga o que foi digitado quando o servidor devolve erro
 * (com `action` puro, o React limpa os campos ao terminar). Sem JavaScript, segue funcionando pelo `action`.
 */
export function useKeepForm<S>(fn: (s: S | undefined, fd: FormData) => Promise<S | undefined>) {
  const [state, action, pending] = useActionState(fn as (s: Awaited<S> | undefined, fd: FormData) => Promise<Awaited<S> | undefined>, undefined);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
  return { state, pending, form: { action, onSubmit } };
}

/** Botão de envio que mostra que está trabalhando (formulários simples, sem estado). */
export function SubmitButton({ children, pendingText = "Salvando...", ...p }: ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return <Button {...p} disabled={pending || p.disabled}>{pending ? <><Loader2 className="h-4 w-4 animate-spin" />{pendingText}</> : children}</Button>;
}

/** Excluir em dois toques: evita apagar sem querer no celular. Fica dentro do <form> da ação. */
export function ConfirmDelete({ label = "Excluir", question = "Excluir de vez?", size = "sm" }: { label?: ReactNode; question?: string; size?: "sm" | "md" }) {
  const [asking, setAsking] = useState(false);
  const { pending } = useFormStatus();
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) yes.current?.focus(); }, [asking]);
  if (!asking) return <Button type="button" variant="danger" size={size} onClick={() => setAsking(true)}><Trash2 className="h-4 w-4" />{label}</Button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-red-50 px-2 py-1" role="group" aria-label={question}>
      <span className="text-sm font-semibold text-red-800">{question}</span>
      <button ref={yes} disabled={pending} className="h-11 rounded-xl bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60 lg:h-9">{pending ? "Excluindo..." : "Sim, excluir"}</button>
      <button type="button" onClick={() => setAsking(false)} className="h-11 rounded-xl px-3 text-sm font-semibold text-navy hover:bg-white lg:h-9">Não</button>
    </span>
  );
}

export function PasswordInput(p: ComponentProps<"input">) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <Input {...p} type={show ? "text" : "password"} className="pr-12" />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-muted hover:text-navy">{show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
    </span>
  );
}
