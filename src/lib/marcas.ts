/**
 * What to mark in a press article opened from a search (scripts/marcas.ts): the headlines and paragraphs that
 * answer, by the search's own rule (lib/video-search.ts), so that what a result promised is what is marked. That rule
 * tries the Welsh mutations on every text, and «gente» finds «presidente»: where the article has the word as typed,
 * a form only counts in Welsh and at the start of a word, which is where Welsh changes it.
 * Pure: the texts come as strings and the marks go back as ranges.
 */
import { markRanges, matches, queryTerms, variants } from './video-search';
import { fold } from './video-transcript';

type Rango = [desde: number, hasta: number];
/** The half of an article a text belongs to; `ambos`: printed once for both, or an article in one language. */
export type Lado = 'original' | 'traduccion' | 'ambos';
export interface Texto {
  texto: string;
  lado: Lado;
  lang: string;
}
export interface Marcado {
  /** The texts that answer, by their place in the list, and where in each. `ir`: the range to go to, in the texts worth going to. */
  textos: { i: number; rangos: Rango[]; ir?: number }[];
  /** Welsh forms marked that are not the word as it was typed («gadair» for «cadair»), as printed, once each. */
  formas: string[];
  /** Words marked when the article has neither the word nor a Welsh form of it («moda» for «boda»). */
  parecidas: string[];
  /** The only half that has the word, when it is in one alone. */
  solo: 'original' | 'traduccion' | null;
}

/** Forms named in the notice: more than these say nothing new. */
const FORMAS = 3;
const LETRA = /[\p{L}\p{M}\p{N}]/u;

/** What a mark is, from least to most worth going to: another word that the rule also finds, a Welsh form, the word as typed inside a longer one («vigente»), or at the start of a word. */
const OTRA = 0, FORMA = 1, TAL_CUAL = 2, EMPIEZA = 3;

/** The whole word (or words) a range is in. */
function entera(texto: string, [a, b]: Rango): string {
  while (a > 0 && LETRA.test(texto[a - 1])) a--;
  while (b < texto.length && LETRA.test(texto[b])) b++;
  return texto.slice(a, b);
}

export function marcar(textos: readonly Texto[], consulta: string): Marcado {
  const palabras = queryTerms(consulta);
  if (!palabras.length) return { textos: [], formas: [], parecidas: [], solo: null };
  const clase = ({ texto, lang }: Texto, [a, b]: Rango) => {
    const f = fold(texto.slice(a, b));
    const alInicio = !LETRA.test(texto[a - 1] ?? '');
    if (palabras.some((w) => f.includes(w))) return alInicio && palabras.some((w) => f.startsWith(w)) ? EMPIEZA : TAL_CUAL;
    return lang === 'cy' && alInicio ? FORMA : OTRA;
  };
  const completo = ({ texto }: Texto) => palabras.every((w) => fold(texto).includes(w));
  const responde = ({ texto }: Texto, rangos: Rango[]) =>
    palabras.every((w) => rangos.some(([a, b]) => variants(w).some((v) => fold(texto.slice(a, b)).includes(v))));

  let hallados = textos.flatMap((x, i) => (matches(fold(x.texto), palabras) ? [{ i, x, rangos: markRanges(x.texto, palabras) }] : []));
  const exacto = hallados.some(({ x }) => completo(x));
  if (exacto) {
    hallados = hallados
      .map((h) => ({ ...h, rangos: h.rangos.filter((r) => clase(h.x, r) !== OTRA) }))
      .filter(({ x, rangos }) => responde(x, rangos));
  }

  const otras = [new Map<string, string>(), new Map<string, string>()]; // by OTRA and FORMA
  const vale = (x: Texto) => !exacto || completo(x); // worth going to
  let mejor = OTRA;
  for (const { x, rangos } of hallados) {
    for (const r of rangos) {
      const c = clase(x, r);
      if (vale(x)) mejor = Math.max(mejor, c);
      if (c >= TAL_CUAL) continue;
      const forma = entera(x.texto, r);
      if (!otras[c].has(fold(forma))) otras[c].set(fold(forma), forma);
    }
  }
  const [parecidas, formas] = otras.map((m) => [...m.values()].slice(0, FORMAS));
  const lados = new Set(hallados.map(({ x }) => x.lado));
  const [unico] = lados;
  return {
    textos: hallados.map(({ i, x, rangos }) => {
      const ir = vale(x) ? rangos.findIndex((r) => clase(x, r) === mejor) : -1;
      return { i, rangos, ...(ir >= 0 ? { ir } : {}) };
    }),
    formas,
    parecidas: formas.length ? [] : parecidas,
    solo: lados.size === 1 && unico !== 'ambos' ? unico : null,
  };
}

/** Ranges of a text cut to the pieces it is made of (its text nodes: words in italics are their own), in order. */
export function trozos(largos: readonly number[], rangos: readonly Rango[]): { nodo: number; rango: number; desde: number; hasta: number }[] {
  let inicio = 0;
  return largos.flatMap((largo, nodo) => {
    const base = inicio;
    inicio += largo;
    return rangos
      .map(([a, b], rango) => ({ nodo, rango, desde: Math.max(0, a - base), hasta: Math.min(largo, b - base) }))
      .filter((x) => x.desde < x.hasta);
  });
}
