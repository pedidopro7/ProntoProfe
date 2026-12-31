/**
 * Busca tolerante: ignora acentos, maiúsculas e plural simples ("fracoes" encontra "Frações").
 * Vira filtros do PostgREST; a RLS continua decidindo o que cada professor enxerga.
 */
const VARIANTS: Record<string, string> = { a: "[aáàâã]", e: "[eéê]", i: "[ií]", o: "[oóôõ]", u: "[uúü]", c: "[cç]" };
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "as", "os", "em", "no", "na", "nos", "nas", "com", "para", "por", "um", "uma", "ao", "que"]);

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** "1º ano", "3 ano", "quinto ano" → número do ano (1 a 5). */
const YEAR = /\b(?:([1-5])\s*[oa]?|(primeiro|segundo|terceiro|quarto|quinto))\s*anos?\b/;
const ORDINAL = ["primeiro", "segundo", "terceiro", "quarto", "quinto"];
const forYear = (q: string) => plain(q).replace(/[º°ª]/g, "o");
export function yearInQuery(q: string) {
  const m = forYear(q).match(YEAR);
  return m ? (m[1] ? Number(m[1]) : ORDINAL.indexOf(m[2]) + 1) : null;
}
/** O texto sem o ano, que vira filtro próprio. */
export const withoutYear = (q: string) => (yearInQuery(q) ? forYear(q).replace(YEAR, " ") : q);

/** Terminações que mudam entre singular e plural. "fração" encontra "frações", mas nunca "fraca". */
const ENDINGS: [string, string][] = [
  ["coes", "c(ao|oes)"], ["cao", "c(ao|oes)"], ["oes", "(ao|oes)"], ["ais", "a(l|is)"], ["al", "a(l|is)"], ["eis", "e(l|is)"], ["el", "e(l|is)"], ["s", ""],
];
export function stem(w: string) {
  if (w.length < 5 || /\d/.test(w)) return w;
  for (const [end, keep] of ENDINGS) if (w.endsWith(end)) return w.slice(0, -end.length) + keep;
  return w;
}

/** Palavras úteis da busca. Código com hífen (MC-03-01) é uma palavra só. */
function words(q: string) {
  const all = q.toLowerCase().normalize("NFC").split(/[^\p{L}\d-]+/u)
    .flatMap((w) => (/\d/.test(w) ? [w.replace(/^-+|-+$/g, "")] : w.split("-")))
    .map((raw) => ({ raw: raw.replace(/[^a-z0-9áàâãéêíóôõúüç-]/g, ""), w: plain(raw).replace(/[^a-z0-9-]/g, "") })).filter((x) => x.w);
  const useful = all.filter((x) => x.w.length > 1 && !STOP.has(x.w));
  const seen = new Set<string>();
  return (useful.length ? useful : all).map((x) => ({ ...x, term: stem(x.w) })).filter((x) => !seen.has(x.term) && seen.add(x.term)).slice(0, 6);
}
export const searchTerms = (q: string) => words(q).map((x) => x.term);

/** Expressão "começo de palavra" sem acento. Só recebe [a-z0-9-] e as terminações acima, então não há como injetar sintaxe. */
export const termRegex = (t: string) => t.replace(/[aeiouc]/g, (c) => VARIANTS[c]);

/** Um filtro `or` por termo (todos precisam aparecer em algum campo). */
export function materialFilters(q: string, subjects: { id: string; name: string }[] = []) {
  return words(withoutYear(q)).map(({ raw, w, term }) => {
    const rx = `imatch."\\\\m${termRegex(term)}"`;
    const subj = subjects.filter((s) => w.length > 2 && plain(s.name).split(" ").some((n) => n.startsWith(w))).map((s) => `subject_id.eq.${s.id}`);
    return [...["title", "description", "theme", "curriculum_code", "code"].map((c) => `${c}.${rx}`), `search.wfts(portuguese)."${raw}"`, ...subj].join(",");
  });
}

/** Quanto o título combina com a busca: título primeiro, descrição depois. */
export function titleScore(q: string, title: string) {
  const t = plain(title);
  return searchTerms(withoutYear(q)).filter((x) => new RegExp(`(^|[^a-z0-9])${x}`).test(t)).length;
}

export function titleFilters(q: string) {
  return searchTerms(q).map((t) => `\\m${termRegex(t)}`);
}
