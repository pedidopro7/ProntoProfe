import { FolderHeart as FolderHeart } from "lucide-react";
import Link from "next/link";
import { requireTeacher } from "@/lib/session";
import { Button, Card, EmptyState, Input, PageHeader } from "@/components/ui";
import { MaterialCard, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { createCollection, deleteCollection, removeFromCollection, renameCollection } from "../actions";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { PLAN_TYPES } from "@/lib/constants";

export const metadata = { title: "Minha biblioteca" };

const TABS = [["favoritos", "Favoritos"], ["pastas", "Pastas"], ["historico", "Downloads"], ["planejamentos", "Planejamentos"], ["relatorios", "Relatórios"]] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string; pasta?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.find(([k]) => k === sp.aba)?.[0] ?? "favoritos";
  const { supabase, user } = await requireTeacher();
  const q = sp.q?.trim().toLowerCase() ?? "";
  const match = (t: string) => !q || t.toLowerCase().includes(q);

  let content: React.ReactNode = null;
  if (tab === "favoritos") {
    const { data } = await supabase.from("favorites").select("material:materials(" + MATERIAL_SELECT + ")").eq("user_id", user.id).order("created_at", { ascending: false });
    // Materiais que deixaram de ser autorizados não retornam (RLS) — favoritos não contornam restrições
    const rows = ((data ?? []) as unknown as { material: MaterialRow | null }[]).map((r) => r.material).filter((m): m is MaterialRow => !!m && match(m.title));
    content = rows.length ? <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{rows.map((m) => <MaterialCard key={m.id} m={m} />)}</div>
      : <EmptyState title="Nenhum favorito" text="Favorite materiais para encontrá-los aqui." />;
  } else if (tab === "pastas") {
    const { data: cols } = await supabase.from("collections").select("id,name,collection_items(material:materials(" + MATERIAL_SELECT + "))").order("name");
    const list = (cols ?? []) as unknown as { id: string; name: string; collection_items: { material: MaterialRow | null }[] }[];
    const open = list.find((c) => c.id === sp.pasta);
    content = (
      <div className="space-y-4">
        <form action={createCollection} className="flex max-w-md gap-2">
          <Input name="name" placeholder="Nome da nova pasta (ex.: Projeto Meio Ambiente)" maxLength={80} required aria-label="Nome da pasta" />
          <Button>Criar</Button>
        </form>
        {open ? (
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Link href="/app/biblioteca?aba=pastas" className="text-sm font-semibold text-muted">← Pastas</Link>
              <form action={renameCollection} className="flex gap-2"><input type="hidden" name="id" value={open.id} /><Input name="name" defaultValue={open.name} className="h-9" aria-label="Renomear" /><Button size="sm" variant="secondary">Renomear</Button></form>
              <form action={deleteCollection}><input type="hidden" name="id" value={open.id} /><Button size="sm" variant="danger">Excluir pasta</Button></form>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {open.collection_items.map((i) => i.material).filter((m): m is MaterialRow => !!m).map((m) => (
                <div key={m.id} className="relative">
                  <MaterialCard m={m} />
                  <form action={removeFromCollection} className="absolute right-3 top-3"><input type="hidden" name="collection_id" value={open.id} /><input type="hidden" name="material_id" value={m.id} /><button className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-muted ring-1 ring-line hover:text-red-700">Remover</button></form>
                </div>
              ))}
            </div>
            {!open.collection_items.length && <EmptyState title="Pasta vazia" text="Abra um material e use “Salvar” para adicioná-lo aqui." />}
          </div>
        ) : list.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {list.filter((c) => match(c.name)).map((c) => (
              <Link key={c.id} href={`/app/biblioteca?aba=pastas&pasta=${c.id}`} className="rounded-2xl border border-line bg-white p-5 hover:border-orange-100">
                <p className="font-bold text-navy">{c.name}</p><p className="text-sm text-muted">{c.collection_items.filter((i) => i.material).length} materiais</p>
              </Link>
            ))}
          </div>
        ) : <EmptyState title="Nenhuma pasta" text="Crie pastas para organizar materiais por projeto, turma ou tema." />}
      </div>
    );
  } else if (tab === "historico") {
    const { data } = await supabase.from("downloads").select("code,created_at,file_role,material:materials(id,title)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    const rows = ((data ?? []) as unknown as { code: string; created_at: string; file_role: string; material: { id: string; title: string } | null }[]).filter((r) => match(r.material?.title ?? ""));
    content = rows.length ? (
      <Card className="divide-y divide-line">
        {rows.map((r) => (
          <div key={r.code} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
            <div>{r.material ? <Link href={`/app/material/${r.material.id}`} className="font-semibold text-navy hover:text-orange">{r.material.title}</Link> : <span className="text-muted">Material removido ou arquivado pela equipe</span>}
              <span className="block text-xs text-muted">{r.file_role === "answer_key" ? "Gabarito" : r.file_role === "main_bw" ? "Versão P&B" : "PDF"} · código {r.code}</span></div>
            <span className="text-muted">{dateBR(r.created_at, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
          </div>
        ))}
      </Card>
    ) : <EmptyState title="Nenhum download ainda" />;
  } else if (tab === "planejamentos") {
    const { data } = await supabase.from("lesson_plans").select("id,title,plan_type,start_date").eq("user_id", user.id).order("updated_at", { ascending: false });
    const rows = (data ?? []).filter((r) => match(r.title));
    content = rows.length ? <Card className="divide-y divide-line">{rows.map((p) => <Link key={p.id} href={`/app/planejador/${p.id}`} className="flex justify-between p-4 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{p.title}</span><span className="text-muted">{PLAN_TYPES[p.plan_type as keyof typeof PLAN_TYPES]} · {dateBR(p.start_date)}</span></Link>)}</Card>
      : <EmptyState title="Nenhum planejamento" action={<Link href="/app/planejador/novo" className="font-semibold text-navy underline">Criar planejamento</Link>} />;
  } else {
    const { data } = await supabase.from("reports").select("id,title,updated_at,reviewed_at").eq("user_id", user.id).order("updated_at", { ascending: false });
    const rows = (data ?? []).filter((r) => match(r.title));
    content = rows.length ? <Card className="divide-y divide-line">{rows.map((r) => <Link key={r.id} href={`/app/relatorios/${r.id}`} className="flex justify-between p-4 text-sm hover:bg-canvas"><span className="font-semibold text-navy">{r.title}</span><span className="text-muted">{r.reviewed_at ? "Revisado" : "Rascunho"} · {dateBR(r.updated_at)}</span></Link>)}</Card>
      : <EmptyState title="Nenhum relatório" action={<Link href="/app/relatorios/novo" className="font-semibold text-navy underline">Criar relatório</Link>} />;
  }

  return (
    <>
      <PageHeader icon={<FolderHeart />} title="Minha biblioteca" subtitle="Tudo o que é seu, organizado em um só lugar." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {TABS.map(([k, l]) => <Link key={k} href={`/app/biblioteca?aba=${k}`} className={cn("shrink-0 rounded-lg px-3.5 py-2 text-sm font-bold", tab === k ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-line")}>{l}</Link>)}
        </div>
        <form className="flex gap-2"><input type="hidden" name="aba" value={tab} /><Input name="q" defaultValue={sp.q} placeholder="Buscar na biblioteca" className="h-10 sm:w-64" aria-label="Buscar na biblioteca" /></form>
      </div>
      {content}
    </>
  );
}
