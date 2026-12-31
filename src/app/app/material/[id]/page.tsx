import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireTeacher } from "@/lib/session";
import { Alert, Badge, ButtonLink, Card, Select, Button } from "@/components/ui";
import { FavoriteButton } from "@/components/favorite-button";
import { PaperPreview } from "@/components/paper-preview";
import { SubjectIcon } from "@/components/subject-icon";
import { addToCollection } from "@/app/app/actions";
import { KIND_LABEL, KIND_ROUTE, MONTHS, DIFFICULTY, ASSESSMENT_CATEGORIES, GAME_CATEGORIES, type MaterialKind } from "@/lib/constants";
import { dateBR } from "@/lib/format";
import { Download, FileCheck2, Printer, ArrowLeft } from "lucide-react";

/** Uma consulta por requisição, compartilhada entre o título da aba e a página (RLS aplicada). */
const getMaterial = cache(async (id: string) => (await (await createClient()).from("materials")
  .select("*, subject:subjects(name,color,icon), grade:grades(id,name), objectives:material_objectives(objective:learning_objectives(code,description,verified))")
  .eq("id", id).maybeSingle()).data);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: (await getMaterial((await params).id))?.title ?? "Material" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireTeacher();
  const { supabase, user } = ctx;
  const [m, { data: fav }, { data: cols }] = await Promise.all([
    getMaterial(id),
    supabase.from("favorites").select("material_id").eq("user_id", user.id).eq("material_id", id).maybeSingle(),
    supabase.from("collections").select("id,name").order("name"),
  ]);
  if (!m) notFound();
  const kind = m.kind as MaterialKind;
  const canDownload = m.is_free_sample || (ctx.hasAccess && ctx.grades.some((g) => g.id === m.grade.id)) || ctx.isStaff;
  const category = [...ASSESSMENT_CATEGORIES, ...GAME_CATEGORIES].find(([v]) => v === m.category)?.[1];
  const objectives = ((m.objectives ?? []) as { objective: { code: string | null; description: string; verified: boolean } }[]).map((o) => o.objective);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={`/app/${KIND_ROUTE[kind]}`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-navy"><ArrowLeft className="h-4 w-4" />{({ activity: "Atividades", assessment: "Avaliações", game: "Jogos" } as Record<string, string>)[kind] ?? "Acervo"}</Link>
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-6 rounded-3xl p-6 sm:p-10" style={{ background: `linear-gradient(160deg, ${m.subject?.color ?? "#0B2D5B"}1f, ${m.subject?.color ?? "#0B2D5B"}08)` }}>
            <div className="flex items-end justify-center gap-4">
              <PaperPreview cover={m.cover_url} title={m.title} color={m.subject?.color} size="lg" priority className="w-[min(70%,300px)] shadow-[0_30px_60px_-24px_rgb(11_45_91/.45)]" />
              {m.page_count && m.page_count > 1 && <div className="hidden w-24 -translate-y-3 rotate-3 sm:block"><PaperPreview title="" color={m.subject?.color} /></div>}
            </div>
            <p className="mt-4 text-center text-xs text-muted">Pré-visualização da primeira página · o PDF baixado é identificado com a sua licença</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge>{KIND_LABEL[kind]}</Badge>
            {category && <Badge tone="gray">{category}</Badge>}
            {m.is_free_sample && <Badge tone="green">Amostra grátis</Badge>}
            {m.is_demo && <Badge tone="orange">Material demonstrativo</Badge>}
          </div>
          <h1 className="mt-3 text-2xl font-black text-navy sm:text-3xl">{m.title}</h1>
          <p className="mt-1 flex items-center gap-1.5 font-semibold" style={{ color: m.subject?.color }}><SubjectIcon name={m.subject?.icon} className="h-4 w-4" />{m.subject?.name} <span className="text-muted">· {m.grade?.name}</span><span className="text-muted">{m.reference_month ? ` · ${MONTHS[m.reference_month - 1]}` : ""}</span></p>
          {m.description && <p className="mt-5 leading-relaxed text-ink">{m.description}</p>}


          {m.instructions && (
            <Card className="mt-6 p-5">
              <h2 className="font-extrabold text-navy">Como aplicar</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-muted">{m.instructions}</p>
            </Card>
          )}

          <Card className="mt-4 p-5">
            <h2 className="font-extrabold text-navy">Objetivos de aprendizagem</h2>
            {m.curriculum_code && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[15px]"><Badge tone="navy">{m.curriculum_code}</Badge>
                {m.curriculum_source_url && <a href={m.curriculum_source_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline underline-offset-4">Ver no Currículo da Cidade{m.curriculum_source_page ? ` (PDF p. ${m.curriculum_source_page})` : ""}</a>}
              </p>
            )}
            {objectives.length ? (
              <ul className="mt-3 space-y-2 text-[15px]">
                {objectives.map((o, i) => <li key={i} className="flex gap-2">{o.code && o.code !== m.curriculum_code && <Badge tone="navy" className="shrink-0">{o.code}</Badge>}<span>{o.description}</span></li>)}
              </ul>
            ) : m.curriculum_code ? null : <p className="mt-2 text-sm text-muted">{m.is_demo ? "Material demonstrativo: vínculo curricular pendente de revisão pedagógica." : "Vínculo curricular em revisão."}</p>}
          </Card>

          {m.is_demo && <div className="mt-4"><Alert tone="warn">Este é um material demonstrativo para testar a plataforma. Não foi validado como conteúdo curricular.</Alert></div>}
        </div>

        <aside className="space-y-4 md:sticky md:top-6 md:self-start">
          <Card className="p-5">
            <dl className="space-y-2.5 text-sm">
              {m.page_count && <div className="flex justify-between"><dt className="text-muted">Páginas</dt><dd className="font-semibold text-navy">{m.page_count}</dd></div>}
              {m.estimated_minutes && <div className="flex justify-between"><dt className="text-muted">Tempo estimado</dt><dd className="font-semibold text-navy">{m.estimated_minutes} min</dd></div>}
              {m.difficulty && <div className="flex justify-between"><dt className="text-muted">Nível</dt><dd className="font-semibold text-navy">{DIFFICULTY[m.difficulty as 1 | 2 | 3]}</dd></div>}
              {m.theme && <div className="flex justify-between gap-3"><dt className="text-muted">Tema</dt><dd className="text-right font-semibold text-navy">{m.theme}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Publicado em</dt><dd className="font-semibold text-navy">{dateBR(m.published_at)}</dd></div>
              {m.code && <div className="flex justify-between gap-3"><dt className="text-muted">Código</dt><dd className="font-mono text-xs font-semibold text-navy">{m.code}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Versão</dt><dd className="font-semibold text-navy">{m.version}</dd></div>
            </dl>
            <div className="mt-5 space-y-2">
              {canDownload ? (
                <>
                  {([
                    ["main", "Colorida", true],
                    ["main_bw", "Preto e branco", m.has_bw_version],
                    ["coloring", "Para colorir", m.has_coloring_version],
                  ] as const).filter(([, , ok]) => ok).map(([role, label], i) => (
                    <div key={role} className={`flex items-center gap-2 rounded-xl ${i === 0 ? "bg-orange text-white" : "border border-line text-navy"}`}>
                      <a href={`/api/download/${m.id}${role === "main" ? "" : `?arquivo=${role}`}`} className={`flex h-12 flex-1 items-center gap-2 pl-4 font-bold ${i === 0 ? "hover:opacity-90" : "hover:text-orange-700"}`}>
                        <Download className="h-5 w-5" />Baixar {label.toLowerCase()}
                      </a>
                      <a href={`/api/download/${m.id}?${role === "main" ? "" : `arquivo=${role}&`}imprimir=1`} target="_blank" rel="noopener" title={`Abrir para imprimir — ${label}`} aria-label={`Imprimir versão ${label}`}
                        className={`grid h-12 w-12 place-items-center rounded-r-xl ${i === 0 ? "border-l border-white/30 hover:bg-white/10" : "border-l border-line hover:bg-navy-50"}`}><Printer className="h-5 w-5" /></a>
                    </div>
                  ))}
                  {m.has_answer_key && <a href={`/api/download/${m.id}?arquivo=answer_key`} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line font-semibold text-navy hover:bg-navy-50"><FileCheck2 className="h-4 w-4" />Guia do professor (respostas)</a>}
                  <p className="pt-1 text-center text-xs text-muted">PDF identificado com sua licença individual ({ctx.profile.license_code}).</p>
                </>
              ) : (
                <>
                  <Alert tone="warn">Assine para baixar este material.</Alert>
                  <ButtonLink href="/app/assinatura" className="w-full">Ver planos</ButtonLink>
                </>
              )}
            </div>
          </Card>
          <Card className="space-y-3 p-5">
            <FavoriteButton materialId={m.id} initial={!!fav} />
            {(cols ?? []).length > 0 && (
              <form action={addToCollection} className="flex gap-2">
                <input type="hidden" name="material_id" value={m.id} />
                <Select name="collection_id" aria-label="Pasta" className="h-10 text-sm" required defaultValue=""><option value="" disabled>Salvar em pasta…</option>{cols!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                <Button size="sm" variant="secondary" className="h-10">Salvar</Button>
              </form>
            )}
            {(cols ?? []).length === 0 && <Link href="/app/biblioteca" className="block text-sm font-semibold text-navy underline">Criar uma pasta na biblioteca</Link>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
