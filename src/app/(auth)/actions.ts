"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string } | undefined;

async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

function safeNext(n: FormDataEntryValue | null) {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/app";
}

const translate = (m: string) =>
  /invalid login/i.test(m) ? "E-mail ou senha incorretos."
  : /email not confirmed/i.test(m) ? "Confirme seu e-mail pelo link que enviamos antes de entrar."
  : /already registered|already been registered|duplicate key|users_email/i.test(m) ? "Este e-mail já possui cadastro. Entre com sua senha ou use “Esqueci minha senha”."
  : /rate limit|too many/i.test(m) ? "Muitas tentativas. Aguarde alguns minutos e tente novamente."
  : /weak|password should/i.test(m) ? "Senha fraca: use pelo menos 8 caracteres, com letras e números."
  : "Não foi possível concluir. Tente novamente.";

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(fd.get("email") ?? "").trim(), password: String(fd.get("password") ?? ""),
  });
  if (error) return { error: translate(error.message) };
  redirect(safeNext(fd.get("next")));
}

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome."),
  email: z.string().trim().email("E-mail inválido."),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").regex(/[A-Za-z]/, "Use letras na senha.").regex(/\d/, "Use números na senha."),
});

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({ name: fd.get("name"), email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (fd.get("accept") !== "on") return { error: "É necessário aceitar os Termos de Uso e a Política de Privacidade." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email, password: parsed.data.password,
    options: { data: { full_name: parsed.data.name }, emailRedirectTo: `${await origin()}/auth/callback?next=/onboarding` },
  });
  if (error) return { error: translate(error.message) };
  // Supabase não revela e-mails existentes: um cadastro já confirmado volta sem identidades
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
    return { error: "Este e-mail já possui cadastro. Entre com sua senha ou use “Esqueci minha senha”." };
  if (data.session) redirect("/onboarding");
  return { ok: "Enviamos um link de confirmação para o seu e-mail. Abra-o para ativar sua conta." };
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google", options: { redirectTo: `${await origin()}/auth/callback?next=/app` },
  });
  if (error || !data.url) redirect("/entrar?erro=google");
  redirect(data.url);
}

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim();
  if (!z.string().email().safeParse(email).success) return { error: "E-mail inválido." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback?next=/redefinir-senha` });
  // resposta neutra: não revela se o e-mail existe
  return { ok: "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha." };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const pwd = String(fd.get("password") ?? "");
  const r = signUpSchema.shape.password.safeParse(pwd);
  if (!r.success) return { error: r.error.issues[0].message };
  if (pwd !== fd.get("confirm")) return { error: "As senhas não conferem." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pwd });
  if (error) return { error: translate(error.message) };
  return { ok: "Senha atualizada com sucesso." };
}
