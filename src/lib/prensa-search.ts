// Search in the text of the press: pure helpers for the «Prensa» tab of /buscar/ and the box on a
// title's page (scripts/buscar-prensa.ts). The data is one file per year of each title,
// /prensa/datos/texto/<coleccion>-<year>.json (lib/prensa-search-data.ts). Matching is the videos'
// rule (lib/video-search.ts): every word, anywhere inside a word, in its own form or a Welsh mutation.
import { markRanges, matches, queryTerms } from './video-search';
import { fold } from './video-transcript';

/** An article as its year's search file carries it: number, page, headline, language, paragraphs,
 *  and 1 when the text is still the Library's automatic one (searched, never shown: no headline). */
export type SearchArticle = [n: number, p: number, titulo: string, lang: string, texto: string[], auto?: 1];
/** `cab`: the paper of an entry of a many-paper collection («Recortes»). */
export type SearchNumero = { numero: string; cab?: string; arts: SearchArticle[] };
export type SearchYear = { coleccion: string; year: number; numeros: SearchNumero[] };
/** One year in /prensa/datos/texto/indice.json. */
export type SearchYearEntry = { coleccion: string; year: number; n: number };

/** A passage that answers: its article, the words shown and the [from, to) ranges to highlight in them. */
export type Passage = { n: number; p: number; titulo: string; lang: string; text: string; marks: [number, number][]; auto?: true };
export type NumeroHits = { numero: string; cab?: string; total: number; hits: Passage[] };

export const yearKey = (coleccion: string, year: number) => `${coleccion}-${year}`;

/** Letters shown around the first found word. A newspaper paragraph can run to a column. */
const WINDOW = 110;

/** The part of a paragraph around its first found word, cut at word ends, with the marks moved to it. */
export function passage(text: string, terms: string[], window = WINDOW): { text: string; marks: [number, number][] } {
  const marks = markRanges(text, terms);
  if (!marks.length || text.length <= window * 2) return { text, marks };
  let from = Math.max(0, marks[0][0] - window);
  let to = Math.min(text.length, marks[0][1] + window);
  if (from > 0) from = text.indexOf(' ', from) + 1 || from;
  if (to < text.length) to = text.lastIndexOf(' ', to) > marks[0][1] ? text.lastIndexOf(' ', to) : to;
  const cut = `${from > 0 ? '… ' : ''}${text.slice(from, to)}${to < text.length ? ' …' : ''}`;
  const shift = (from > 0 ? 2 : 0) - from;
  return { text: cut, marks: marks.filter(([a, b]) => a >= from && b <= to).map(([a, b]) => [a + shift, b + shift]) };
}

const FOLDED = new WeakMap<SearchArticle, string[]>();
/** An article's headline and paragraphs folded, once: the search runs again on every letter typed. */
function folded(a: SearchArticle): string[] {
  let f = FOLDED.get(a);
  if (!f) FOLDED.set(a, (f = [fold(a[2]), ...a[4].map(fold)]));
  return f;
}

/** The passages of one issue that answer the terms: a headline or a paragraph that holds every one.
 *  Automatic text answers as its page (once a page, no words shown): it is read in the image. */
export function numeroHits(numero: SearchNumero, terms: string[], max = 20): NumeroHits {
  const hits: Passage[] = [];
  let total = 0;
  const paginas = new Set<number>();
  for (const a of numero.arts) {
    const f = folded(a);
    if (a[5]) {
      if (paginas.has(a[1]) || !f.some((x) => matches(x, terms))) continue;
      paginas.add(a[1]);
      total++;
      if (hits.length < max) hits.push({ n: a[0], p: a[1], titulo: '', lang: a[3], text: '', marks: [], auto: true });
      continue;
    }
    for (let i = 0; i < f.length; i++) {
      if (!matches(f[i], terms)) continue;
      total++;
      if (hits.length >= max) continue;
      hits.push({ n: a[0], p: a[1], titulo: a[2], lang: a[3], ...passage(i === 0 ? a[2] : a[4][i - 1], terms) });
    }
  }
  return { numero: numero.numero, ...(numero.cab ? { cab: numero.cab } : {}), total, hits };
}

/** The issues of a year that print the query, oldest first; none for a query without words. */
export function searchYear(data: SearchYear, query: string, max = 20): NumeroHits[] {
  const terms = queryTerms(query);
  if (!terms.length) return [];
  return data.numeros.map((n) => numeroHits(n, terms, max)).filter((r) => r.total > 0);
}
