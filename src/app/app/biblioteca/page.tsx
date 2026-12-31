import { Download, FolderHeart } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/session";
import { buttonClass, Card, Disclosure, EmptyState, Input, PageHeader } from "@/components/ui";
import { ConfirmDelete, SubmitButton } from "@/components/ui/client";
import { DownloadLink } from "@/components/download-link";
import { MaterialGrid, MATERIAL_SELECT, type MaterialRow } from "@/components/material-card";
import { createCollection, deleteCollection, removeFromCollection, renameCollection } from "../actions";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata = { title: "Minha biblioteca" };

const TABS = [["favoritos", "Favoritos"], ["pastas", "Pastas"], ["historico", "Já baixei"]] as const;

const ROLE: Record<string, string> = { main: "Colorida", main_bw: "Preto e branco", coloring: "Para colorir", answer_key: "Guia do professor" };

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string; pasta?: string }> }) {
  const sp = await searchParams;
  // planejamentos e relatórios têm página própria; os endereços antigos continuam valendo
  if (sp.aba === "planejamentos") redirect("/app/planejador");
  if (sp.aba === "relatorios") redirect("/app/relatorios");
  const tab = TABS.find(([k]) => k === sp.aba)?.[0] ?? "favoritos";
  const ctx = await requireTeacher();
  const { supabase, user } = ctx;
  const q = sp.q?.trim().toLowerCase() ?? "";
  const match = (t: string) => !q || t.toLowerCase().includes(q);

  let content: React.ReactNode = null;
  if (tab === "favoritos") {
    const { data } = await supabase.from("favorites").select("material:materials(" + MATERIAL_SELECT + ")").eq("user_id", user.id).order("created_at", { ascending: false });
    // Materiais que deixaram de ser autorizados não retornam (RLS) — favoritos não contornam restrições
    const rows = ((data ?? []) as unknown as { material: MaterialRow | null }[]).map((r) => r.material).filter((m): m is MaterialRow => !!m && match(m.title));
    content = rows.length ? <MaterialGrid rows={rows} ctx={ctx} />
      : <EmptyState title={q ? "Nenhum favorito com esse nome" : "Nenhum favorito ainda"} text={q ? undefined : "Toque no coração de uma atividade para guardá-la aqui."} action={q ? undefined : <Link href="/app/atividades" className={buttonClass("primary")}>Ver atividades</Link>} />;
  } else if (tab === "pastas") {
    const { data: cols } = await supabase.from("collections").select("id,name,collection_items(material:materials(" + MATERIAL_SELECT + "))").order("name");
    const list = (cols ?? []) as unknown as { id: string; name: string; collection_items: { material: MaterialRow | null }[] }[];
    const open = list.find((c) => c.id === sp.pasta);
    content = (
      <div className="space-y-4">
        {!open && <form action={createCollection} className="flex max-w-md gap-2">
          <Input name="name" placeholder="Nova pasta. Ex.: Festa junina" maxLength={80} required aria-label="Nome da pasta" />
          <SubmitButton pendingText="Criando...">Criar</SubmitButton>
        </form>}
        {open ? (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div><Link href="/app/biblioteca?aba=pastas" className="inline-flex h-11 items-center text-sm font-semibold text-muted">← Pastas</Link><h2 className="text-xl font-extrabold text-navy">{open.name}</h2></div>
            </div>
            <Disclosure title="Renomear ou excluir a pasta" className="mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <form action={renameCollection} className="flex min-w-0 flex-1 gap-2"><input type="hidden" name="id" value={open.id} /><Input name="name" defaultValue={open.name} aria-label="Novo nome da pasta" /><SubmitButton variant="secondary">Renomear</SubmitButton></form>
                <form action={deleteCollection}><input type="hidden" name="id" value={open.id} /><ConfirmDelete label="Excluir pasta" question="Excluir a pasta? As atividades continuam no acervo." size="md" /></form>
              </div>
            </Disclosure>
            <MaterialGrid ctx={ctx} rows={open.collection_items.map((i) => i.material).filter((m): m is MaterialRow => !!m)} slot={(m) => (
              <form action={removeFromCollection}><input type="hidden" name="collection_id" value={open.id} /><input type="hidden" name="material_id" value={m.id} /><button className="h-11 w-full rounded-xl text-sm font-semibold text-muted hover:bg-canvas hover:text-red-700">Tirar da pasta</button></form>
            )} />
            {!open.collection_items.length && <EmptyState title="Pasta vazia" text="Abra uma atividade e toque em “Guardar em uma pasta”." action={<Link href="/app/atividades" className={buttonClass("secondary")}>Ver atividades</Link>} />}
          </div>
        ) : list.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {list.filter((c) => match(c.name)).map((c) => (
              <Link key={c.id} href={`/app/biblioteca?aba=pastas&pasta=${c.id}`} className="rounded-2xl border border-line bg-white p-5 hover:border-orange-100">
                <FolderHeart className="mb-2 h-6 w-6 text-orange-700" aria-hidden /><p className="break-words font-bold text-navy">{c.name}</p><p className="text-sm text-muted">{((n) => (n === 1 ? "1 material" : `${n} materiais`))(c.collection_items.filter((i) => i.material).length)}</p>
              </Link>
            ))}
          </div>
        ) : <EmptyState title="Nenhuma pasta" text="Crie pastas para organizar materiais por projeto, turma ou tema." />}
      </div>
    );
  } else {
    const { data } = await supabase.from("downloads").select("code,created_at,file_role,material:materials(id,title)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    const rows = ((data ?? []) as unknown as { code: string; created_at: string; file_role: string; material: { id: string; title: string } | null }[]).filter((r) => match(r.material?.title ?? ""));
    content = rows.length ? (
      <Card className="divide-y divide-line">
        {rows.map((r) => (
          <div key={r.code} className="flex items-center justify-between gap-3 p-3 pl-4 text-sm">
            <div className="min-w-0">{r.material ? <Link href={`/app/material/${r.material.id}`} className="flex min-h-11 items-center text-[15px] font-semibold text-navy hover:text-orange-700">{r.material.title}</Link> : <span className="text-muted">Material removido ou arquivado pela equipe</span>}
              <span className="block text-xs text-muted">{ROLE[r.file_role] ?? "PDF"} · {dateBR(r.created_at)} · código {r.code}</span></div>
            {r.material && <DownloadLink href={`/api/download/${r.material.id}${r.file_role === "main" ? "" : `?arquivo=${r.file_role}`}`} label={`Baixar de novo: ${r.material.title}`} icon={<Download className="h-5 w-5" aria-hidden />} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-soft text-navy hover:bg-orange-100" />}
          </div>
        ))}
      </Card>
    ) : <EmptyState title={q ? "Nada com esse nome" : "Você ainda não baixou nada"} text={q ? undefined : "O que você baixar fica guardado aqui para baixar de novo."} action={q ? undefined : <Link href="/app/atividades" className={buttonClass("primary")}>Ver atividades</Link>} />;
  }

  return (
    <>
      <PageHeader icon={<FolderHeart />} title="Minha biblioteca" subtitle="O que você guardou e já baixou." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 flex no-scrollbar gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
          {TABS.map(([k, l]) => <Link key={k} href={`/app/biblioteca?aba=${k}`} aria-current={tab === k ? "page" : undefined} className={cn("inline-flex h-11 shrink-0 items-center rounded-xl px-4 text-sm font-bold", tab === k ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-line")}>{l}</Link>)}
        </div>
        <form className="flex gap-2"><input type="hidden" name="aba" value={tab} /><Input name="q" defaultValue={sp.q} placeholder="Buscar na biblioteca" className="sm:w-64" aria-label="Buscar na biblioteca" /></form>
      </div>
      {content}
    </>
  );
}
