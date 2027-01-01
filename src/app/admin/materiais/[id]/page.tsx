import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Alert, Badge, Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { MaterialForm } from "@/components/admin/material-form";
import { FileUpload } from "@/components/admin/file-upload";
import { ReviewForm } from "@/components/admin/review-form";
import { changeStatus, duplicateMaterial, publishFromForm, linkObjective, unlinkObjective } from "../actions";
import { taxonomy } from "../data";
import { EDITORIAL_STATUS, type EditorialStatus } from "@/lib/constants";
import { dateBR } from "@/lib/format";

const NEXT: Record<EditorialStatus, EditorialStatus[]> = {
  draft: ["in_production", "awaiting_review", "archived"], in_production: ["awaiting_review", "draft", "archived"],
  awaiting_review: ["approved", "awaiting_fix"], awaiting_fix: ["in_production", "awaiting_review"],
  approved: ["published", "scheduled", "awaiting_fix"], scheduled: ["published", "approved", "archived"],
  published: ["archived", "awaiting_fix"], archived: ["published", "draft"],
};

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string; ok?: string; criado?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ctx = await requireStaff();
  const { supabase } = ctx;
  const { data: m } = await supabase.from("materials").select("*").eq("id", id).maybeSingle();
  if (!m) notFound();
  const [t, { data: files }, { data: history }, { data: linked }, { data: objectives }, { data: reviews }] = await Promise.all([
    taxonomy(supabase),
    supabase.from("material_files").select("id,file_role,version,is_current,size_bytes,created_at").eq("material_id", id).order("created_at", { ascending: false }),
    supabase.from("material_status_history").select("from_status,to_status,note,created_at,who:profiles!material_status_history_changed_by_fkey(full_name)").eq("material_id", id).order("created_at", { ascending: false }),
    supabase.from("material_objectives").select("reviewed, objective:learning_objectives(id,code,description)").eq("material_id", id),
    supabase.from("learning_objectives").select("id,code,description,verified").eq("grade_id", m.grade_id).eq("subject_id", m.subject_id).limit(200),
    supabase.from("material_reviews").select("decision,notes,created_at,who:profiles!material_reviews_reviewer_id_fkey(full_name)").eq("material_id", id).order("created_at", { ascending: false }).limit(3),
  ]);
  const lastReview = (reviews ?? [])[0] as unknown as { decision: string; notes: string | null; created_at: string; who: { full_name: string } | null } | undefined;
  const needsReview = !["approved", "scheduled", "published", "archived"].includes(m.status);
  const canPublish = ["reviewer", "admin"].includes(ctx.profile.role);
  const options = NEXT[m.status as EditorialStatus].filter((s) => canPublish || !["approved", "scheduled", "published"].includes(s));

  return (
    <>
      <Link href="/admin/materiais" className="mb-3 inline-block text-sm font-semibold text-muted">← Conteúdos</Link>
      <PageHeader title={m.title} subtitle={<>{m.code && <span className="font-mono">{m.code} · </span>}Versão {m.version} · <Badge>{EDITORIAL_STATUS[m.status as EditorialStatus]}</Badge>{m.published_at && <> · publicado em {dateBR(m.published_at)}</>}</>}
        actions={<form action={duplicateMaterial}><input type="hidden" name="id" value={id} /><Button variant="secondary" size="sm">Duplicar</Button></form>} />
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro}</Alert></div>}
      {sp.ok && <div className="mb-4"><Alert tone="success">Status atualizado.</Alert></div>}
      {sp.criado && <div className="mb-4"><Alert tone="success">Rascunho criado. Agora envie o PDF principal.</Alert></div>}
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card className="p-6"><MaterialForm initial={m} {...t} /></Card>
        <div className="space-y-5">
          <Card className="p-5">
            <p className="font-extrabold text-navy">Publicação</p>
            {lastReview ? (
              <p className={`mt-2 rounded-xl p-3 text-xs ${lastReview.decision === "approved" ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900"}`}>
                <b>{lastReview.decision === "approved" ? "Revisão pedagógica aprovada" : "Correções pedidas"}</b> · {lastReview.who?.full_name ?? "—"} · {dateBR(lastReview.created_at)}
                {lastReview.notes && <span className="mt-1 block">{lastReview.notes}</span>}
              </p>
            ) : m.status === "published" ? (
              <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><b>Publicado sem revisão registrada.</b> Faça a revisão em <Link href="/admin/revisao?fila=sem-revisao" className="underline">Revisão pedagógica</Link>.</p>
            ) : null}
            {canPublish && needsReview && (
              <div className="mt-3"><p className="mb-2 text-sm font-bold text-navy">Revisão pedagógica</p><ReviewForm id={id} format={m.activity_format} /></div>
            )}
            {!canPublish && needsReview && <p className="mt-2 text-xs text-muted">Quando estiver pronto, mude para “Aguardando revisão”.</p>}
            {canPublish && ["approved", "scheduled", "archived"].includes(m.status) && (
              <form action={publishFromForm} className="mt-3">
                <input type="hidden" name="id" value={id} />
                <Button className="w-full">Publicar agora</Button>
                <p className="mt-1.5 text-xs text-muted">Fica visível para professores do {t.grades.find((g) => g.id === m.grade_id)?.name}.</p>
              </form>
            )}
            {m.status === "published" && <p className="mt-2 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">Publicado — visível para professores do {t.grades.find((g) => g.id === m.grade_id)?.name}.</p>}
            {m.status === "scheduled" && <p className="mt-2 rounded-xl bg-navy-50 p-3 text-sm font-semibold text-navy">Agendado para {dateBR(m.scheduled_for)}.</p>}
            <p className="mt-5 text-sm font-bold text-navy">Outro status</p>
            <form action={changeStatus} className="mt-3 space-y-2">
              <input type="hidden" name="id" value={id} />
              <Select name="status">{options.map((s) => <option key={s} value={s}>{EDITORIAL_STATUS[s]}</option>)}</Select>
              {options.includes("scheduled") && <label className="block text-xs text-muted">Se agendar: dia da publicação (entra por volta das 6h)<Input name="scheduled_for" type="date" className="mt-1" /></label>}
              <Input name="note" placeholder="Observação (ex.: correções solicitadas)" />
              <Button className="w-full" variant="navy">Atualizar status</Button>
            </form>
            {!canPublish && <p className="mt-2 text-xs text-muted">Aprovação e publicação são feitas pela revisão pedagógica.</p>}
            <ul className="mt-4 space-y-2 text-xs">
              {((history ?? []) as unknown as { from_status: string | null; to_status: string; note: string | null; created_at: string; who: { full_name: string } | null }[]).map((h, i) => (
                <li key={i} className="border-l-2 border-line pl-2"><b>{EDITORIAL_STATUS[h.to_status as EditorialStatus]}</b> · {h.who?.full_name ?? "—"} · {dateBR(h.created_at)}{h.note && <span className="block text-muted">{h.note}</span>}</li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <p className="mb-3 font-extrabold text-navy">Arquivos (armazenamento privado)</p>
            <FileUpload materialId={id} cover={m.cover_url} />
            <ul className="mt-4 space-y-1 text-xs text-muted">
              {(files ?? []).map((f) => <li key={f.id}>{f.file_role} v{f.version} {f.is_current ? <Badge tone="green">atual</Badge> : null} · {dateBR(f.created_at)}{f.size_bytes ? ` · ${(f.size_bytes / 1024).toFixed(0)} KB` : ""}</li>)}
            </ul>
          </Card>
          <Card className="p-5">
            <p className="font-extrabold text-navy">Vínculo curricular</p>
            <ul className="mt-2 space-y-2 text-sm">
              {((linked ?? []) as unknown as { reviewed: boolean; objective: { id: string; code: string | null; description: string } }[]).map((l) => (
                <li key={l.objective.id} className="flex items-start justify-between gap-2"><span>{l.objective.code && <b>{l.objective.code} </b>}{l.objective.description}{l.reviewed && <Badge tone="green" className="ml-1">revisado</Badge>}</span>
                  <form action={unlinkObjective}><input type="hidden" name="material_id" value={id} /><input type="hidden" name="objective_id" value={l.objective.id} /><button className="text-xs text-muted hover:text-red-700">remover</button></form></li>
              ))}
            </ul>
            {(objectives ?? []).length ? (
              <form action={linkObjective} className="mt-3 space-y-2">
                <input type="hidden" name="material_id" value={id} />
                <Select name="objective_id">{objectives!.map((o) => <option key={o.id} value={o.id}>{o.code ? `${o.code} — ` : ""}{o.description.slice(0, 90)}{o.verified ? "" : " (não verificado)"}</option>)}</Select>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="reviewed" />Vínculo revisado pedagogicamente</label>
                <Button size="sm" variant="secondary">Vincular</Button>
              </form>
            ) : <p className="mt-2 text-xs text-muted">Nenhum objetivo cadastrado para este ano/disciplina. Cadastre em <Link href="/admin/curriculo" className="underline">Currículo</Link> a partir do documento oficial.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
