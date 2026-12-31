import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { ReviewForm } from "@/components/admin/review-form";
import { ACTIVITY_FORMATS, EDITORIAL_STATUS, MONTHS, type ActivityFormat, type EditorialStatus } from "@/lib/constants";
import { cn } from "@/lib/cn";

export const metadata = { title: "Revisão pedagógica" };
const PAGE = 10;
const FILAS = [["pendentes", "Aguardando revisão"], ["correcao", "Em correção"], ["sem-revisao", "Publicados sem revisão"], ["duplicatas", "Possíveis duplicatas"], ["diversidade", "Diversidade"]] as const;
type Fila = (typeof FILAS)[number][0];
type Row = { id: string; title: string; code: string | null; status: EditorialStatus; cover_url: string | null; activity_format: string | null; reference_month: number | null; grade: { name: string } | null; subject: { name: string } | null };
const SELECT = "id,title,code,status,cover_url,activity_format,reference_month,grade:grades(name),subject:subjects(name)";

export default async function Page({ searchParams }: { searchParams: Promise<{ fila?: string; p?: string; ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const fila: Fila = (FILAS.find(([k]) => k === sp.fila)?.[0] ?? "pendentes");
  const page = Math.max(1, Number(sp.p) || 1);
  const ctx = await requireStaff();
  const { supabase } = ctx;
  const canReview = ["reviewer", "admin"].includes(ctx.profile.role);

  // Contagens das filas; "publicados sem revisão" é calculada no banco (sem o corte de 1000 linhas)
  const [{ count: nPend }, { count: nFix }, { data: unrev }, { data: dupRows }] = await Promise.all([
    supabase.from("materials").select("id", { count: "exact", head: true }).eq("status", "awaiting_review"),
    supabase.from("materials").select("id", { count: "exact", head: true }).eq("status", "awaiting_fix"),
    supabase.rpc("unreviewed_published", { p_offset: fila === "sem-revisao" ? (page - 1) * PAGE : 0, p_limit: fila === "sem-revisao" ? PAGE : 1 }),
    supabase.rpc("possible_duplicates"),
  ]);
  const dups = (dupRows ?? []) as Dup[];
  const unrevRows = (unrev ?? []) as { id: string; total: number }[];
  let nUnrev = Number(unrevRows[0]?.total ?? 0);
  if (!unrevRows.length && fila === "sem-revisao" && page > 1) {
    const { data: c } = await supabase.rpc("unreviewed_published", { p_offset: 0, p_limit: 1 });
    nUnrev = Number((c as { total: number }[] | null)?.[0]?.total ?? 0);
  }
  const counts: Record<Fila, number | null> = { pendentes: nPend ?? 0, correcao: nFix ?? 0, "sem-revisao": nUnrev, duplicatas: dups.length, diversidade: null };

  let rows: Row[] = [];
  let total = 0;
  if (fila === "pendentes" || fila === "correcao") {
    const { data, count } = await supabase.from("materials").select(SELECT, { count: "exact" })
      .eq("status", fila === "pendentes" ? "awaiting_review" : "awaiting_fix")
      .order("code", { ascending: true, nullsFirst: false }).order("updated_at", { ascending: true })
      .range((page - 1) * PAGE, page * PAGE - 1);
    rows = (data ?? []) as unknown as Row[]; total = count ?? 0;
  } else if (fila === "sem-revisao") {
    total = nUnrev;
    if (unrevRows.length) {
      const { data } = await supabase.from("materials").select(SELECT).in("id", unrevRows.map((r) => r.id));
      const order = new Map(unrevRows.map((r, i) => [r.id, i]));
      rows = ((data ?? []) as unknown as Row[]).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
  }

  const back = `/admin/revisao?fila=${fila}&p=${page}`;
  return (
    <>
      <PageHeader title="Revisão pedagógica" subtitle="Nada vai para os professores sem uma pessoa conferir o material com o checklist de qualidade." />
      {sp.erro && <div className="mb-4"><Alert tone="error">{sp.erro}</Alert></div>}
      {sp.ok && <div className="mb-4"><Alert tone="success">{sp.ok === "changes_requested" ? "Devolvido para correção." : sp.ok === "publish" ? "Aprovado e publicado." : "Revisão registrada."}</Alert></div>}
      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Filas de revisão">
        {FILAS.map(([k, l]) => (
          <Link key={k} href={`/admin/revisao?fila=${k}`} className={cn("rounded-xl border px-4 py-2 text-sm font-bold", fila === k ? "border-navy bg-navy text-white" : "border-line bg-white text-navy hover:bg-canvas")}>
            {l}{counts[k] != null && <span className="ml-1.5 opacity-70">{counts[k]}</span>}
          </Link>
        ))}
      </nav>
      {fila === "duplicatas" ? <Duplicates supabase={supabase} pairs={dups} /> : fila === "diversidade" ? <Diversity supabase={supabase} /> : (
        <>
          {fila === "sem-revisao" && rows.length > 0 && <p className="mb-4 text-sm text-muted">Já estão visíveis para os professores. Revise e marque o formato; se algo estiver errado, “Pedir correções” tira o material do acervo até ser corrigido.</p>}
          <div className="space-y-4">
            {rows.map((m) => (
              <Card key={m.id} id={`m-${m.id}`} className="grid gap-4 p-4 md:grid-cols-[160px_1fr]">
                <div>
                  {m.cover_url ? <a href={`/api/download/${m.id}?imprimir=1`} target="_blank" rel="noopener"><img src={m.cover_url} alt={`Miniatura de ${m.title}`} className="w-full rounded-lg border border-line" loading="lazy" /></a>
                    : <div className="grid aspect-[3/4] place-items-center rounded-lg bg-canvas text-xs text-muted">Sem miniatura</div>}
                  <div className="mt-2 flex flex-col gap-1 text-xs font-semibold">
                    <a className="text-navy underline" href={`/api/download/${m.id}?imprimir=1`} target="_blank" rel="noopener">Abrir folha do aluno</a>
                    <a className="text-navy underline" href={`/api/download/${m.id}?arquivo=answer_key&imprimir=1`} target="_blank" rel="noopener">Abrir guia / gabarito</a>
                  </div>
                </div>
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Link href={`/admin/materiais/${m.id}`} className="font-extrabold text-navy hover:text-orange-700">{m.title}</Link>
                    <Badge>{EDITORIAL_STATUS[m.status]}</Badge>
                    {m.activity_format && <Badge tone="navy">{ACTIVITY_FORMATS[m.activity_format as ActivityFormat]}</Badge>}
                  </div>
                  <p className="mb-3 text-xs text-muted">{m.code && <span className="font-mono">{m.code} · </span>}{m.grade?.name} · {m.subject?.name}{m.reference_month ? ` · ${MONTHS[m.reference_month - 1]}` : ""}</p>
                  {canReview ? <ReviewForm id={m.id} format={m.activity_format} back={back} compact allowPublish={m.status !== "published"} />
                    : <p className="text-sm text-muted">Somente revisores pedagógicos e administradores registram a revisão.</p>}
                </div>
              </Card>
            ))}
            {!rows.length && <Card className="p-8 text-center text-muted">Nada nesta fila.</Card>}
          </div>
          {total > PAGE && (
            <div className="mt-5 flex items-center justify-between text-sm">
              {page > 1 ? <Link className="font-semibold text-navy underline" href={`/admin/revisao?fila=${fila}&p=${page - 1}`}>← Anteriores</Link> : <span />}
              <span className="text-muted">Página {page} de {Math.ceil(total / PAGE)}</span>
              {page * PAGE < total ? <Link className="font-semibold text-navy underline" href={`/admin/revisao?fila=${fila}&p=${page + 1}`}>Próximos →</Link> : <span />}
            </div>
          )}
        </>
      )}
    </>
  );
}

type Dup = { reason: "mesmo_arquivo" | "mesmo_titulo"; material_a: string; material_b: string };
const DUP_REASON = { mesmo_arquivo: "Mesmo arquivo PDF", mesmo_titulo: "Mesmo título no mesmo ano e disciplina" } as const;

/** Possíveis duplicatas: pares para uma pessoa decidir (nada é arquivado automaticamente). */
async function Duplicates({ supabase, pairs }: { supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"]; pairs: Dup[] }) {
  if (!pairs.length) return <Card className="p-8 text-center text-muted">Nenhuma duplicata encontrada: nenhum PDF principal repetido e nenhum título repetido no mesmo ano e disciplina.</Card>;
  const ids = [...new Set(pairs.slice(0, 100).flatMap((p) => [p.material_a, p.material_b]))];
  const { data } = await supabase.from("materials").select(SELECT).in("id", ids);
  const byId = new Map(((data ?? []) as unknown as Row[]).map((m) => [m.id, m]));
  const side = (m?: Row) => m ? (
    <div className="flex gap-3">
      {m.cover_url ? <img src={m.cover_url} alt="" className="h-24 w-[4.5rem] shrink-0 rounded border border-line object-cover" loading="lazy" /> : <div className="h-24 w-[4.5rem] shrink-0 rounded bg-canvas" />}
      <div className="min-w-0 text-sm">
        <Link href={`/admin/materiais/${m.id}`} className="font-bold text-navy hover:text-orange-700">{m.title}</Link>
        <p className="text-xs text-muted">{m.code && <span className="font-mono">{m.code} · </span>}{m.grade?.name} · {m.subject?.name}{m.reference_month ? ` · ${MONTHS[m.reference_month - 1]}` : ""}</p>
        <div className="mt-1 flex flex-wrap gap-2"><Badge>{EDITORIAL_STATUS[m.status]}</Badge>
          <a className="text-xs font-semibold text-navy underline" href={`/api/download/${m.id}?imprimir=1`} target="_blank" rel="noopener">Abrir PDF</a></div>
      </div>
    </div>
  ) : <p className="text-sm text-muted">Material indisponível.</p>;
  return (
    <>
      <p className="mb-4 text-sm text-muted">Compare os dois lados. Se forem o mesmo conteúdo, abra o que deve sair e use “Arquivar” na página do material. Títulos iguais podem ser intencionais (ex.: partes 1 e 2) — a decisão é da equipe.</p>
      <div className="space-y-3">
        {pairs.slice(0, 100).map((p) => (
          <Card key={`${p.reason}:${p.material_a}:${p.material_b}`} className="p-4">
            <Badge tone="orange">{DUP_REASON[p.reason]}</Badge>
            <div className="mt-3 grid gap-4 md:grid-cols-2">{side(byId.get(p.material_a))}{side(byId.get(p.material_b))}</div>
          </Card>
        ))}
      </div>
      {pairs.length > 100 && <p className="mt-3 text-sm text-muted">Mostrando 100 de {pairs.length} pares.</p>}
    </>
  );
}

/** Diversidade didática: em cada bloco de 10 atividades (mesmo ano, disciplina e mês, na ordem do código),
 *  conta os formatos. Alerta se houver menos de 3 formatos ou um formato em mais de 4 das 10. */
async function Diversity({ supabase }: { supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"] }) {
  const { data } = await supabase.from("materials").select("id,code,title,activity_format,reference_month,grade:grades(name,position),subject:subjects(name)")
    .eq("kind", "activity").in("status", ["awaiting_review", "approved", "scheduled", "published"]).order("code", { ascending: true, nullsFirst: false }).order("title").limit(5000);
  const rows = (data ?? []) as unknown as { id: string; code: string | null; title: string; activity_format: string | null; reference_month: number | null; grade: { name: string; position: number }; subject: { name: string } }[];
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = `${r.grade.position}|${r.grade.name}|${r.subject.name}|${r.reference_month ?? 0}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const blocks = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).flatMap(([k, list]) => {
    const [, grade, subject, month] = k.split("|");
    return Array.from({ length: Math.ceil(list.length / 10) }, (_, i) => {
      const items = list.slice(i * 10, i * 10 + 10);
      const tally = new Map<string, number>();
      items.forEach((it) => it.activity_format && tally.set(it.activity_format, (tally.get(it.activity_format) ?? 0) + 1));
      const missing = items.filter((it) => !it.activity_format).length;
      const top = Math.max(0, ...tally.values());
      const issue = missing ? `${missing} sem formato definido` : tally.size < 3 ? "Menos de 3 formatos diferentes" : top > 4 ? "Um formato repetido em mais de 4 atividades" : null;
      return { label: `${grade} · ${subject} · ${Number(month) ? MONTHS[Number(month) - 1] : "sem mês"} · ${i * 10 + 1}–${i * 10 + items.length}`, tally, issue };
    });
  });
  if (!blocks.length) return <Card className="p-8 text-center text-muted">Nenhuma atividade em revisão ou publicada.</Card>;
  const bad = blocks.filter((b) => b.issue).length;
  return (
    <>
      <p className="mb-4 text-sm text-muted">Cada bloco de 10 atividades deve variar o formato didático (mínimo 3 formatos; nenhum em mais de 4). {bad ? <b className="text-amber-800">{bad} de {blocks.length} blocos precisam de atenção.</b> : <b className="text-green-800">Todos os blocos estão variados.</b>} O formato é marcado na revisão.</p>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-left text-xs uppercase text-muted"><tr><th className="p-3">Bloco</th><th className="p-3">Formatos</th><th className="p-3">Situação</th></tr></thead>
          <tbody className="divide-y divide-line">
            {blocks.map((b) => (
              <tr key={b.label}>
                <td className="p-3 font-semibold text-navy">{b.label}</td>
                <td className="p-3 text-xs">{[...b.tally.entries()].map(([f, n]) => `${ACTIVITY_FORMATS[f as ActivityFormat] ?? f} (${n})`).join(" · ") || "—"}</td>
                <td className="p-3">{b.issue ? <Badge tone="orange">{b.issue}</Badge> : <Badge tone="green">Variado</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
