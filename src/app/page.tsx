import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { ButtonLink } from "@/components/ui";
import { HeroIllustration } from "@/components/illustrations";
import { PaperPreview } from "@/components/paper-preview";
import { createClient } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import {
  BookOpen, CalendarDays, CheckCircle2, ClipboardList, FileText, Gamepad2, Clock, Moon, Search, Sun,
  FolderHeart, NotebookPen, ShieldCheck, Download, ChevronDown,
} from "lucide-react";

export const revalidate = 300;

const FAQ = [
  ["O ProntoProfe é da Prefeitura de São Paulo?", "Não. O ProntoProfe é uma empresa independente. Produzimos materiais tendo como referência o Currículo da Cidade de São Paulo, mas não somos uma plataforma oficial nem conveniada à Prefeitura ou à Secretaria Municipal de Educação."],
  ["Quais anos escolares são atendidos?", "Do 1º ao 5º ano do Ensino Fundamental I. Ao criar sua conta, você informa o ano em que leciona e passa a acessar todas as disciplinas desse ano."],
  ["Trabalho em duas escolas, com anos diferentes. Como fica?", "Quem tem acúmulo de cargo pode selecionar até dois anos escolares e usar uma única conta individual. Se você leciona no mesmo ano nas duas escolas, pode usar os materiais nas duas turmas."],
  ["Posso trocar o ano escolar depois?", "Sim. Mudanças legítimas acontecem — você pode solicitar a alteração pelo seu perfil. No início do ano letivo a troca é imediata; durante o ano, ela passa por uma análise rápida da nossa equipe."],
  ["Posso imprimir quantas cópias quiser?", "Sim, para os seus próprios alunos e turmas. A assinatura é individual: não é permitido repassar os arquivos a outros professores, compartilhar a conta ou publicar os materiais."],
  ["Com que frequência há materiais novos?", "O acervo é atualizado todos os meses, acompanhando o andamento do ano letivo."],
  ["Como faço para cancelar?", "Pela área “Assinatura”, a qualquer momento, sem burocracia. Você continua com acesso até o fim do período já pago."],
  ["Quais formas de pagamento são aceitas?", "Cartão de crédito (renovação automática) ou Pix (cobrança mensal no seu painel), processados pelo Mercado Pago. O ProntoProfe não armazena os dados do seu cartão."],
];

export default async function Home() {
  const supabase = await createClient();
  const { data: plans } = await supabase.from("plans").select("id,slug,name,description,price_cents,interval,max_grades,features")
    .eq("is_active", true).eq("is_public", true).order("sort_order");

  return (
    <>
      <SiteHeader />
      <main>
        {/* HERO */}
        <section className="relative overflow-hidden bg-gradient-to-b from-orange-soft/70 to-white">
          <div className="pointer-events-none absolute inset-0 opacity-[.35] [background-image:radial-gradient(#FFB980_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 md:grid-cols-[1.05fr_1fr] md:pb-24 md:pt-20">
            <div className="fade-in">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-navy shadow-sm ring-1 ring-line">
                <span className="h-2 w-2 rounded-full bg-orange" /> Ensino Fundamental I · Rede municipal de São Paulo
              </p>
              <h1 className="text-4xl font-black leading-[1.08] text-navy sm:text-5xl md:text-[56px]">
                Sua aula pronta.<br /><span className="text-orange">Seu tempo de volta.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
                Atividades, avaliações, planejamentos e ferramentas pedagógicas alinhados ao currículo da sua rede de ensino.
                Tudo em um só lugar, para você dedicar menos tempo à preparação das aulas e mais tempo à sua vida.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href="/cadastrar" size="lg">Criar minha conta</ButtonLink>
                <ButtonLink href="/amostras" size="lg" variant="secondary">Ver amostras grátis</ButtonLink>
              </div>
              <p className="mt-4 text-sm text-muted">Cancele quando quiser. Sem fidelidade.</p>
            </div>
            <ProductPreview />
          </div>
        </section>

        {/* PROBLEMA */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-black text-navy md:text-4xl">O trabalho da escola não precisa ir para casa.</h2>
            <p className="mt-4 text-lg text-muted">Quem é professor conhece bem esta rotina:</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [Moon, "22h, e ainda preparando a atividade de amanhã."],
              [CalendarDays, "O domingo vira dia de planejar a semana."],
              [Search, "Horas procurando materiais em dezenas de sites."],
              [FileText, "Relatórios que tomam noites inteiras."],
            ].map(([Icon, t], i) => {
              const I = Icon as typeof Moon;
              return (
                <div key={i} className="rounded-2xl border border-line bg-white p-6">
                  <I className="h-7 w-7 text-navy-600" aria-hidden />
                  <p className="mt-4 font-semibold leading-snug text-navy">{t as string}</p>
                </div>
              );
            })}
          </div>
        </section>

        <WeekTimeline />

        {/* ANTES E DEPOIS */}
        <section className="bg-navy py-16 text-white md:py-24">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black md:text-4xl">Mais tempo para viver. Menos tempo para planejar.</h2>
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl bg-white/5 p-7 ring-1 ring-white/10">
                <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-navy-200"><Moon className="h-4 w-4" /> Sem o ProntoProfe</p>
                <ul className="mt-5 space-y-3 text-[15px] text-white/80">
                  {["Busca materiais em vários sites, sem saber se estão alinhados ao currículo","Adapta e formata cada atividade do zero","Monta avaliações e gabaritos no fim de semana","Escreve relatórios partindo de uma página em branco","Perde datas comemorativas e oportunidades de projeto"].map((t) => (
                    <li key={t} className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-white/40" />{t}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-white p-7 text-ink">
                <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-orange-700"><Sun className="h-4 w-4" /> Com o ProntoProfe</p>
                <ul className="mt-5 space-y-3 text-[15px]">
                  {["Materiais do seu ano, organizados por disciplina e mês","PDFs prontos para imprimir, em A4","Avaliações com gabarito, prontas para aplicar","Relatórios organizados a partir das suas observações","Calendário pedagógico com sugestões de atividades"].map((t) => (
                    <li key={t} className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-orange" />{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* MATERIAIS */}
        <section id="materiais" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 md:py-24">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-black text-navy md:text-4xl">Tudo o que você precisa, em um só lugar.</h2>
            <p className="mt-4 text-lg text-muted">Materiais produzidos e revisados pela equipe pedagógica do ProntoProfe, tendo como referência o Currículo da Cidade de São Paulo.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              [BookOpen, "Atividades pedagógicas", "Organizadas por ano, disciplina, mês e conteúdo, com objetivos de aprendizagem claros. Novidades todo mês."],
              [ClipboardList, "Avaliações", "Diagnósticas, mensais, bimestrais, sondagens, revisões e recuperação — com gabarito quando aplicável."],
              [Gamepad2, "Jogos pedagógicos", "Caça-palavras, cruzadinhas, bingo matemático, jogos da memória e desafios prontos para imprimir."],
              [NotebookPen, "Planejador de aulas", "Planejamentos diários, semanais, mensais e bimestrais, com sugestões de materiais do acervo."],
              [FileText, "Relatórios pedagógicos", "Organize suas observações em pareceres e relatórios profissionais, sempre revisados por você."],
              [CalendarDays, "Calendário pedagógico", "Datas comemorativas, feriados e seus compromissos, conectados a materiais sobre cada tema."],
            ].map(([Icon, title, text]) => {
              const I = Icon as typeof BookOpen;
              return (
                <div key={title as string} className="group rounded-2xl border border-line bg-white p-6 transition hover:border-orange-100 hover:shadow-[var(--shadow-soft)]">
                  <span className="inline-grid h-11 w-11 place-items-center rounded-xl bg-orange-soft text-orange-700"><I className="h-5 w-5" /></span>
                  <h3 className="mt-4 text-lg font-extrabold text-navy">{title as string}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{text as string}</p>
                </div>
              );
            })}
          </div>
        </section>

        <Showcase />

        {/* COMO FUNCIONA */}
        <section id="como-funciona" className="scroll-mt-20 bg-orange-soft/60 py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black text-navy md:text-4xl">Simples desde o primeiro acesso.</h2>
            <ol className="mt-12 grid gap-6 md:grid-cols-4">
              {[
                ["Crie sua conta", "Em menos de um minuto, com e-mail ou Google."],
                ["Informe seu ano", "Escolha o ano em que leciona (ou dois, se tiver acúmulo de cargo)."],
                ["Escolha a disciplina", "Encontre o material do mês em poucos cliques."],
                ["Baixe e imprima", "PDF em A4, pronto para a sala de aula."],
              ].map(([t, d], i) => (
                <li key={t} className="rounded-2xl bg-white p-6 shadow-sm">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-navy font-display text-lg font-black text-white">{i + 1}</span>
                  <p className="mt-4 text-lg font-extrabold text-navy">{t}</p>
                  <p className="mt-1 text-[15px] text-muted">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* BENEFÍCIOS */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <div className="grid gap-10 md:grid-cols-2 md:items-center">
            <div>
              <h2 className="text-3xl font-black text-navy md:text-4xl">Feito para valorizar o professor.</h2>
              <p className="mt-4 text-lg text-muted">O ProntoProfe não substitui o seu conhecimento — ele cuida do trabalho repetitivo para que você possa se concentrar no que realmente importa: seus alunos, e a sua vida fora da escola.</p>
              <ButtonLink href="/cadastrar" className="mt-7">Começar agora</ButtonLink>
            </div>
            <ul className="grid gap-3">
              {[
                [Clock, "Praticidade", "Materiais prontos, organizados pelo momento do ano letivo."],
                [ShieldCheck, "Segurança pedagógica", "Conteúdos com finalidade clara e revisão antes da publicação."],
                [FolderHeart, "Organização", "Favoritos, pastas e histórico em uma biblioteca só sua."],
                [Download, "Em qualquer lugar", "Pelo celular, tablet ou computador. Instale como aplicativo, se quiser."],
              ].map(([Icon, t, d]) => {
                const I = Icon as typeof Clock;
                return (
                  <li key={t as string} className="flex gap-4 rounded-2xl border border-line bg-white p-5">
                    <I className="h-6 w-6 shrink-0 text-orange" />
                    <div><p className="font-extrabold text-navy">{t as string}</p><p className="text-[15px] text-muted">{d as string}</p></div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* AMOSTRAS */}
        <section className="mx-auto max-w-6xl px-4">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-navy p-8 text-white md:flex-row md:items-center md:p-12">
            <div>
              <h2 className="text-2xl font-black md:text-3xl">Veja a qualidade antes de assinar.</h2>
              <p className="mt-2 max-w-xl text-white/75">Baixe amostras gratuitas de atividades, avaliações e jogos. Basta criar uma conta gratuita.</p>
            </div>
            <ButtonLink href="/amostras" size="lg">Ver amostras grátis</ButtonLink>
          </div>
        </section>

        {/* PLANOS */}
        <section id="planos" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-black text-navy md:text-4xl">Planos simples, sem surpresas.</h2>
            <p className="mt-4 text-lg text-muted">Assinatura individual. Cancele quando quiser.</p>
          </div>
          <div className="mx-auto mt-10 grid max-w-3xl gap-5 md:grid-cols-2">
            {(plans ?? []).map((p, i) => (
              <div key={p.id} className={`relative flex flex-col rounded-3xl border bg-white p-7 ${i === 0 ? "border-orange shadow-[var(--shadow-soft)]" : "border-line"}`}>
                <p className="text-lg font-extrabold text-navy">{p.name}</p>
                <p className="mt-1 text-sm text-muted">{p.description}</p>
                <p className="mt-6"><span className="font-display text-4xl font-black text-navy">{brl(p.price_cents)}</span><span className="text-muted">/{p.interval === "yearly" ? "ano" : "mês"}</span></p>
                <ul className="mt-6 flex-1 space-y-2.5 text-[15px]">
                  {(p.features as string[]).map((f) => <li key={f} className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-orange" />{f}</li>)}
                </ul>
                <ButtonLink href="/cadastrar" className="mt-7" variant={i === 0 ? "primary" : "navy"}>Assinar</ButtonLink>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-muted">Valores e condições podem ser atualizados; o preço vigente é sempre exibido antes da confirmação do pagamento.</p>
        </section>

        {/* FAQ */}
        <section id="duvidas" className="scroll-mt-20 bg-white py-16 md:py-24">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className="text-center text-3xl font-black text-navy md:text-4xl">Perguntas frequentes</h2>
            <div className="mt-10 divide-y divide-line rounded-2xl border border-line">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-navy">
                    {q}<ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
            <p className="mt-8 text-center text-muted">Ainda com dúvidas? <Link href="/contato" className="font-semibold text-navy underline underline-offset-4">Fale com a gente</Link>.</p>
          </div>
        </section>

        {/* CTA FINAL */}
        <section className="bg-gradient-to-b from-white to-orange-soft py-20 text-center">
          <div className="mx-auto max-w-2xl px-4">
            <h2 className="text-3xl font-black text-navy md:text-4xl">Porque sua vida não termina na sala de aula.</h2>
            <ButtonLink href="/cadastrar" size="lg" className="mt-8">Criar minha conta</ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/** Composição do hero: ilustração da marca + folhas reais do acervo demonstrativo. */
function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-lg" aria-hidden>
      <HeroIllustration className="w-full drop-shadow-sm" />
      <div className="absolute -left-2 bottom-4 w-28 -rotate-6 rounded-xl bg-white p-1.5 shadow-[0_20px_40px_-16px_rgb(11_45_91/.45)] transition hover:rotate-0 sm:w-32">
        <PaperPreview cover="/previews/demo-dezenas-e-unidades.webp" title="Dezenas e unidades" priority />
      </div>
      <div className="absolute -right-1 top-6 w-24 rotate-6 rounded-xl bg-white p-1.5 shadow-[0_20px_40px_-16px_rgb(11_45_91/.45)] sm:w-28">
        <PaperPreview cover="/previews/demo-caca-palavras-animais.webp" title="Caça-palavras" />
      </div>
      <div className="absolute bottom-0 right-6 flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-bold text-navy shadow-[0_12px_30px_-12px_rgb(11_45_91/.4)]">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-orange text-white"><Download className="h-4 w-4" /></span>PDF pronto para imprimir
      </div>
    </div>
  );
}

const SHOWCASE = [
  ["demo-fabula-formiga-vento", "Leitura: A formiga e o vento", "Língua Portuguesa · 2º ano", "#0B2D5B"],
  ["demo-dezenas-e-unidades", "Dezenas e unidades", "Matemática · 2º ano", "#FF7A00"],
  ["demo-caca-palavras-animais", "Caça-palavras: animais", "Jogo · 1º ano", "#B23A6F"],
  ["demo-diagnostica-matematica-3", "Avaliação diagnóstica", "Matemática · 3º ano · com gabarito", "#FF7A00"],
  ["demo-meio-ambiente-4", "Cuidando do meio ambiente", "Ciências · 4º ano", "#2E7D5B"],
] as const;

function Showcase() {
  return (
    <section className="overflow-hidden bg-gradient-to-b from-white to-canvas py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-sm font-bold uppercase tracking-wider text-orange-700">Veja por dentro</p>
            <h2 className="mt-2 text-3xl font-black text-navy md:text-4xl">Materiais bonitos, claros e prontos para a sala.</h2>
            <p className="mt-3 text-lg text-muted">A4, com versão econômica em preto e branco quando faz sentido, gabarito nas avaliações e objetivo pedagógico claro.</p>
          </div>
          <ButtonLink href="/amostras" variant="secondary">Baixar amostras grátis</ButtonLink>
        </div>
        <div className="-mx-4 mt-10 flex snap-x gap-5 overflow-x-auto px-4 pb-6 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
          {SHOWCASE.map(([slug, title, meta, color], i) => (
            <figure key={slug} className={`w-44 shrink-0 snap-start md:w-auto ${i % 2 ? "md:translate-y-6" : ""}`}>
              <div className="rounded-2xl p-3" style={{ background: `${color}14` }}>
                <PaperPreview cover={`/previews/${slug}.webp`} title={title} className="transition duration-300 hover:-translate-y-1 hover:rotate-1" />
              </div>
              <figcaption className="mt-3 px-1"><p className="font-bold leading-snug text-navy">{title}</p><p className="text-xs text-muted">{meta}</p></figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-muted">Exemplos demonstrativos produzidos para apresentar a plataforma.</p>
      </div>
    </section>
  );
}

function WeekTimeline() {
  const steps = [
    ["Domingo", "Antes", "Tarde inteira procurando atividades e montando a semana.", false],
    ["Domingo", "Com o ProntoProfe", "Planejamento semanal montado em minutos, com materiais sugeridos do acervo.", true],
    ["Terça, 22h", "Antes", "Formatando a avaliação e o gabarito para o dia seguinte.", false],
    ["Terça, 22h", "Com o ProntoProfe", "Avaliação pronta, baixada e impressa. Noite livre.", true],
  ] as const;
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <h2 className="text-center text-3xl font-black text-navy md:text-4xl">Seu tempo também importa.</h2>
      <p className="mx-auto mt-3 max-w-xl text-center text-lg text-muted">O que muda na prática, na rotina de quem dá aula.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {[0, 2].map((i) => (
          <div key={i} className="overflow-hidden rounded-3xl border border-line bg-white">
            <p className="bg-canvas px-6 py-3 text-sm font-black uppercase tracking-wider text-navy">{steps[i][0]}</p>
            {[steps[i], steps[i + 1]].map(([, label, text, good]) => (
              <div key={label} className={`flex gap-4 px-6 py-5 ${good ? "bg-orange-soft/60" : ""}`}>
                {good ? <Sun className="mt-0.5 h-5 w-5 shrink-0 text-orange" /> : <Moon className="mt-0.5 h-5 w-5 shrink-0 text-navy-200" />}
                <div><p className={`text-xs font-bold uppercase tracking-wider ${good ? "text-orange-700" : "text-muted"}`}>{label}</p><p className={`mt-1 ${good ? "font-semibold text-navy" : "text-muted"}`}>{text}</p></div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
