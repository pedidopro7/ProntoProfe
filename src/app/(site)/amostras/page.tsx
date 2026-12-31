import { publicClient } from "@/lib/public-data";
import { Badge, ButtonLink, EmptyState } from "@/components/ui";
import { KIND_LABEL, type MaterialKind } from "@/lib/constants";
import { FileText } from "lucide-react";

export const metadata = { title: "Amostras grátis", description: "Baixe amostras gratuitas de atividades, avaliações e jogos do ProntoProfe." };
export const revalidate = 300;

export default async function Page() {
  const { data, error } = await publicClient().from("materials").select("id,kind,title,description,page_count,subject:subjects(name,color),grade:grades(name)")
    .eq("status", "published").eq("is_free_sample", true).order("published_at", { ascending: false }).limit(30);
  if (error) throw new Error(`amostras: ${error.message}`); // na revalidação, o cache mantém a última versão boa
  const rows = (data ?? []) as unknown as { id: string; kind: MaterialKind; title: string; description: string | null; page_count: number | null; subject: { name: string; color: string }; grade: { name: string } }[];
  return (
    <section className="mx-auto max-w-6xl px-4 py-12 md:py-16">
      <h1 className="text-3xl font-black text-navy md:text-4xl">Amostras grátis</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Conheça a qualidade dos materiais. Para baixar, crie uma conta gratuita — leva menos de um minuto.</p>
      {rows.length ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((m) => (
            <div key={m.id} className="flex flex-col rounded-2xl border border-line bg-white p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl text-white" style={{ background: m.subject?.color }}><FileText className="h-5 w-5" /></span>
              <p className="mt-3 text-xs font-semibold text-muted">{m.subject?.name} · {m.grade?.name}</p>
              <h2 className="font-bold text-navy">{m.title}</h2>
              {m.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{m.description}</p>}
              <div className="mt-3 flex gap-1.5"><Badge tone="gray">{KIND_LABEL[m.kind]}</Badge>{m.page_count && <Badge tone="gray">{m.page_count} pág.</Badge>}</div>
              <ButtonLink href={`/entrar?next=/app/material/${m.id}`} variant="secondary" size="sm" className="mt-4">Baixar amostra</ButtonLink>
            </div>
          ))}
        </div>
      ) : <div className="mt-8"><EmptyState title="Amostras em preparação" text="Em breve você poderá baixar materiais gratuitos aqui." /></div>}
    </section>
  );
}
