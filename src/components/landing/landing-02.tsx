import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { ButtonLink } from "@/components/ui";
import { PaperPreview } from "@/components/paper-preview";
import { brl } from "@/lib/format";
import type { PublicPlan } from "@/lib/public-plans";
import { FAQ } from "@/lib/faq";
import { ProductPreview, SHOWCASE } from "./landing-01";
import { BookOpen, CalendarDays, CheckCircle2, ChevronDown, ClipboardList, Palette, NotebookPen } from "lucide-react";

const FEATURES = [
  [BookOpen, "Atividades", "Do seu ano, por disciplina e tema."],
  [ClipboardList, "Guia do professor", "Como aplicar e as respostas."],
  [Palette, "Versões da folha", "Colorida, preto e branco ou para colorir."],
  [NotebookPen, "Planejador e relatórios", "Organize aulas e pareceres."],
  [CalendarDays, "Calendário", "Datas do ano com materiais do tema."],
] as const;

const STEPS = ["Crie sua conta", "Escolha seu ano", "Baixe e imprima"];

// Só as dúvidas que mais aparecem; o restante fica no atendimento.
const SHORT_FAQ = [0, 2, 4, 6].map((i) => FAQ[i]);

/** Landing page 02 — versão compacta (atual). */
export function Landing02({ plans }: { plans: PublicPlan[] }) {
  return (
    <>
      <SiteHeader />
      <main>
        {/* HERO */}
        <section className="relative overflow-hidden bg-gradient-to-b from-orange-soft/70 to-white">
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 md:grid-cols-[1.05fr_1fr] md:pb-20 md:pt-16">
            <div className="fade-in">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-navy shadow-sm ring-1 ring-line">
                <span className="h-2 w-2 rounded-full bg-orange" /> 1º ao 5º ano · Rede municipal de São Paulo
              </p>
              <h1 className="text-4xl font-black leading-[1.08] text-navy sm:text-5xl md:text-[56px]">
                Sua aula pronta.<br /><span className="text-orange">Seu tempo de volta.</span>
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
                Atividades de todas as disciplinas do seu ano, prontas para imprimir. Novidades todo mês.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <ButtonLink href="/cadastrar" size="lg" className="whitespace-nowrap">Criar minha conta</ButtonLink>
                <ButtonLink href="/amostras" size="lg" variant="secondary">Ver amostras grátis</ButtonLink>
              </div>
              <p className="mt-4 text-sm text-muted">Cancele quando quiser. Sem fidelidade.</p>
            </div>
            <ProductPreview />
          </div>
        </section>

        {/* O QUE TEM */}
        <section id="materiais" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 md:py-20">
          <h2 className="text-center text-3xl font-black text-navy md:text-4xl">Tudo em um só lugar.</h2>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {FEATURES.map(([I, t, d]) => (
              <li key={t} className="rounded-2xl border border-line bg-white p-5">
                <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-orange-soft text-orange-700"><I className="h-5 w-5" /></span>
                <p className="mt-3 font-extrabold text-navy">{t}</p>
                <p className="mt-1 text-sm text-muted">{d}</p>
              </li>
            ))}
          </ul>
          <div className="-mx-4 mt-10 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
            {SHOWCASE.map(([slug, title, meta]) => (
              <figure key={slug} className="w-36 shrink-0 snap-start md:w-auto">
                <PaperPreview cover={`/previews/${slug}.webp`} title={title} />
                <figcaption className="mt-2 text-xs text-muted"><b className="text-navy">{title}</b><br />{meta}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* COMO FUNCIONA */}
        <section id="como-funciona" className="scroll-mt-20 bg-orange-soft/60 py-12">
          <ol className="mx-auto grid max-w-4xl gap-4 px-4 sm:grid-cols-3">
            {STEPS.map((t, i) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy font-display font-black text-white">{i + 1}</span>
                <p className="font-extrabold text-navy">{t}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* PLANOS */}
        <section id="planos" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 md:py-20">
          <div className="text-center">
            <h2 className="text-3xl font-black text-navy md:text-4xl">Planos</h2>
            <p className="mt-2 text-muted">Assinatura individual. Pix ou cartão. Cancele quando quiser.</p>
          </div>
          <div className="mx-auto mt-10 grid max-w-3xl gap-5 md:grid-cols-2">
            {plans.map((p, i) => (
              <div key={p.id} className={`flex flex-col rounded-3xl border bg-white p-7 ${i === 0 ? "border-orange shadow-[var(--shadow-soft)]" : "border-line"}`}>
                <p className="text-lg font-extrabold text-navy">{p.name}</p>
                <p className="mt-1 text-sm text-muted">{p.description}</p>
                <p className="mt-5"><span className="font-display text-4xl font-black text-navy">{brl(p.price_cents)}</span><span className="text-muted">/{p.interval === "yearly" ? "ano" : "mês"}</span></p>
                <ul className="mt-5 flex-1 space-y-2 text-[15px]">
                  {p.features.map((f) => <li key={f} className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-orange" />{f}</li>)}
                </ul>
                <ButtonLink href="/cadastrar" className="mt-6" variant={i === 0 ? "primary" : "navy"}>Assinar</ButtonLink>
              </div>
            ))}
          </div>
        </section>

        {/* DÚVIDAS */}
        <section id="duvidas" className="scroll-mt-20 pb-16 md:pb-24">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className="text-center text-2xl font-black text-navy md:text-3xl">Dúvidas</h2>
            <div className="mt-8 divide-y divide-line rounded-2xl border border-line">
              {SHORT_FAQ.map(([q, a]) => (
                <details key={q} className="group px-5 py-3 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-bold text-navy">
                    {q}<ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
            <p className="mt-6 text-center text-muted">Outra dúvida? <Link href="/contato" className="font-semibold text-navy underline underline-offset-4">Fale com a gente</Link>.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
