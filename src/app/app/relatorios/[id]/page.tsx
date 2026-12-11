import { notFound } from "next/navigation";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Alert, Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { ReportEditor, ObservationsEditor } from "@/components/report-forms";
import { deleteReport, duplicateReport } from "../actions";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Printer, Copy, Trash2, FileText, ChevronLeft, ChevronRight } from "lucide-react";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string; erro?: string; aba?: string; salvo?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase } = await requireTeacher();
  const { data: r } = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();

  // Lote da turma: posição e vizinhos
  let siblings: { id: string; student_identifier: string | null; reviewed_at: string | null }[] = [];
  if (r.inputs?.batch) {
    const { data } = await supabase.from("reports").select("id,student_identifier,reviewed_at,inputs").eq("inputs->>batch", r.inputs.batch);
    siblings = (data ?? []).sort((a, b) => (a.inputs.order ?? 0) - (b.inputs.order ?? 0));
  }
  const idx = siblings.findIndex((s) => s.id === id);
  const prev = idx > 0 ? siblings[idx - 1] : null;
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  const hasObs = Object.keys(r.inputs ?? {}).some((k) => !["studentIdentifier", "className", "period", "batch", "order", "context"].includes(k));
  const tab = sp.aba === "observacoes" || (sp.aba !== "documento" && !hasObs) ? "observacoes" : "documento";
  const tabHref = (t: string) => `/app/relatorios/${id}?aba=${t}`;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/app/relatorios" className="mb-3 inline-block text-sm font-semibold text-muted hover:text-navy">← Relatórios</Link>
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro.slice(0, 200)}</Alert></div>}
      <PageHeader icon={<FileText />} title={r.title} subtitle={`Guardado até ${dateBR(r.retention_until)} · você pode excluir a qualquer momento`} actions={<>
        {r.reviewed_at ? <ButtonLink href={`/app/relatorios/${id}/imprimir`} size="sm"><Printer className="h-4 w-4" />Imprimir / PDF</ButtonLink>
          : <span className="self-center text-sm text-muted">Revise para exportar</span>}
        <form action={duplicateReport}><input type="hidden" name="id" value={id} /><Button variant="secondary" size="sm"><Copy className="h-4 w-4" />Duplicar</Button></form>
        <form action={deleteReport}><input type="hidden" name="id" value={id} /><Button variant="danger" size="sm"><Trash2 className="h-4 w-4" />Excluir</Button></form>
      </>} />

      {siblings.length > 1 && (
        <Card className="mb-4 p-3">
          <div className="flex items-center gap-2">
            {prev ? <Link href={`/app/relatorios/${prev.id}?aba=${tab}`} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-canvas" aria-label="Estudante anterior"><ChevronLeft className="h-5 w-5" /></Link> : <span className="w-9" />}
            <div className="flex flex-1 gap-1 overflow-x-auto py-1">
              {siblings.map((s, i) => (
                <Link key={s.id} href={`/app/relatorios/${s.id}?aba=${tab}`} title={s.student_identifier ?? ""} className={cn("shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ring-1",
                  s.id === id ? "bg-navy text-white ring-navy" : s.reviewed_at ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : "bg-white text-navy ring-line")}>{s.student_identifier ?? i + 1}</Link>
              ))}
            </div>
            {next ? <Link href={`/app/relatorios/${next.id}?aba=${tab}`} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-canvas" aria-label="Próximo estudante"><ChevronRight className="h-5 w-5" /></Link> : <span className="w-9" />}
          </div>
          <p className="mt-1 text-center text-xs text-muted">{siblings.filter((s) => s.reviewed_at).length} de {siblings.length} revisados · verde = revisado</p>
        </Card>
      )}

      {sp.aviso === "clinico" && <div className="mb-4"><Alert tone="warn">Suas observações mencionam termos clínicos. Relatórios pedagógicos não devem conter diagnósticos — revise o texto antes de exportar.</Alert></div>}
      {sp.salvo && <div className="mb-4"><Alert tone="success">Documento organizado. Leia, ajuste se precisar e marque como revisado.</Alert></div>}

      <div className="mb-4 inline-flex rounded-xl bg-white p-1 ring-1 ring-line">
        {[["observacoes", "Observações"], ["documento", "Documento"]].map(([k, l]) => <Link key={k} href={tabHref(k)} className={cn("rounded-lg px-4 py-2 text-sm font-bold", tab === k ? "bg-navy text-white" : "text-navy")}>{l}</Link>)}
      </div>
      <Card className="p-5 sm:p-7">
        {tab === "observacoes"
          ? <ObservationsEditor id={r.id} inputs={r.inputs ?? {}} nextId={next?.id ?? null} position={siblings.length > 1 ? { n: idx + 1, total: siblings.length } : null} />
          : <ReportEditor id={r.id} title={r.title} body={r.body} reviewed={!!r.reviewed_at} />}
      </Card>
    </div>
  );
}
