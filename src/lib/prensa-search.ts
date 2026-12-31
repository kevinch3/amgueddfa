// Search in the text of the press: pure helpers for the «Prensa» tab of /buscar/ and the box on a
// title's page (scripts/buscar-prensa.ts). The data is one file per year of each title,
// /prensa/datos/texto/<coleccion>-<year>.json (lib/prensa-search-data.ts). Matching is the videos'
// rule (lib/video-search.ts): every word, anywhere inside a word, in its own form or a Welsh mutation.
import { conPalabra } from './palabra';
import { markRanges, matches, queryTerms } from './video-search';
import { fold } from './video-transcript';

/** An article as its year's search file carries it: number, page, headline, language, paragraphs,
 *  1 when the text is still the Library's automatic one (searched, never shown: no headline), and its
 *  translation when it has one. What both languages print the same is only in the translation ('' in the other). */
export type SearchArticle = [n: number, p: number, titulo: string, lang: string, texto: string[], auto?: 0 | 1, tr?: [lang: string, titulo: string, texto: string[]]];
/** `cab`: the paper of an entry of a many-paper collection («Recortes»). */
export type SearchNumero = { numero: string; cab?: string; arts: SearchArticle[] };
export type SearchYear = { coleccion: string; year: number; numeros: SearchNumero[] };
/** One year in /prensa/datos/texto/indice.json. */
export type SearchYearEntry = { coleccion: string; year: number; n: number };

/** A passage that answers: its article, the words shown and the [from, to) ranges to highlight in them. */
export type Passage = { n: number; p: number; titulo: string; lang: string; text: string; marks: [number, number][]; auto?: true };
export type NumeroHits = { numero: string; cab?: string; total: number; hits: Passage[] };

/** A result's address: its issue's page (`?l=` included), with the word so that the page marks it (scripts/marcas.ts),
 *  at the article, or at the page image when its text is still automatic. */
export const enlaceHallazgo = (pagina: string, q: string, { n, p, auto }: Pick<Passage, 'n' | 'p' | 'auto'>) => `${conPalabra(pagina, q)}#${auto ? `p${p}` : `a${n}`}`;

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

/** One language of an article: its headline and then its paragraphs, as written and folded. */
type Lado = { lang: string; texto: string[]; folded: string[] };
const LADOS = new WeakMap<SearchArticle, Lado[]>();
/** The languages of an article, what was printed first. Folded once: the search runs again on every letter typed. */
function lados(a: SearchArticle): Lado[] {
  let l = LADOS.get(a);
  if (!l) {
    const lado = (lang: string, titulo: string, texto: string[]): Lado => ({ lang, texto: [titulo, ...texto], folded: [titulo, ...texto].map(fold) });
    LADOS.set(a, (l = [lado(a[3], a[2], a[4]), ...(a[6] ? [lado(...a[6])] : [])]));
  }
  return l;
}

/** Where an article answers. In two languages it is one article: each paragraph is found once, in the
 *  site's language when that one holds the words. When their paragraphs do not go in step, one language answers. */
function hallazgos(a: SearchArticle, terms: string[], idioma: string): { lado: Lado; i: number }[] {
  const ls = lados(a);
  const orden = ls.length > 1 && ls[0].lang !== idioma ? [ls[1], ls[0]] : ls;
  const en = (lado: Lado, i: number) => matches(lado.folded[i] ?? '', terms);
  if (orden.some((l) => l.texto.length !== ls[0].texto.length)) {
    const lado = orden.find((l) => l.folded.some((_, i) => en(l, i)));
    return lado ? lado.folded.flatMap((_, i) => (en(lado, i) ? [{ lado, i }] : [])) : [];
  }
  return ls[0].texto.flatMap((_, i) => {
    const lado = orden.find((l) => en(l, i));
    return lado ? [{ lado, i }] : [];
  });
}

/** The passages of one issue that answer the terms: a headline or a paragraph that holds every one.
 *  Automatic text answers as its page (once a page, no words shown): it is read in the image. */
export function numeroHits(numero: SearchNumero, terms: string[], max = 20, idioma = 'es'): NumeroHits {
  const hits: Passage[] = [];
  let total = 0;
  const paginas = new Set<number>();
  for (const a of numero.arts) {
    if (a[5]) {
      if (paginas.has(a[1]) || !lados(a)[0].folded.some((x) => matches(x, terms))) continue;
      paginas.add(a[1]);
      total++;
      if (hits.length < max) hits.push({ n: a[0], p: a[1], titulo: '', lang: a[3], text: '', marks: [], auto: true });
      continue;
    }
    for (const { lado, i } of hallazgos(a, terms, idioma)) {
      total++;
      if (hits.length < max) hits.push({ n: a[0], p: a[1], titulo: lado.texto[0], lang: lado.lang, ...passage(lado.texto[i], terms) });
    }
  }
  return { numero: numero.numero, ...(numero.cab ? { cab: numero.cab } : {}), total, hits };
}

/** The issues of a year that print the query, oldest first; none for a query without words. */
export function searchYear(data: SearchYear, query: string, max = 20, idioma = 'es'): NumeroHits[] {
  const terms = queryTerms(query);
  if (!terms.length) return [];
  return data.numeros.map((n) => numeroHits(n, terms, max, idioma)).filter((r) => r.total > 0);
}
