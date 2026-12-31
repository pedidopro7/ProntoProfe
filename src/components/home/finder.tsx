"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Download, Pencil, SquareStack } from "lucide-react";
import { DownloadLink } from "@/components/download-link";
import { PaperPreview } from "@/components/paper-preview";
import { SubjectIcon } from "@/components/subject-icon";
import { DayTile } from "@/components/home/day-tile";
import { Pen } from "@/components/home/pen";
import { TypeIcon } from "@/components/home/type-icon";
import { cn } from "@/lib/cn";

export type Sheet = {
  id: string; title: string; theme: string | null; type: string | null; holiday: string | null; cover: string | null;
  subject: string; pages: number | null; free: boolean; owned: boolean;
};
export type Option = { slug: string; name: string };
export type SubjectOption = Option & { color: string; icon: string };
export type HolidayOption = Option & { date: string; days: number };

type By = "materia" | "tipo" | "data";
const FIRST = 12;
const plural = (n: number) => `${n} ${n === 1 ? "atividade" : "atividades"}`;
const until = (d: number) => (d === 0 ? "É hoje" : d === 1 ? "É amanhã" : `Faltam ${d} dias`);

/** "Qual atividade você precisa hoje?": tudo do ano já está na tela, então cada escolha responde na hora. */
export function Finder({ sheets, subjects, types, holidays, canDownload, limitReached, header, footer, search }: {
  sheets: Sheet[]; subjects: SubjectOption[]; types: Option[]; holidays: HolidayOption[]; canDownload: boolean; limitReached: boolean;
  header: React.ReactNode; footer?: React.ReactNode; search: React.ReactNode;
}) {
  const params = useSearchParams();
  const answer = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string>(); // circulado, antes de virar a página
  const [peek, setPeek] = useState<string>();
  const [all, setAll] = useState(false);

  const by = (["materia", "tipo", "data"] as By[]).find((k) => params.get(k));
  const value = by ? params.get(by)! : "";
  const subjectOf = useMemo(() => new Map(subjects.map((s) => [s.slug, s])), [subjects]);
  const match = (k: By, v: string) => (m: Sheet) => (k === "materia" ? m.subject === v : k === "tipo" ? m.type === v : m.holiday === v);
  const list: Option[] = by === "materia" ? subjects : by === "tipo" ? types : holidays;
  const chosen = by && list.find((o) => o.slug === value);

  const inChoice = chosen ? sheets.filter(match(by, value)) : [];
  // disciplina → temas; tipo → disciplinas; data comemorativa já é o tema
  const facet = (m: Sheet) => (by === "materia" ? m.theme : by === "tipo" ? m.subject : null);
  const tally = new Map<string, number>();
  inChoice.forEach((m) => { const f = facet(m); if (f) tally.set(f, (tally.get(f) ?? 0) + 1); });
  const facets = [...tally].sort((a, b) => b[1] - a[1]);
  const sub = params.get("tema") ?? "";
  const active = tally.has(sub) ? sub : "";
  const rows = active ? inChoice.filter((m) => facet(m) === active) : inChoice;
  const shown = all ? rows : rows.slice(0, FIRST);
  const label = (f: string) => (by === "tipo" ? subjectOf.get(f)?.name ?? f : f);

  /** O endereço guarda a escolha: o "voltar" do celular desfaz um passo e a volta da folha mantém a lista. */
  const go = (patch: Record<string, string | undefined>, step: boolean) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k);
    window.history[step ? "pushState" : "replaceState"](null, "", p.size ? `?${p}` : window.location.pathname);
    setAll(false);
  };
  const choose = (k: By, v: string) => {
    setPicked(`${k}:${v}`);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => {
      setPicked(undefined); setPeek(undefined);
      go({ materia: undefined, tipo: undefined, data: undefined, tema: undefined, bemvindo: undefined, [k]: v }, true);
      requestAnimationFrame(() => { answer.current?.focus({ preventScroll: true }); answer.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" }); });
    }, calm ? 0 : 280);
  };
  const is = (k: By, v: string) => picked === `${k}:${v}`;

  // mostruário do computador: três folhas de verdade do que está sob o mouse
  const fan = useMemo(() => {
    const [k, v] = (peek ?? ":").split(":") as [By, string];
    const pool = v ? sheets.filter((m) => m.cover && (k === "materia" ? m.subject === v : k === "tipo" ? m.type === v : m.holiday === v)) : [];
    if (pool.length) return pool.slice(0, 3);
    return subjects.slice(0, 3).flatMap((s) => sheets.find((m) => m.subject === s.slug && m.cover) ?? []);
  }, [peek, sheets, subjects]);
  const five = (subjects.length + 1) % 5 === 0; // 9 disciplinas + "Ver tudo" fecham duas fileiras de cinco
  const peekOn = (k: By, v: string) => ({ onMouseEnter: () => setPeek(`${k}:${v}`), onFocus: () => setPeek(`${k}:${v}`) });

  return (
    <>
      <section className="rounded-[6px] bg-white px-4 pb-5 pt-4 shadow-[0_1px_2px_rgb(11_45_91/.08),0_14px_34px_-18px_rgb(11_45_91/.35)] ring-1 ring-black/5 sm:px-8 sm:pb-7 sm:pt-6">
        {header}

        {!chosen ? (
          <div className="mt-5 grid gap-x-10 sm:mt-7 xl:grid-cols-[1fr_290px]">
            <div className="min-w-0">
              <h1 className="text-[1.7rem] font-black leading-[1.15] text-navy sm:text-4xl">Qual atividade você precisa hoje?</h1>

              {holidays.map((h) => (
                <button key={h.slug} type="button" onClick={() => choose("data", h.slug)} {...peekOn("data", h.slug)}
                  className="relative mt-5 flex w-full items-center gap-3.5 rounded-2xl bg-orange-soft p-3 text-left transition hover:bg-orange-100">
                  <DayTile date={h.date} />
                  <span className="min-w-0"><span className="block font-display text-lg font-extrabold leading-tight text-navy">{h.name}</span><span className="text-sm text-ink">{until(h.days)}. {plural(sheets.filter(match("data", h.slug)).length)} para a data.</span></span>
                  {is("data", h.slug) && <Pen />}
                </button>
              ))}

              <ul className={cn("mt-6 grid grid-cols-3 gap-x-2.5 gap-y-4 sm:gap-x-4", five ? "md:grid-cols-5" : "md:grid-cols-4")} aria-label="Disciplinas">
                {subjects.map((s) => (
                  <li key={s.slug}>
                    <Folder s={s} cover={sheets.find((m) => m.subject === s.slug && m.cover)?.cover ?? null} picked={is("materia", s.slug)} onClick={() => choose("materia", s.slug)} {...peekOn("materia", s.slug)} />
                  </li>
                ))}
                <li className={cn("flex items-end", ["max-md:col-span-3", "max-md:col-span-2", ""][subjects.length % 3], !five && ["md:col-span-4", "md:col-span-3", "md:col-span-2", ""][subjects.length % 4])}>
                  <Link href="/app/atividades" className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-[1.5px] md:h-[62%] border-navy-200 px-2 py-3 text-center text-sm font-bold leading-tight text-navy transition hover:bg-navy-50"><SquareStack className="h-5 w-5 shrink-0" aria-hidden />Ver tudo</Link>
                </li>
              </ul>

              {types.length > 0 && (
                <>
                  <h2 className="mt-6 text-base font-extrabold text-navy">Ou escolha pelo tipo</h2>
                  <ul className="mt-2.5 flex flex-wrap gap-2">
                    {types.map((t) => (
                      <li key={t.slug}>
                        <button type="button" onClick={() => choose("tipo", t.slug)} {...peekOn("tipo", t.slug)}
                          className="relative inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-navy-200 bg-white px-4 text-[15px] font-semibold text-navy transition hover:border-navy hover:bg-navy-50">
                          <TypeIcon name={t.slug} className="h-4.5 w-4.5 text-navy-600" />{t.name}
                          {is("tipo", t.slug) && <Pen />}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <h2 className="mt-6 text-base font-extrabold text-navy">Ou escreva o que procura</h2>
              {search}
            </div>

            <div className="relative hidden min-h-96 xl:block" aria-hidden>
              {fan.map((m, i) => (
                <div key={m.id} className="absolute left-1/2 top-10 w-56 origin-bottom transition-transform duration-300" style={{ transform: `translateX(-50%) translate(${(i - 1) * 24}px, ${i * 56}px) rotate(${(i - 1) * 5}deg)`, zIndex: i }}>
                  <PaperPreview cover={m.cover} title="" color={subjectOf.get(m.subject)?.color} sizes="208px" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div ref={answer} tabIndex={-1} className="mt-5 scroll-mt-20 outline-none sm:mt-7 lg:scroll-mt-8">
            <h1 className="text-[1.7rem] font-black leading-[1.35] text-navy sm:text-4xl sm:leading-[1.35]">
              {by === "data" ? "Hoje o assunto é" : "Hoje preciso de"}{" "}
              <span className="relative mx-2 inline-block whitespace-nowrap leading-[1.15]">{chosen.name}<Pen /></span>
            </h1>
            <button type="button" onClick={() => go({ materia: undefined, tipo: undefined, data: undefined, tema: undefined }, true)} className="mt-2 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-navy underline underline-offset-4"><Pencil className="h-4 w-4" aria-hidden />Trocar</button>

            {facets.length > 1 && (
              <>
                <h2 className="mt-2 text-lg font-extrabold text-navy">{by === "tipo" ? "De qual disciplina?" : "Sobre o quê?"}</h2>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {[["", inChoice.length] as [string, number], ...facets].map(([f, n]) => {
                    const on = f === active;
                    return (
                      <li key={f}>
                        <button type="button" aria-pressed={on} onClick={() => go({ tema: f || undefined }, false)}
                          className={cn("inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] px-4 py-1.5 text-left text-[15px] font-semibold leading-tight transition", on ? "border-navy bg-navy text-white" : "border-navy-200 bg-white text-navy hover:border-navy hover:bg-navy-50")}>
                          {f ? label(f) : "Ver todas"}<span className={cn("tabular-nums", on ? "text-white/80" : "text-muted")}>{n}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        )}
        {footer}
      </section>

      {chosen && (
        <section className="mt-6" aria-label="Atividades encontradas">
          <p role="status" className="mb-3 text-[15px] text-muted"><b className="text-navy">{plural(rows.length)}</b>{active && ` de ${label(active)}`}, {rows.length === 1 ? "pronta" : "prontas"} para imprimir</p>
          <ul key={`${value}-${active}`} className="deal grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {shown.map((m, i) => <li key={m.id} className="min-w-0" style={{ "--i": i } as React.CSSProperties}><SheetCard m={m} subject={by === "materia" ? undefined : subjectOf.get(m.subject)} color={subjectOf.get(m.subject)?.color} download={m.free || canDownload} blocked={limitReached && !m.owned} /></li>)}
          </ul>
          {rows.length > shown.length && <button type="button" onClick={() => setAll(true)} className="mx-auto mt-5 flex h-12 items-center rounded-xl border border-navy-200 bg-white px-6 font-bold text-navy hover:bg-navy-50">Mostrar as {rows.length}</button>}
        </section>
      )}
    </>
  );
}

/** Pasta da disciplina com uma folha de verdade aparecendo: a folha sobe quando a professora aponta ou toca. */
function Folder({ s, cover, picked, ...button }: { s: SubjectOption; cover: string | null; picked: boolean } & React.ComponentProps<"button">) {
  const tint = (n: number) => `color-mix(in srgb, ${s.color} ${n}%, white)`;
  return (
    <button type="button" {...button} className="group relative block h-34 w-full text-center active:scale-[.98] sm:h-36">
      <span className="absolute inset-x-0 bottom-0 top-5 rounded-xl" style={{ background: tint(34) }} aria-hidden />
      <span className="absolute left-0 top-2.5 h-6 w-[44%] rounded-t-lg" style={{ background: tint(34) }} aria-hidden />
      <span className={cn("absolute inset-x-[15%] bottom-3 top-0 overflow-hidden transition-transform duration-200 sm:inset-x-[20%]", picked ? "-translate-y-2.5" : "group-hover:-translate-y-2.5")} aria-hidden>
        <PaperPreview cover={cover} title="" color={s.color} sizes="110px" className="rounded-[4px]" />
      </span>
      <span className="absolute inset-x-0 bottom-0 flex h-[64%] flex-col items-center justify-center gap-1 rounded-xl px-1 sm:h-[62%] sm:gap-1.5 shadow-[0_-3px_8px_-3px_rgb(11_45_91/.22)]" style={{ background: tint(15) }}>
        <span style={{ color: s.color }}><SubjectIcon name={s.icon} className="h-6 w-6" /></span>
        <span className={cn("font-bold leading-tight text-navy sm:text-sm", s.name.length > 20 ? "text-xs" : "text-[13px]")}>{s.name}</span>
      </span>
      {picked && <Pen />}
    </button>
  );
}

/** A folha é o cartão: imagem grande, título e baixar. */
function SheetCard({ m, subject, color, download, blocked }: { m: Sheet; subject?: SubjectOption; color?: string; download: boolean; blocked: boolean }) {
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative transition-transform duration-200 group-hover:-translate-y-1">
        <PaperPreview cover={m.cover} title="" color={color} sizes="(max-width: 768px) 45vw, 260px" />
        {(m.owned || m.free) && <span className={cn("absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm", m.owned ? "bg-emerald-700 text-white" : "bg-white text-emerald-800")}>{m.owned ? <><Check className="h-3.5 w-3.5" aria-hidden />Já baixada</> : "Grátis"}</span>}
      </div>
      <h3 className="mt-2.5 font-display text-base font-extrabold leading-snug text-navy sm:text-[17px]">
        <Link href={`/app/material/${m.id}`} className="after:absolute after:inset-0 after:content-[''] group-hover:text-orange-700">{m.title}</Link>
      </h3>
      <p className="mb-2.5 mt-0.5 text-sm leading-snug text-muted">{subject ? subject.name : m.theme}</p>
      {download && !blocked
        ? <DownloadLink href={`/api/download/${m.id}`} label={`Baixar: ${m.title}`} icon={<Download className="h-4 w-4 shrink-0" aria-hidden />} busyText="Aguarde…" className="relative z-10 mt-auto flex h-11 items-center justify-center gap-2 rounded-xl bg-orange text-sm font-bold text-navy-950 hover:bg-orange-600">{m.owned ? "Baixar de novo" : "Baixar"}</DownloadLink>
        : <span className="mt-auto flex h-11 items-center justify-center rounded-xl border border-navy-200 bg-white text-sm font-bold text-navy">Ver a folha</span>}
    </article>
  );
}
