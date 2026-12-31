import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireTeacher } from "@/lib/session";
import { Alert, Badge, ButtonLink, Card, Disclosure } from "@/components/ui";
import { FavoriteButton } from "@/components/favorite-button";
import { PreviewZoom } from "@/components/preview-zoom";
import { DownloadLink } from "@/components/download-link";
import { SaveToFolder } from "@/components/save-to-folder";
import { MaterialGrid, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { SubjectIcon } from "@/components/subject-icon";
import { parseInstructions } from "@/lib/instructions";
import { activityKey, downloadedKeys, getQuota } from "@/lib/quota";
import { dateBR } from "@/lib/format";
import { KIND_LABEL, KIND_ROUTE, MONTHS, DIFFICULTY, typeLabel, type MaterialKind } from "@/lib/constants";
import { Download, FileCheck2, Printer, ArrowLeft, NotebookPen } from "lucide-react";

/** Uma consulta por requisição, compartilhada entre o título da aba e a página (RLS aplicada). */
const getMaterial = cache(async (id: string) => (await (await createClient()).from("materials")
  .select("*, subject:subjects(name,color,icon), grade:grades(id,name), date:holidays(name), objectives:material_objectives(objective:learning_objectives(code,description,verified))")
  .eq("id", id).maybeSingle()).data);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: (await getMaterial((await params).id))?.title ?? "Material" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireTeacher();
  const { supabase, user } = ctx;
  const [m, { data: fav }, { data: cols }, quota, owned] = await Promise.all([
    getMaterial(id),
    supabase.from("favorites").select("material_id").eq("user_id", user.id).eq("material_id", id).maybeSingle(),
    supabase.from("collections").select("id,name").order("name"),
    getQuota(supabase), downloadedKeys(supabase, user.id),
  ]);
  if (!m) notFound();
  const kind = m.kind as MaterialKind;
  const canDownload = m.is_free_sample || (ctx.hasAccess && ctx.grades.some((g) => g.id === m.grade.id)) || ctx.isStaff;
  const again = owned.has(activityKey(m));
  const blocked = canDownload && !again && quota?.left === 0;
  const category = typeLabel(m.category);
  const objectives = ((m.objectives ?? []) as { objective: { code: string | null; description: string; verified: boolean } }[]).map((o) => o.objective);
  const steps = m.instructions ? parseInstructions(m.instructions) : [];
  const isCaps = Boolean(m.code?.endsWith("-MAI"));

  // a mesma folha no outro tipo de letra e as próximas da disciplina (sequência do código)
  const same = supabase.from("materials").select(MATERIAL_SELECT).eq("status", "published").eq("grade_id", m.grade.id);
  const [{ data: twin }, { data: next }] = await Promise.all([
    m.code ? supabase.from("materials").select("id").eq("status", "published").eq("code", isCaps ? m.code.slice(0, -4) : `${m.code}-MAI`).maybeSingle() : Promise.resolve({ data: null }),
    m.code ? (isCaps ? same.like("code", "%-MAI") : same.not("code", "like", "%-MAI")).eq("kind", kind).eq("subject_id", m.subject_id).gt("code", m.code).order("code").limit(4) : Promise.resolve({ data: [] }),
  ]);
  const color = m.subject?.color ?? "#0B2D5B";
  const facts = [
    m.page_count && ["Páginas", m.page_count], m.estimated_minutes && ["Tempo estimado", `${m.estimated_minutes} min`],
    m.difficulty && ["Nível", DIFFICULTY[m.difficulty as 1 | 2 | 3]], m.theme && ["Tema", m.theme],
    m.reference_month && ["Mês", MONTHS[m.reference_month - 1]], m.code && ["Código", m.code],
  ].filter(Boolean) as [string, string | number][];
  const versions = ([["main", "colorida", true], ["main_bw", "preto e branco", m.has_bw_version], ["coloring", "para colorir", m.has_coloring_version]] as const).filter(([, , ok]) => ok);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href={`/app/${KIND_ROUTE[kind]}`} className="-mt-2 mb-1 inline-flex h-11 items-center gap-1 text-sm font-semibold text-muted hover:text-navy"><ArrowLeft className="h-4 w-4" />{({ activity: "Atividades", assessment: "Avaliações", game: "Jogos" } as Record<string, string>)[kind] ?? "Acervo"}</Link>
      <div className="grid gap-5 md:grid-cols-[1fr_340px] md:gap-8">
        <div className="rounded-3xl p-5 sm:p-8 md:self-start" style={{ background: `linear-gradient(160deg, ${color}26, ${color}0d)` }}>
          <PreviewZoom cover={m.cover_url} title={m.title} color={color} />
        </div>

        {/* No celular vem logo depois da folha: título e baixar sem precisar rolar a página toda */}
        <aside className="space-y-4 md:sticky md:top-6 md:row-span-2 md:self-start">
          <div>
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[15px] font-semibold" style={{ color }}><SubjectIcon name={m.subject?.icon} className="h-4 w-4" />{m.subject?.name} <span className="text-muted">· {m.grade?.name}</span></p>
            <h1 className="mt-1 text-2xl font-black leading-tight text-navy sm:text-3xl">{m.title}</h1>
            {m.description && <p className="mt-2 leading-relaxed text-ink">{m.description}</p>}
            {(kind !== "activity" || category || m.date || m.is_free_sample || m.is_demo) && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {kind !== "activity" && <Badge>{KIND_LABEL[kind]}</Badge>}
                {category && <Badge tone="gray">{category}</Badge>}
                {m.date && <Badge tone="orange">{m.date.name}</Badge>}
                {m.is_free_sample && <Badge tone="green">Amostra grátis</Badge>}
                {m.is_demo && <Badge tone="orange">Material demonstrativo</Badge>}
              </div>
            )}
          </div>

          <div className="space-y-2">
            {blocked ? (
              <div className="rounded-2xl bg-orange-soft p-4 text-[15px] leading-relaxed text-ink">
                <p className="font-extrabold text-navy">Você já escolheu as {quota!.limit} atividades de {quota!.month}.</p>
                <p className="mt-1">Em {dateBR(quota!.resets_on, { day: "2-digit", month: "2-digit" })} entram mais {quota!.limit}. O que você já baixou continua liberado, em todas as versões.</p>
                <ButtonLink href="/app/biblioteca?aba=historico" variant="secondary" className="mt-3 w-full">Ver o que já baixei</ButtonLink>
              </div>
            ) : canDownload ? (
              <>
                {versions.map(([role, label], i) => (
                  <div key={role} className={`flex items-stretch rounded-xl ${i === 0 ? "bg-orange text-navy-950" : "border border-line bg-white text-navy"}`}>
                    <DownloadLink href={`/api/download/${m.id}${role === "main" ? "" : `?arquivo=${role}`}`} icon={<Download className="h-5 w-5 shrink-0" aria-hidden />} busyText="Preparando o PDF…"
                      className={`flex h-13 flex-1 items-center gap-2.5 rounded-l-xl pl-4 font-bold ${i === 0 ? "hover:bg-orange-600" : "hover:bg-navy-50"}`}>Baixar {label}</DownloadLink>
                    <a href={`/api/download/${m.id}?${role === "main" ? "" : `arquivo=${role}&`}imprimir=1`} target="_blank" rel="noopener" title={`Abrir para imprimir — ${label}`} aria-label={`Imprimir versão ${label}`}
                      className={`grid h-13 w-13 place-items-center rounded-r-xl border-l ${i === 0 ? "border-navy-950/15 hover:bg-orange-600" : "border-line hover:bg-navy-50"}`}><Printer className="h-5 w-5" aria-hidden /></a>
                  </div>
                ))}
                {m.has_answer_key && <DownloadLink href={`/api/download/${m.id}?arquivo=answer_key`} icon={<FileCheck2 className="h-5 w-5 shrink-0" aria-hidden />} className="flex h-13 w-full items-center gap-2.5 rounded-xl border border-line bg-white pl-4 font-bold text-navy hover:bg-navy-50">Guia do professor (respostas)</DownloadLink>}
                {quota && quota.left !== null && <p className="px-1 text-sm leading-relaxed text-muted">{again ? "Você já baixou esta atividade: pode baixar de novo, em qualquer versão, sem contar no mês." : <>Conta como 1 das <b className="text-navy">{quota.left}</b> que faltam em {quota.month}. Depois, todas as versões dela ficam liberadas.</>}</p>}
              </>
            ) : (
              <>
                <Alert tone="warn">Assine para baixar este material.</Alert>
                <ButtonLink href="/app/assinatura" className="w-full">Ver planos</ButtonLink>
              </>
            )}
            {twin && <Link href={`/app/material/${twin.id}`} className="flex min-h-11 items-center justify-center text-sm font-semibold text-navy underline underline-offset-4">{isCaps ? "Ver esta folha em letra comum" : "Ver esta folha em letra MAIÚSCULA"}</Link>}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <FavoriteButton materialId={m.id} initial={!!fav} className="w-full px-3" />
            <ButtonLink href={`/app/planejador/novo?material=${m.id}`} variant="secondary" className="px-3"><NotebookPen className="h-5 w-5" />Pôr no plano</ButtonLink>
          </div>
          <Disclosure title="Guardar em uma pasta"><SaveToFolder materialId={m.id} folders={cols ?? []} /></Disclosure>
        </aside>

        <div className="min-w-0 space-y-4">
          {steps.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-extrabold text-navy">Como aplicar</h2>
              <dl className="mt-3 space-y-4">
                {steps.map((b, i) => <div key={i}>{b.label && <dt className="text-sm font-bold text-orange-700">{b.label}</dt>}<dd className="mt-0.5 whitespace-pre-line text-[15px] leading-relaxed text-ink">{b.text}</dd></div>)}
              </dl>
            </Card>
          )}

          <Card className="p-5 sm:p-6">
            <h2 className="text-lg font-extrabold text-navy">Objetivos de aprendizagem</h2>
            {m.curriculum_code && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[15px]"><Badge tone="navy">{m.curriculum_code}</Badge>
                {m.curriculum_source_url && <a href={m.curriculum_source_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-navy underline underline-offset-4">Ver no Currículo da Cidade{m.curriculum_source_page ? ` (PDF p. ${m.curriculum_source_page})` : ""}</a>}
              </p>
            )}
            {objectives.length ? (
              <ul className="mt-3 space-y-2 text-[15px]">
                {objectives.map((o, i) => <li key={i} className="flex gap-2">{o.code && o.code !== m.curriculum_code && <Badge tone="navy" className="shrink-0">{o.code}</Badge>}<span>{o.description}</span></li>)}
              </ul>
            ) : m.curriculum_code ? null : <p className="mt-2 text-sm text-muted">{m.is_demo ? "Material demonstrativo: vínculo curricular pendente de revisão pedagógica." : "Vínculo curricular em revisão."}</p>}
          </Card>

          {m.is_demo && <Alert tone="warn">Este é um material demonstrativo para testar a plataforma. Não foi validado como conteúdo curricular.</Alert>}

          <dl className="flex flex-wrap gap-x-6 gap-y-2 px-1 text-sm">
            {facts.map(([k, v]) => <div key={k} className="flex gap-1.5"><dt className="text-muted">{k}</dt><dd className="font-semibold text-navy">{v}</dd></div>)}
          </dl>
          {canDownload && <p className="px-1 text-sm text-muted">O PDF sai identificado com a sua licença individual (final {ctx.profile.license_code.slice(-3)}).</p>}
        </div>
      </div>

      {(next ?? []).length > 0 && (
        <section className="mt-9">
          <h2 className="mb-3 text-xl font-extrabold text-navy">Próximas de {m.subject?.name}</h2>
          <MaterialGrid rows={next as unknown as MaterialRow[]} ctx={ctx} className="md:grid-cols-4" />
        </section>
      )}
    </div>
  );
}
