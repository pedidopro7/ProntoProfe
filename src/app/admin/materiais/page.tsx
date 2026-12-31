import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Badge, ButtonLink, Card, Input, PageHeader, Select, Button } from "@/components/ui";
import { EDITORIAL_STATUS, KIND_LABEL, MONTHS, type MaterialKind, type EditorialStatus } from "@/lib/constants";
import { dateBR } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; tipo?: string; ano?: string; disciplina?: string; mes?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireStaff();
  const [{ data: grades }, { data: subjects }] = await Promise.all([
    supabase.from("grades").select("id,name").order("position"),
    supabase.from("subjects").select("id,name").order("name"),
  ]);
  let q = supabase.from("materials").select("id,title,kind,status,reference_month,updated_at,is_free_sample,is_demo,grade:grades(name),subject:subjects(name)").order("updated_at", { ascending: false }).limit(200);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.tipo) q = q.eq("kind", sp.tipo);
  if (sp.ano) q = q.eq("grade_id", sp.ano);
  if (sp.disciplina) q = q.eq("subject_id", sp.disciplina);
  const mes = Number(sp.mes);
  if (Number.isInteger(mes) && mes >= 1 && mes <= 12) q = q.eq("reference_month", mes);
  if (sp.q) { const t = sp.q.replace(/[%,()]/g, " ").trim(); q = q.or(`title.ilike.%${t}%,code.ilike.%${t}%`); }
  const { data } = await q;
  const rows = (data ?? []) as unknown as { id: string; title: string; kind: MaterialKind; status: EditorialStatus; reference_month: number | null; updated_at: string; is_free_sample: boolean; is_demo: boolean; grade: { name: string }; subject: { name: string } }[];
  return (
    <>
      <PageHeader title="Conteúdos" subtitle="Produção, revisão pedagógica e publicação." actions={<><ButtonLink href="/admin/materiais/lote" variant="secondary">Vários PDFs de uma vez</ButtonLink><ButtonLink href="/admin/materiais/novo">+ Enviar material</ButtonLink></>} />
      <form className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-[1fr_130px_170px_170px_150px_auto]">
        <Input name="q" defaultValue={sp.q} placeholder="Buscar título ou código" />
        <Select name="ano" defaultValue={sp.ano ?? ""}><option value="">Todos os anos</option>{(grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
        <Select name="disciplina" defaultValue={sp.disciplina ?? ""}><option value="">Todas as disciplinas</option>{(subjects ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
        <Select name="status" defaultValue={sp.status ?? ""}><option value="">Todos os status</option>{Object.entries(EDITORIAL_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Select name="tipo" defaultValue={sp.tipo ?? ""}><option value="">Todos os tipos</option>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        {sp.mes && <input type="hidden" name="mes" value={sp.mes} />}
        <Button variant="navy">Filtrar</Button>
      </form>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-left text-xs uppercase text-muted"><tr><th className="p-3">Título</th><th className="p-3">Tipo</th><th className="p-3">Ano / Disciplina</th><th className="p-3">Mês</th><th className="p-3">Status</th><th className="p-3">Atualizado</th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((m) => (
              <tr key={m.id} className="hover:bg-canvas">
                <td className="p-3"><Link href={`/admin/materiais/${m.id}`} className="font-semibold text-navy hover:text-orange-700">{m.title}</Link>{m.is_free_sample && <Badge tone="green" className="ml-2">Amostra</Badge>}{m.is_demo && <Badge tone="orange" className="ml-1">Demo</Badge>}</td>
                <td className="p-3">{KIND_LABEL[m.kind]}</td><td className="p-3">{m.grade?.name} · {m.subject?.name}</td>
                <td className="p-3">{m.reference_month ? MONTHS[m.reference_month - 1].slice(0, 3) : "—"}</td>
                <td className="p-3"><Badge tone={m.status === "published" ? "green" : m.status === "awaiting_review" ? "orange" : m.status === "archived" ? "gray" : "navy"}>{EDITORIAL_STATUS[m.status]}</Badge></td>
                <td className="p-3 text-muted">{dateBR(m.updated_at)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="p-6 text-center text-muted">Nenhum material.</td></tr>}
          </tbody>
        </table>
      </Card>
    </>
  );
}
