import { FileText as FileText } from "lucide-react";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { REPORT_TYPES } from "@/lib/constants";
import { dateBR } from "@/lib/format";
import { Plus } from "lucide-react";

export const metadata = { title: "Relatórios" };

export default async function Page() {
  const { supabase, user } = await requireTeacher();
  const { data } = await supabase.from("reports").select("id,title,report_type,updated_at,reviewed_at").eq("user_id", user.id).order("updated_at", { ascending: false });
  return (
    <>
      <PageHeader icon={<FileText />} title="Relatórios pedagógicos" subtitle="Organize suas observações em documentos profissionais e editáveis."
        actions={<><ButtonLink href="/app/relatorios/novo?modo=turma" variant="secondary">Relatório da turma</ButtonLink><ButtonLink href="/app/relatorios/novo"><Plus className="h-4 w-4" />Novo relatório</ButtonLink></>} />
      {(data ?? []).length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data!.map((r) => (
            <Link key={r.id} href={`/app/relatorios/${r.id}`} className="group flex gap-4 rounded-2xl border border-line bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]">
              <span className={`grid h-12 w-10 shrink-0 place-items-center rounded-lg ${r.reviewed_at ? "bg-emerald-50 text-emerald-700" : "bg-orange-soft text-orange-700"}`}><FileText className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-snug text-navy group-hover:text-orange-700">{r.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{REPORT_TYPES.find(([k]) => k === r.report_type)?.[1]}</span>
                <span className="mt-3 flex items-center gap-2 text-xs text-muted">{r.reviewed_at ? <Badge tone="green">Revisado</Badge> : <Badge tone="orange">Aguardando revisão</Badge>}{dateBR(r.updated_at)}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : <EmptyState title="Nenhum relatório ainda" text="Escreva suas observações em tópicos e o ProntoProfe organiza o documento para você revisar." action={<ButtonLink href="/app/relatorios/novo">Criar relatório</ButtonLink>} />}
    </>
  );
}
