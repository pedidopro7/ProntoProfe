import { requireStaff } from "@/lib/session";
import { Badge, Button, Card, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { saveObjective, saveNetwork, saveCurriculumVersion } from "../actions";

export default async function Page() {
  const ctx = await requireStaff();
  const { supabase } = ctx;
  const [{ data: nets }, { data: docs }, { data: grades }, { data: subjects }, { data: objs }] = await Promise.all([
    supabase.from("networks").select("*").order("name"),
    supabase.from("curriculum_documents").select("*, versions:curriculum_versions(*)"),
    supabase.from("grades").select("id,name,network_id").order("position"),
    supabase.from("subjects").select("id,name").order("name"),
    supabase.from("learning_objectives").select("id,code,description,verified,grade:grades(name),subject:subjects(name)").order("created_at", { ascending: false }).limit(100),
  ]);
  const versions = (docs ?? []).flatMap((d) => (d.versions ?? []).map((v: { id: string; version_label: string }) => ({ ...v, doc: d.title })));
  return (
    <>
      <PageHeader title="Currículo" subtitle="Estrutura multi-rede. Cadastre objetivos somente a partir do documento oficial — nunca invente códigos." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <p className="font-extrabold text-navy">Redes de ensino</p>
          <ul className="mt-2 space-y-1 text-sm">{(nets ?? []).map((n) => <li key={n.id}>{n.name} {n.is_commercially_available ? <Badge tone="green">comercial</Badge> : <Badge tone="gray">em preparação</Badge>}</li>)}</ul>
          {ctx.isAdmin && <form action={saveNetwork} className="mt-4 grid grid-cols-2 gap-2"><Input name="name" placeholder="Nome" required /><Input name="short_name" placeholder="Nome curto" required /><Input name="slug" placeholder="slug" required /><Input name="state" placeholder="UF" maxLength={2} /><Button size="sm" variant="secondary">Adicionar rede</Button></form>}
        </Card>
        <Card className="p-5">
          <p className="font-extrabold text-navy">Documentos e versões</p>
          {(docs ?? []).map((d) => (
            <div key={d.id} className="mt-2 text-sm"><b>{d.title}</b> <span className="text-muted">· {d.publisher}</span><p className="text-xs text-muted">{d.notes}</p>
              {(d.versions ?? []).map((v: { id: string; version_label: string; published_year: number | null; source_url: string | null }) => (
                <form key={v.id} action={saveCurriculumVersion} className="mt-2 grid grid-cols-3 gap-2"><input type="hidden" name="id" value={v.id} />
                  <Input name="version_label" defaultValue={v.version_label} className="col-span-3 h-9" /><Input name="published_year" defaultValue={v.published_year ?? ""} placeholder="Ano" className="h-9" /><Input name="source_url" defaultValue={v.source_url ?? ""} placeholder="URL oficial" className="h-9" /><Button size="sm" variant="secondary">Salvar</Button></form>
              ))}
            </div>
          ))}
        </Card>
      </div>
      <Card className="mt-5 p-5">
        <p className="font-extrabold text-navy">Novo objetivo de aprendizagem</p>
        <form action={saveObjective} className="mt-3 grid gap-3 sm:grid-cols-4">
          <Field label="Versão curricular"><Select name="curriculum_version_id">{versions.map((v) => <option key={v.id} value={v.id}>{v.version_label}</option>)}</Select></Field>
          <Field label="Ano"><Select name="grade_id">{(grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
          <Field label="Componente"><Select name="subject_id">{(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Código oficial" hint="Exatamente como no documento"><Input name="code" /></Field>
          <Field label="Descrição" className="sm:col-span-4"><Textarea name="description" required className="min-h-20" /></Field>
          <Field label="Objeto de conhecimento" className="sm:col-span-2"><Input name="knowledge_object" /></Field>
          <Field label="Eixo / unidade"><Input name="axis" /></Field>
          <Field label="Página/fonte"><Input name="source_page" /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="verified" />Conferido no documento oficial</label>
          <Button size="sm">Salvar objetivo</Button>
        </form>
        <ul className="mt-5 divide-y divide-line text-sm">{((objs ?? []) as unknown as { id: string; code: string | null; description: string; verified: boolean; grade: { name: string }; subject: { name: string } }[]).map((o) => <li key={o.id} className="py-2">{o.code && <b>{o.code} · </b>}{o.description} <span className="text-muted">({o.grade.name}, {o.subject.name})</span> {o.verified ? <Badge tone="green">conferido</Badge> : <Badge tone="orange">pendente</Badge>}</li>)}
          {!(objs ?? []).length && <li className="py-2 text-muted">Nenhum objetivo cadastrado ainda.</li>}</ul>
      </Card>
    </>
  );
}
