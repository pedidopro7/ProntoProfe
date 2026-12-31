import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";

export const metadata = { title: "Atendimento" };
export const revalidate = 300;

/** Canais públicos vêm de app_settings.contact (Admin → Configurações); nada é exibido se não estiver configurado. */
async function contact() {
  if (!hasServiceRole()) return {};
  const { data } = await createAdminClient().from("app_settings").select("value").eq("key", "contact").maybeSingle();
  const v = (data?.value ?? {}) as { email?: string | null; whatsapp?: string | null };
  return { email: v.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email) ? v.email : null, whatsapp: v.whatsapp && /^\d{10,15}$/.test(v.whatsapp) ? v.whatsapp : null };
}

/** 5511968531474 → (11) 96853-1474 */
const formatWhatsapp = (n: string) => n.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");

export default async function Page() {
  const c = await contact();
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-3xl font-black text-navy">Fale com a gente</h1>
      <p className="mt-3 text-lg text-muted">Já tem conta? Abra um atendimento pela plataforma — respondemos em dias úteis.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3"><ButtonLink href="/app/suporte">Abrir atendimento</ButtonLink><ButtonLink href="/#duvidas" variant="secondary">Perguntas frequentes</ButtonLink></div>
      {(c.email || c.whatsapp) ? (
        <div className="mt-8 space-y-1 text-sm text-ink">
          <p className="font-bold text-navy">Ainda não tem conta?</p>
          {c.email && <p>E-mail: <a className="font-semibold text-navy underline" href={`mailto:${c.email}`}>{c.email}</a></p>}
          {c.whatsapp && <p>WhatsApp: <a className="font-semibold text-navy underline" href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener">{formatWhatsapp(c.whatsapp)}</a></p>}
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted">Ainda não tem conta? <Link href="/cadastrar" className="font-semibold text-navy underline">Crie a sua gratuitamente</Link> e fale com a gente pelo Atendimento.</p>
      )}
    </section>
  );
}
