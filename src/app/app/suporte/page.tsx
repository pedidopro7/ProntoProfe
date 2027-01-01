import { LifeBuoy as LifeBuoy } from "lucide-react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/ui/client";
import { requireTeacher } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { allow } from "@/lib/rate-limit";
import { Alert, Badge, Card, Disclosure, Field, Input, PageHeader, Textarea } from "@/components/ui";
import { dateBR } from "@/lib/format";
import { FAQ } from "@/lib/faq";

export const metadata = { title: "Ajuda" };

async function openTicket(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 140);
  const message = String(fd.get("message") ?? "").trim().slice(0, 5000);
  if (!user) redirect("/entrar");
  if (!subject || !message) return;
  if (!(await allow("ticket", user.id, 5, 3600))) redirect("/app/suporte?erro=muitas");
  const { error } = await supabase.from("support_tickets").insert({ user_id: user.id, email: user.email, subject, message });
  if (error) { console.error("[suporte]", error.message); redirect("/app/suporte?erro=envio"); }
  revalidatePath("/app/suporte");
  redirect("/app/suporte?enviado=1");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ enviado?: string; erro?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireTeacher();
  const { data } = await supabase.from("support_tickets").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader icon={<LifeBuoy />} title="Ajuda" subtitle="Veja as dúvidas mais comuns ou escreva para a equipe." />
      {sp.enviado && <Alert tone="success">Mensagem enviada. Responderemos em breve.</Alert>}
      {sp.erro && <Alert tone="error">{sp.erro === "muitas" ? "Você enviou várias mensagens em pouco tempo. Aguarde um pouco e envie de novo." : "Não foi possível enviar sua mensagem. Tente de novo."}</Alert>}
      <section className="space-y-2" aria-label="Dúvidas frequentes">
        {FAQ.map(([p, r]) => <Disclosure key={p} title={p}><p className="text-[15px] leading-relaxed text-ink">{r}</p></Disclosure>)}
      </section>
      <Card className="p-4 sm:p-6">
        <h2 className="text-lg font-extrabold text-navy">Não achou? Escreva para a gente</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Respondemos em dias úteis.</p>
        <form action={openTicket} className="space-y-4">
          <Field label="Assunto"><Input name="subject" required maxLength={140} /></Field>
          <Field label="Mensagem"><Textarea name="message" required /></Field>
          <SubmitButton className="w-full sm:w-auto" pendingText="Enviando...">Enviar</SubmitButton>
        </form>
      </Card>
      <Card className="divide-y divide-line">
        {(data ?? []).map((t) => (
          <div key={t.id} className="p-5 text-sm">
            <div className="flex items-center justify-between"><b className="text-navy">{t.subject}</b><Badge tone={t.status === "closed" ? "gray" : "orange"}>{t.status === "closed" ? "Encerrado" : t.status === "in_progress" ? "Em atendimento" : "Aberto"}</Badge></div>
            <p className="mt-1 whitespace-pre-line text-muted">{t.message}</p>
            {t.admin_reply && <p className="mt-3 rounded-xl bg-navy-50 p-3 text-navy"><b>Resposta:</b> {t.admin_reply}</p>}
            <p className="mt-2 text-xs text-muted">{dateBR(t.created_at)}</p>
          </div>
        ))}
        {!(data ?? []).length && <p className="p-5 text-sm text-muted">Nenhuma mensagem enviada.</p>}
      </Card>
    </div>
  );
}
