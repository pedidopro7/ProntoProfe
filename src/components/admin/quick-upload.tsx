"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { createQuickMaterials, publishNow, registerFile } from "@/app/admin/materiais/actions";
import { autoCover } from "@/components/admin/auto-cover";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { KIND_LABEL, MONTHS, ACTIVITY_TYPES, ASSESSMENT_CATEGORIES, GAME_CATEGORIES, REVIEW_CRITERIA, ACTIVITY_FORMATS } from "@/lib/constants";
import { cn } from "@/lib/cn";
import { CheckCircle2, FileUp, Loader2, XCircle } from "lucide-react";

type O = { id: string; name: string };
type Grade = O & { network_id: string };
type Step = { label: string; state: "run" | "ok" | "err"; href?: string };

const titleFromFile = (f: File) => f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

export function QuickUpload({ networks, grades, subjects, gradeSubjects, holidays, themes, canPublish }: {
  networks: O[]; grades: Grade[]; subjects: O[]; gradeSubjects: { grade_id: string; subject_id: string }[]; holidays: { slug: string; name: string }[]; themes: string[]; canPublish: boolean;
}) {
  const network = networks[0]?.id ?? "";
  const [kind, setKind] = useState<keyof typeof KIND_LABEL>("activity");
  const [main, setMain] = useState<File>();
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [when, setWhen] = useState<"now" | "schedule" | "draft">(canPublish ? "now" : "draft");
  const [steps, setSteps] = useState<Step[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const gradeList = grades.filter((g) => g.network_id === network);
  const subjectList = useMemo(() => {
    if (!picked.length) return subjects;
    // só disciplinas oferecidas em todos os anos marcados
    return subjects.filter((s) => picked.every((g) => gradeSubjects.some((x) => x.grade_id === g && x.subject_id === s.id)));
  }, [picked, subjects, gradeSubjects]);
  const cats = kind === "assessment" ? ASSESSMENT_CATEGORIES : kind === "game" ? GAME_CATEGORIES : ACTIVITY_TYPES;
  const push = (s: Step) => setSteps((l) => [...l.filter((x) => x.label !== s.label), s]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const fd = new FormData(e.currentTarget);
    if (when !== "draft" && REVIEW_CRITERIA.some(([k]) => fd.get(`c_${k}`) !== "on"))
      return setError("Para publicar, confira o PDF e marque todos os itens da revisão pedagógica — ou salve como rascunho.");
    if (!main) return setError("Escolha o PDF do material.");
    if (main.type !== "application/pdf") return setError("O arquivo precisa ser PDF.");
    if (main.size > 4 * 1024 * 1024) return setError("PDF acima de 4 MB: comprima o arquivo (o download personalizado tem limite de tamanho).");
    if (!picked.length) return setError("Marque pelo menos um ano escolar.");
    if (!subject) return setError("Escolha a disciplina.");
    const key = fd.get("answer_key") as File | null;
    const bw = fd.get("main_bw") as File | null;
    const coloring = fd.get("coloring") as File | null;
    const schedule = String(fd.get("scheduled_for") ?? "");
    if (when === "schedule" && !schedule) return setError("Informe a data de publicação.");

    setBusy(true); setSteps([]);
    const r = await createQuickMaterials({
      kind, network_id: network, subject_id: subject, title: title || titleFromFile(main), grade_ids: picked,
      reference_month: month, category: String(fd.get("category") ?? ""), holiday: String(fd.get("holiday") ?? ""), description: String(fd.get("description") ?? ""),
      theme: String(fd.get("theme") ?? ""), instructions: String(fd.get("instructions") ?? ""),
      difficulty: String(fd.get("difficulty") ?? ""), estimated_minutes: String(fd.get("estimated_minutes") ?? ""),
      school_year: "", page_count: "", is_free_sample: fd.get("is_free_sample") === "on",
    } as never);
    if ("error" in r) { setBusy(false); return setError(r.error ?? "Não foi possível criar."); }

    const supabase = createClient();
    for (const m of r.materials) {
      const gname = grades.find((g) => g.id === m.grade_id)?.name ?? "";
      const label = `${title || titleFromFile(main)} · ${gname}`;
      push({ label, state: "run" });
      try {
        for (const [role, file] of [["main", main], ["answer_key", key], ["main_bw", bw], ["coloring", coloring]] as const) {
          if (!file || !file.size) continue;
          const path = `${m.id}/${role}-${Date.now()}.pdf`;
          const up = await supabase.storage.from("materials-private").upload(path, file, { contentType: "application/pdf" });
          if (up.error) throw new Error(up.error.message);
          const reg = await registerFile({ materialId: m.id, role, bucket: "materials-private", path, size: file.size });
          if (reg?.error) throw new Error(reg.error);
          if (role === "main") await autoCover(m.id, file, false).catch(() => null);
        }
        if (when !== "draft") {
          const p = await publishNow(m.id, when === "schedule" ? schedule : null, {
            criteria: Object.fromEntries(REVIEW_CRITERIA.map(([k]) => [k, fd.get(`c_${k}`) === "on"])),
            format: String(fd.get("format") ?? "") || null,
          });
          if (p.error) throw new Error(p.error);
        }
        push({ label, state: "ok", href: `/admin/materiais/${m.id}` });
      } catch (err) {
        push({ label: `${label} — ${(err as Error).message}`, state: "err", href: `/admin/materiais/${m.id}` });
      }
    }
    setBusy(false);
  }

  const done = !busy && steps.length > 0;
  return (
    <form onSubmit={submit} className="space-y-6">
      {/* 1. Arquivo */}
      <section>
        <p className="mb-2 text-sm font-extrabold uppercase tracking-wider text-muted">1. Arquivo</p>
        <label className={cn("flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition",
          main ? "border-orange bg-orange-soft/50" : "border-line hover:border-navy-200 hover:bg-canvas")}>
          <FileUp className="h-8 w-8 text-orange" />
          <span className="font-bold text-navy">{main ? main.name : "Clique para escolher o PDF"}</span>
          <span className="text-xs text-muted">{main ? `${(main.size / 1024 / 1024).toFixed(1)} MB — a capa é gerada automaticamente` : "PDF até 4 MB"}</span>
          <input type="file" accept="application/pdf" className="sr-only" disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; setMain(f); if (f && !title) setTitle(titleFromFile(f)); }} />
        </label>
        <Field label="Título" className="mt-3"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Preenchido com o nome do arquivo" required /></Field>
      </section>

      {/* 2. Para quem */}
      <section>
        <p className="mb-2 text-sm font-extrabold uppercase tracking-wider text-muted">2. Para quem</p>
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-navy">Tipo</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(KIND_LABEL).map(([k, l]) => (
                <button type="button" key={k} onClick={() => setKind(k as keyof typeof KIND_LABEL)}
                  className={cn("rounded-xl border px-4 py-2 text-sm font-bold", kind === k ? "border-navy bg-navy text-white" : "border-line bg-white text-navy hover:bg-canvas")}>{l}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-navy">Ano escolar <span className="font-normal text-muted">(marque mais de um se o mesmo PDF serve para vários anos)</span></p>
            <div className="flex flex-wrap gap-2">
              {gradeList.map((g) => {
                const on = picked.includes(g.id);
                return (
                  <button type="button" key={g.id} aria-pressed={on} onClick={() => setPicked((p) => on ? p.filter((x) => x !== g.id) : [...p, g.id])}
                    className={cn("rounded-xl border px-4 py-2 text-sm font-bold", on ? "border-orange bg-orange text-white" : "border-line bg-white text-navy hover:bg-canvas")}>{g.name}</button>
                );
              })}
              <button type="button" onClick={() => setPicked(picked.length === gradeList.length ? [] : gradeList.map((g) => g.id))} className="px-2 text-sm font-semibold text-muted underline">
                {picked.length === gradeList.length ? "Limpar" : "Todos"}
              </button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Disciplina"><Select value={subject} onChange={(e) => setSubject(e.target.value)} required>
              <option value="">Escolha…</option>{subjectList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="Mês de referência"><Select value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="">Sem mês</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field>
            <Field label={kind === "activity" ? "Tipo de atividade" : "Categoria"}><Select key={kind} name="category"><option value="">—</option>{cats.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Tema"><Input name="theme" list="temas" placeholder="Ex.: Contas e problemas" /><datalist id="temas">{themes.map((t) => <option key={t} value={t} />)}</datalist></Field>
            <Field label="Data comemorativa"><Select name="holiday"><option value="">Nenhuma</option>{holidays.map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}</Select></Field>
          </div>
        </div>
      </section>

      {/* Extras opcionais */}
      <details className="rounded-2xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-bold text-navy">Mais opções (guia/gabarito, P&amp;B, para colorir, descrição…)</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Guia do professor / gabarito (PDF)"><input type="file" name="answer_key" accept="application/pdf" className="text-sm" /></Field>
          <Field label="Versão preto e branco (PDF)"><input type="file" name="main_bw" accept="application/pdf" className="text-sm" /></Field>
          <Field label="Versão para colorir (PDF)"><input type="file" name="coloring" accept="application/pdf" className="text-sm" /></Field>
          <Field label="Descrição" className="sm:col-span-2"><Textarea name="description" /></Field>
          <Field label="Nível"><Select name="difficulty"><option value="">—</option><option value="1">Fácil</option><option value="2">Médio</option><option value="3">Desafiador</option></Select></Field>
          <Field label="Tempo estimado (min)"><Input name="estimated_minutes" type="number" min={1} /></Field>
          <Field label="Instruções de aplicação" className="sm:col-span-2"><Textarea name="instructions" /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="is_free_sample" className="h-4 w-4 accent-[#FF7A00]" />Amostra grátis (qualquer pessoa pode baixar)</label>
        </div>
      </details>

      {/* 3. Publicação */}
      <section>
        <p className="mb-2 text-sm font-extrabold uppercase tracking-wider text-muted">3. Publicação</p>
        <div className="flex flex-wrap gap-2">
          {([["now", "Publicar agora"], ["schedule", "Agendar"], ["draft", "Salvar como rascunho"]] as const)
            .filter(([k]) => canPublish || k === "draft").map(([k, l]) => (
              <button type="button" key={k} onClick={() => setWhen(k)}
                className={cn("rounded-xl border px-4 py-2 text-sm font-bold", when === k ? "border-navy bg-navy text-white" : "border-line bg-white text-navy hover:bg-canvas")}>{l}</button>
            ))}
        </div>
        {when === "schedule" && <><Input name="scheduled_for" type="date" className="mt-3 max-w-xs" aria-label="Dia da publicação" /><p className="mt-1 text-xs text-muted">Entra no acervo por volta das 6h do dia escolhido.</p></>}
        {when !== "draft" && (
          <fieldset className="mt-4 rounded-2xl border border-line p-4">
            <legend className="px-1 text-sm font-bold text-navy">Revisão pedagógica (obrigatória para publicar)</legend>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {REVIEW_CRITERIA.map(([k, label]) => (
                <label key={k} className="flex items-start gap-2 text-sm"><input type="checkbox" name={`c_${k}`} className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF7A00]" />{label}</label>
              ))}
            </div>
            <Select name="format" defaultValue="" className="mt-3 max-w-xs" aria-label="Formato didático">
              <option value="">Formato didático (opcional)</option>
              {Object.entries(ACTIVITY_FORMATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
            <p className="mt-2 text-xs text-muted">Marque só o que você conferiu no PDF. Sem todos os itens, o material fica como rascunho para revisão.</p>
          </fieldset>
        )}
        {!canPublish && <p className="mt-2 text-xs text-muted">Seu perfil cria rascunhos; a publicação é feita pela revisão.</p>}
      </section>

      {error && <Alert tone="error">{error}</Alert>}
      {steps.length > 0 && (
        <ul className="space-y-1.5 rounded-2xl bg-canvas p-4 text-sm">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-2">
              {s.state === "run" ? <Loader2 className="h-4 w-4 animate-spin text-muted" /> : s.state === "ok" ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-red-600" />}
              {s.href ? <Link href={s.href} className="font-semibold text-navy hover:underline">{s.label}</Link> : s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {done ? (
          <>
            <Button type="button" onClick={() => { setMain(undefined); setTitle(""); setSteps([]); }}>Enviar outro material</Button>
            <Link href="/admin/materiais" className="text-sm font-semibold text-navy underline">Ver todos os conteúdos</Link>
          </>
        ) : (
          <Button size="lg" disabled={busy}>{busy ? "Enviando…" : when === "now" ? "Enviar e publicar" : when === "schedule" ? "Enviar e agendar" : "Salvar rascunho"}</Button>
        )}
      </div>
    </form>
  );
}
