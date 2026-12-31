import { LifeBuoy as LifeBuoy } from "lucide-react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/ui/client";
import { requireTeacher } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { allow } from "@/lib/rate-limit";
import { Alert, Badge, Card, Field, Input, PageHeader, Textarea } from "@/components/ui";
import { dateBR } from "@/lib/format";

export const metadata = { title: "Atendimento" };

async function openTicket(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 140);
  const message = String(fd.get("message") ?? "").trim().slice(0, 5000);
  if (!user || !subject || !message) return;
  if (!(await allow("ticket", user.id, 5, 3600))) return;
  await supabase.from("support_tickets").insert({ user_id: user.id, email: user.email, subject, message });
  revalidatePath("/app/suporte");
  redirect("/app/suporte?enviado=1");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ enviado?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireTeacher();
  const { data } = await supabase.from("support_tickets").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader icon={<LifeBuoy />} title="Atendimento" subtitle="Fale com a equipe do ProntoProfe. Respondemos em dias úteis." />
      {sp.enviado && <Alert tone="success">Mensagem enviada. Responderemos em breve.</Alert>}
      <Card className="p-4 sm:p-6">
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
