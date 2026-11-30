import { notFound } from "next/navigation";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Alert, Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { ReportEditor } from "@/components/report-forms";
import { deleteReport, duplicateReport } from "../actions";
import { dateBR } from "@/lib/format";
import { Printer, Copy, Trash2 } from "lucide-react";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase } = await requireTeacher();
  const { data: r } = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/app/relatorios" className="mb-3 inline-block text-sm font-semibold text-muted hover:text-navy">← Relatórios</Link>
      <PageHeader title={r.title} subtitle={`Guardado até ${dateBR(r.retention_until)} · você pode excluir a qualquer momento`} actions={<>
        {r.reviewed_at ? <ButtonLink href={`/app/relatorios/${id}/imprimir`} size="sm"><Printer className="h-4 w-4" />Imprimir / PDF</ButtonLink>
          : <span className="text-sm text-muted">Revise para exportar</span>}
        <form action={duplicateReport}><input type="hidden" name="id" value={id} /><Button variant="secondary" size="sm"><Copy className="h-4 w-4" />Duplicar</Button></form>
        <form action={deleteReport}><input type="hidden" name="id" value={id} /><Button variant="danger" size="sm"><Trash2 className="h-4 w-4" />Excluir</Button></form>
      </>} />
      {sp.aviso === "clinico" && <div className="mb-4"><Alert tone="warn">Suas observações mencionam termos clínicos. Relatórios pedagógicos não devem conter diagnósticos — revise o texto antes de exportar.</Alert></div>}
      <Card className="p-5 sm:p-7"><ReportEditor id={r.id} title={r.title} body={r.body} reviewed={!!r.reviewed_at} /></Card>
    </div>
  );
}
