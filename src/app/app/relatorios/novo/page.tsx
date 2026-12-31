import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { NewReportForm, ClassBatchForm } from "@/components/report-forms";
import { REPORT_MODELS } from "@/lib/report-phrases";
import { cn } from "@/lib/cn";
import { gates } from "@/lib/access";
import { FreeLimitNotice, LockedFeature } from "@/components/access-notice";
import { FileText, User, Users } from "lucide-react";

export const metadata = { title: "Novo relatório" };

export default async function Page({ searchParams }: { searchParams: Promise<{ modelo?: string; modo?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireTeacher();
  const access = await gates(supabase, ["reports.create", "reports.class_batch"]);
  const model = REPORT_MODELS.find((m) => m.id === sp.modelo);
  const turma = sp.modo === "turma";
  const href = (p: Record<string, string | undefined>) => `/app/relatorios/novo?${new URLSearchParams(Object.entries({ modelo: sp.modelo, modo: sp.modo, ...p }).filter(([, v]) => v) as [string, string][])}`;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader icon={<FileText />} title="Novo relatório" subtitle="Toque nas frases que combinam com o que você observou. O documento sai organizado para você revisar." />
      <FreeLimitNotice g={access["reports.create"]} noun="relatórios" />

      <div className="grid grid-cols-2 gap-3">
        {([[false, "Um estudante", "Um relatório por vez", User], [true, "Turma inteira", "Preencha aluno por aluno, em sequência", Users]] as const).map(([t, l, d, Icon]) => (
          <Link key={l} href={href({ modo: t ? "turma" : undefined })} className={cn("flex items-center gap-3 rounded-2xl border-2 bg-white p-4 transition", turma === t ? "border-orange" : "border-line hover:border-navy-100")}>
            <span className={cn("grid h-10 w-10 place-items-center rounded-xl", turma === t ? "bg-orange text-white" : "bg-canvas text-navy")}><Icon className="h-5 w-5" /></span>
            <span><span className="block font-bold text-navy">{l}</span><span className="hidden text-xs text-muted sm:block">{d}</span></span>
          </Link>
        ))}
      </div>

      <section>
        <p className="mb-2 text-sm font-bold text-navy">Começar de um modelo (opcional)</p>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {REPORT_MODELS.map((m) => (
            <Link key={m.id} href={href({ modelo: model?.id === m.id ? undefined : m.id })} className={cn("inline-flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold ring-1 transition", model?.id === m.id ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-line hover:ring-orange-100")}>{m.name}</Link>
          ))}
        </div>
      </section>

      <Card className="p-4 sm:p-7">
        {turma
          ? (access["reports.class_batch"].allowed ? <ClassBatchForm key={model?.id} model={model} /> : <LockedFeature title="Relatórios da turma em lote" text="Com a assinatura, você prepara os relatórios da turma inteira em sequência. Na conta gratuita, crie um por vez." />)
          : <NewReportForm key={model?.id} model={model} />}
      </Card>
    </div>
  );
}
