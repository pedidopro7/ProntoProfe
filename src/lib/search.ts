/**
 * Busca tolerante: ignora acentos, maiúsculas e plural simples ("fracoes" encontra "Frações").
 * Vira filtros do PostgREST; a RLS continua decidindo o que cada professor enxerga.
 */
const VARIANTS: Record<string, string> = { a: "[aáàâã]", e: "[eéê]", i: "[ií]", o: "[oóôõ]", u: "[uúü]", c: "[cç]" };
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "as", "os", "em", "no", "na", "nos", "nas", "com", "para", "por", "um", "uma", "ao", "que"]);

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Reduz plurais e terminações que mudam entre singular e plural. */
export function stem(w: string) {
  if (w.length < 5) return w;
  for (const [end, keep] of [["coes", "c"], ["cao", "c"], ["oes", ""], ["ais", "a"], ["al", "a"], ["eis", "e"], ["el", "e"], ["s", ""]] as const) {
    if (w.endsWith(end)) return w.slice(0, -end.length) + keep;
  }
  return w;
}

export function searchTerms(q: string) {
  const words = plain(q).split(/[^a-z0-9]+/).filter(Boolean);
  const useful = words.filter((w) => w.length > 1 && !STOP.has(w));
  return [...new Set((useful.length ? useful : words).map(stem))].slice(0, 6);
}

/** Expressão "começo de palavra" sem acento. Só recebe [a-z0-9], então não há como injetar sintaxe. */
export const termRegex = (t: string) => t.replace(/[aeiouc]/g, (c) => VARIANTS[c]);

/** Um filtro `or` por termo (todos precisam aparecer em algum campo). */
export function materialFilters(q: string, subjects: { id: string; name: string }[] = []) {
  return searchTerms(q).map((t) => {
    const rx = `imatch."\\\\m${termRegex(t)}"`;
    const subj = subjects.filter((s) => t.length > 2 && plain(s.name).split(" ").some((w) => w.startsWith(t))).map((s) => `subject_id.eq.${s.id}`);
    return [...["title", "description", "theme", "curriculum_code", "code"].map((c) => `${c}.${rx}`), `search.wfts(portuguese)."${t}"`, ...subj].join(",");
  });
}

export function titleFilters(q: string) {
  return searchTerms(q).map((t) => `\\m${termRegex(t)}`);
}
