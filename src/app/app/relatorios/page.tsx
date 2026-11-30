import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { REPORT_TYPES } from "@/lib/constants";
import { dateBR } from "@/lib/format";
import { Plus } from "lucide-react";

export const metadata = { title: "Relatórios" };

export default async function Page() {
  const { supabase, user } = await requireTeacher();
  const { data } = await supabase.from("reports").select("id,title,report_type,updated_at,reviewed_at").eq("user_id", user.id).order("updated_at", { ascending: false });
  return (
    <>
      <PageHeader title="Relatórios pedagógicos" subtitle="Organize suas observações em documentos profissionais e editáveis."
        actions={<ButtonLink href="/app/relatorios/novo"><Plus className="h-4 w-4" />Novo relatório</ButtonLink>} />
      {(data ?? []).length ? (
        <Card className="divide-y divide-line">
          {data!.map((r) => (
            <Link key={r.id} href={`/app/relatorios/${r.id}`} className="flex flex-col gap-1 p-4 hover:bg-canvas sm:flex-row sm:items-center sm:justify-between">
              <span><span className="font-bold text-navy">{r.title}</span><span className="block text-sm text-muted">{REPORT_TYPES.find(([k]) => k === r.report_type)?.[1]}</span></span>
              <span className="flex items-center gap-2 text-sm text-muted">{r.reviewed_at ? <Badge tone="green">Revisado</Badge> : <Badge tone="orange">Aguardando sua revisão</Badge>}{dateBR(r.updated_at)}</span>
            </Link>
          ))}
        </Card>
      ) : <EmptyState title="Nenhum relatório ainda" text="Escreva suas observações em tópicos e o ProntoProfe organiza o documento para você revisar." action={<ButtonLink href="/app/relatorios/novo">Criar relatório</ButtonLink>} />}
    </>
  );
}
