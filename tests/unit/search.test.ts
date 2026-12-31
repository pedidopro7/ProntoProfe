import { describe, it, expect } from "vitest";
import { materialFilters, searchTerms, termRegex, titleFilters } from "@/lib/search";
import { parseInstructions } from "@/lib/instructions";

/** Reproduz o `~*` com \m do Postgres (começo de palavra). */
const hits = (q: string, title: string) => searchTerms(q).every((t) => new RegExp(`(^|[^\\p{L}\\d])${termRegex(t)}`, "iu").test(title));

describe("busca tolerante", () => {
  it.each([
    ["fabula", "Fábulas: a cigarra e a formiga"], ["fábulas", "Leitura de fábula"], ["FRACOES", "Frações com pizza"],
    ["fração", "Frações com pizza"], ["multiplicacao", "Multiplicação no dia a dia"], ["animal", "Caça-palavras: animais"],
    ["animais", "O animal e seu lugar"], ["agua", "Gelo que vira água"], ["atividade de fábula", "Atividades com fábulas"], ["jogos", "Jogo da memória"],
  ])("%s encontra %s", (q, t) => expect(hits(q, t)).toBe(true));
  it("não casa no meio da palavra", () => expect(hits("agua", "Desaguar no mar")).toBe(false));
  it("descarta palavras vazias e repete termos uma vez", () => expect(searchTerms("a água da água")).toEqual(["agua"]));
  it("sem nada útil, não gera filtro", () => { expect(materialFilters("  !! ")).toEqual([]); expect(titleFilters("%*")).toEqual([]); });
  it("caracteres especiais nunca chegam ao filtro", () => {
    const f = materialFilters('x",id.eq.1),or=(title.like.*%\\');
    const cond = String.raw`(title|description|theme|curriculum_code|code)\.imatch\."\\\\m[a-z0-9\[\]áàâãéêíóôõúüç]+"`;
    for (const x of f) expect(x).toMatch(new RegExp(`^(${cond},){5}search\\.wfts\\(portuguese\\)\\."[a-z0-9]+"$`));
  });
  it("disciplina pelo nome, sem acento", () => expect(materialFilters("matematica", [{ id: "m1", name: "Matemática" }])[0]).toContain("subject_id.eq.m1"));
});

describe("como aplicar", () => {
  it("separa em blocos e esconde a anotação interna", () => {
    expect(parseInstructions("Materiais: lápis; cola.\nMediação: leia antes.\nDepois, converse.\nObjetivo informado no guia: EF03LP01"))
      .toEqual([{ label: "Materiais", text: "lápis; cola." }, { label: "Mediação", text: "leia antes.\nDepois, converse." }]);
  });
  it("texto corrido continua inteiro", () => expect(parseInstructions("Leia com a turma.")).toEqual([{ label: null, text: "Leia com a turma." }]));
});
