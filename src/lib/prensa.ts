/**
 * The press: collections of dated issues (docs/reglas.md, «A press collection»).
 * An issue is one catalog record (its page images) plus one text file,
 * src/data/prensa/<coleccion>/<YYYY>/<numero>.md, a section per article
 * (the format is written and read back by scripts/prensa/numero.py).
 */
import { allItems, numeros } from './catalog';
import { COLECCIONES, type Coleccion } from './colecciones';
import { diaDe } from './fechas-prensa';
import type { Item } from './types';
import { isPublic } from './visibilidad';

export { diaDe, fechaCorta, fechaLarga, mesNombre } from './fechas-prensa';

export const ESTADOS = ['ocr', 'corregido', 'traducido', 'transcrito', 'revisado'] as const;
export type Estado = (typeof ESTADOS)[number];
export const TIPOS_ARTICULO = ['noticia', 'aviso', 'lista', 'familia'] as const;
export type TipoArticulo = (typeof TIPOS_ARTICULO)[number];

export interface Articulo {
  /** Its anchor on the issue page: #a<n>. */
  n: number;
  titulo: string;
  /** Paragraphs. */
  texto: string[];
  /** Page of the issue it starts on. */
  p: number;
  tipo: TipoArticulo;
  estado: Estado;
  lang: string;
  /** Where the source shows it (the National Library's viewer). */
  fuente: string | null;
  /** The person who made the translation; null when a program did. */
  traductor: string | null;
  /** Editions it is about: "chubut/1913". */
  ediciones: { coleccion: string; year: number }[];
}

export interface NumeroTexto {
  coleccion: string;
  numero: string;
  fecha: string;
  titulo: string;
  articulos: Articulo[];
}

const HEADING = /^## (.*) \{#a(\d+)\}$/;
const unescape = (s: string) => s.replace(/^\\([#@])/, '$1');

/** Read an issue's text file. Unknown states or kinds fail the build: they would show as raw keys. */
export function parseNumero(text: string): NumeroTexto {
  if (!text.startsWith('---\n')) throw new Error('press text file without front matter');
  const end = text.indexOf('\n---\n', 4);
  const meta: Record<string, string> = {};
  for (const ln of text.slice(4, end).split('\n')) {
    const at = ln.indexOf(': ');
    if (at > 0) meta[ln.slice(0, at)] = ln.slice(at + 2);
  }
  const articulos: Articulo[] = [];
  let cur: Articulo | null = null;
  let buf: string[] = [];
  const close = () => {
    if (!cur) return;
    cur.texto = buf.join('\n').trim().split(/\n{2,}/).map((p) => unescape(p.trim())).filter(Boolean);
    articulos.push(cur);
  };
  for (const ln of text.slice(end + 5).split('\n')) {
    const m = HEADING.exec(ln);
    if (m) {
      close();
      cur = { n: Number(m[2]), titulo: m[1], texto: [], p: 1, tipo: 'noticia', estado: 'ocr', lang: 'cy', fuente: null, traductor: null, ediciones: [] };
      buf = [];
    } else if (cur && ln.startsWith('@ ') && buf.length === 0) {
      for (const kv of ln.slice(2).split(' ')) {
        const at = kv.indexOf('=');
        const k = kv.slice(0, at);
        const v = kv.slice(at + 1);
        if (k === 'p') cur.p = Number(v);
        else if (k === 'tipo') cur.tipo = v as TipoArticulo;
        else if (k === 'estado') cur.estado = v as Estado;
        else if (k === 'lang') cur.lang = v;
        else if (k === 'fuente') cur.fuente = v;
        else if (k === 'traductor') cur.traductor = v.replaceAll('_', ' ');
        else if (k === 'ediciones') cur.ediciones = v.split(',').map((e) => ({ coleccion: e.split('/')[0], year: Number(e.split('/')[1]) }));
      }
      if (!ESTADOS.includes(cur.estado) || !TIPOS_ARTICULO.includes(cur.tipo)) throw new Error(`press text ${meta.numero} a${cur.n}: unknown estado or tipo`);
    } else if (cur) {
      buf.push(ln);
    }
  }
  close();
  return { coleccion: meta.coleccion, numero: meta.numero, fecha: meta.fecha, titulo: meta.titulo, articulos };
}

// The text files join the repository when a collection opens; before that there are none.
const FILES = import.meta.glob('../data/prensa/*/*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const cache = new Map<string, NumeroTexto | null>();

/** The text of one issue, or null when it has no text file yet. */
export function textoDe(coleccion: string, numero: string): NumeroTexto | null {
  const key = `${coleccion}/${numero}`;
  if (!cache.has(key)) {
    const raw = FILES[`../data/prensa/${coleccion}/${numero.slice(0, 4)}/${numero}.md`];
    cache.set(key, raw ? parseNumero(raw) : null);
  }
  return cache.get(key)!;
}

/** Press collections that have at least one listed issue, in list order. */
export function prensaAbierta(): Coleccion[] {
  return COLECCIONES.filter((c) => c.forma === 'numeros' && numeros(c.id).length > 0);
}

/** The years a collection has issues of, oldest first, with how many. */
export function anosDe(coleccion: string): { year: number; n: number }[] {
  const by = new Map<number, number>();
  for (const i of numeros(coleccion)) by.set(i.fecha.year!, (by.get(i.fecha.year!) ?? 0) + 1);
  return [...by].sort((a, b) => a[0] - b[0]).map(([year, n]) => ({ year, n }));
}

/** A list in decades, oldest first, only those that have something: 1865 and 1869 go in 1860–1869. */
export function porDecada<T>(lista: readonly T[], ano: (x: T) => number): { desde: number; hasta: number; lista: T[] }[] {
  const by = new Map<number, T[]>();
  for (const x of lista) {
    const d = Math.floor(ano(x) / 10) * 10;
    by.set(d, [...(by.get(d) ?? []), x]);
  }
  return [...by].sort((a, b) => a[0] - b[0]).map(([desde, l]) => ({ desde, hasta: desde + 9, lista: l }));
}

/** One year's issues by month (1–12, only months that have one), oldest first; entries with no known month (0) last. */
export function porMes(coleccion: string, year: number): { month: number; numeros: Item[] }[] {
  const by = new Map<number, Item[]>();
  for (const i of numeros(coleccion)) {
    if (i.fecha.year !== year) continue;
    const m = i.fecha.month ?? diaDe(i.numero!).month;
    by.set(m, [...(by.get(m) ?? []), i]);
  }
  return [...by].sort((a, b) => (a[0] || 13) - (b[0] || 13)).map(([month, list]) => ({ month, numeros: list }));
}

/** What an issue holds, for its card and its page, as labels to join with « · »: its pages (one or
 *  many) and its articles read, or that the reading is under way; a web note is text alone. */
export function resumenClaves(pages: number, articulos: number, recorte = false): { key: string; vars?: Record<string, number> }[] {
  const cuenta = (n: number, uno: string, varios: string) => (n === 1 ? { key: uno } : { key: varios, vars: { n } });
  if (pages === 0) return [{ key: 'prensa.resumen_sin_paginas' }];
  // A clipping's images are pieces of a page, not pages.
  const imagenes = recorte ? cuenta(pages, 'prensa.una_imagen', 'prensa.n_imagenes') : cuenta(pages, 'prensa.una_pagina', 'prensa.n_paginas');
  return [imagenes, articulos ? cuenta(articulos, 'prensa.un_articulo', 'prensa.n_articulos') : { key: 'prensa.transcripcion_en_curso' }];
}

/** The ISO date of an issue as far as it is known ("1954-11-26", "2016-08", "2011"): for JSON-LD and the .md twin. */
export function fechaIso(numero: string): string {
  return numero.slice(0, 10).replace(/(-00)+$/, '');
}

/** What closes a headline and is part of it, with the stray marks after it: words in brackets, ours ("LA COLONIA. [El canal]"),
 *  or words, a year or a doubt in parentheses, as printed ("SAN MARTIN (ELECCIONES)"). */
const CIERRE = /(\[[^[\]]*\p{L}[^[\]]*\]|\([^()]*[\p{L}\p{N}?][^()]*\))[\s\-—_,;:'"|\\/[\]()*=~]*$/u;

/** A printed headline, tidied for a list: OCR leaves stray marks around it ("-I ADOLYGIAD. I"). */
export function titular(titulo: string): string {
  const s = titulo.replace(/^[\s\-—_.,;:'"|!?\\/[\]()*=~]+/, '');
  return (CIERRE.test(s) ? s.replace(CIERRE, '$1') : s.replace(/[\s\-—_,;:'"|\\/[\]()*=~]+$/, '')).replace(/\s+/g, ' ').trim();
}

const SIN_TITULO = /^\[?(no title|sin título|family notices|advertising)\]?$/i;

/** Whether the source gave an article no headline of its own ("[No title]", "Family Notices", "Advertising"): the page names it by its kind. */
export function sinTitulo(titulo: string): boolean {
  return SIN_TITULO.test(titular(titulo)) || !/\p{L}{3}/u.test(titulo);
}

/** A headline the machine read well enough to show on a card: mostly letters, not a row of marks. */
function titularLegible(titulo: string): boolean {
  const s = titular(titulo).replace(/\s/g, '');
  return (s.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= s.length * 0.8;
}

/** Whether an article's text is shown: a reading from the page image (transcribed or reviewed), or
 *  the repaired machine reading of a paper whose pages we do not hold and its translation, which
 *  say that nobody has checked them (maintainer, 2026-12-26). The Library's automatic text as it came stays in the file, for search and for the checker, but
 *  is never printed: until an issue is read again it is read in its page images. */
export const legible = (a: Articulo): boolean => a.estado !== 'ocr';

/** The articles of an issue that are shown, in order. */
export function legibles(texto: NumeroTexto | null): Articulo[] {
  return texto?.articulos.filter(legible) ?? [];
}

/** The other half of a piece shown twice, translated and as printed: the translation stands right before its original. */
export function parDe(articulos: readonly Articulo[], a: Articulo): Articulo | undefined {
  const k = articulos.indexOf(a);
  const otro = articulos[a.estado === 'traducido' ? k + 1 : k - 1];
  return otro && otro.lang !== a.lang && (otro.estado === 'traducido') !== (a.estado === 'traducido') ? otro : undefined;
}

/** The pages of an issue whose articles are still waiting for their reading, in order. */
export function paginasPendientes(texto: NumeroTexto | null): number[] {
  return [...new Set(texto?.articulos.filter((a) => !legible(a)).map((a) => a.p) ?? [])].sort((a, b) => a - b);
}

const ENFASIS = /\*([^*\n]+)\*/g;

/** A paragraph in runs: the reading marks italic type as *words* (a foreign word, a ship's name). */
export function tramos(p: string): { texto: string; em: boolean }[] {
  const out: { texto: string; em: boolean }[] = [];
  let pos = 0;
  for (const m of p.matchAll(ENFASIS)) {
    if (m.index! > pos) out.push({ texto: p.slice(pos, m.index), em: false });
    out.push({ texto: m[1], em: true });
    pos = m.index! + m[0].length;
  }
  if (pos < p.length) out.push({ texto: p.slice(pos), em: false });
  return out;
}

/** A paragraph as plain words, its italics unmarked (search, descriptions). */
export const sinMarcas = (p: string): string => p.replace(ENFASIS, '$1');

/** A piece as the reader counts it: what was printed and, when it has one, its translation. They are one article on
 *  the page, in the index, in a count and in a search (docs/reglas.md, «A press article in two languages»). */
export interface Pieza {
  a: Articulo;
  tr: Articulo | null;
}

/** The pieces of a list of articles, in order. */
export function piezas(articulos: readonly Articulo[]): Pieza[] {
  return articulos.flatMap((a) => {
    const par = parDe(articulos, a) ?? null;
    if (a.estado === 'traducido' && par) return []; // told with its original
    return [{ a, tr: par }];
  });
}

/** The half of a piece in the site's language: what was printed when it is in that language, else its translation. */
export const enIdioma = ({ a, tr }: Pieza, idioma: string): Articulo => (tr && a.lang !== idioma ? tr : a);

const nucleo = (s: string) => s.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
/** Whether two texts say the same whatever their case, punctuation and spaces: names with votes, a notice already in Spanish. */
export const iguales = (x: string, y: string): boolean => nucleo(x) === nucleo(y);

/** The headline a piece goes by in a language, as the half that carries it; null when it is called by its kind.
 *  A piece of news the paper left unnamed takes the name its translation gives it. */
export function tituloDe(p: Pieza, idioma: string): Articulo | null {
  const con = [enIdioma(p, idioma), p.a, p.tr].filter((x): x is Articulo => x !== null && !sinTitulo(x.titulo));
  return sinTitulo(p.a.titulo) && p.a.tipo !== 'noticia' ? null : con[0] ?? null;
}

/** How many articles an issue shows. */
export const cuantas = (texto: NumeroTexto | null): number => piezas(legibles(texto)).length;

/** The headlines that say what an issue holds, in the site's language: its longest news and lists, in page order. */
export function titulares(texto: NumeroTexto | null, max = 3, idioma = 'es'): Articulo[] {
  const size = (p: Pieza) => p.a.texto.reduce((n, x) => n + x.length, 0);
  const named = piezas(legibles(texto)).flatMap((p) => {
    const titulo = p.a.tipo === 'noticia' || p.a.tipo === 'lista' ? tituloDe(p, idioma) : null;
    return titulo && titularLegible(titulo.titulo) ? [{ titulo, size: size(p) }] : [];
  });
  const top = new Set([...named].sort((a, b) => b.size - a.size).slice(0, max));
  return named.filter((x) => top.has(x)).map((x) => x.titulo);
}

/** Whether an issue writes about an eisteddfod or the Gorsedd, by its headlines (a mark on its card). */
export function conEisteddfod(texto: NumeroTexto | null): boolean {
  return Boolean(texto?.articulos.some((a) => a.ediciones.length > 0 || (legible(a) && /e[il]stedd?[fv]v?[oa]d|gorsedd/i.test(a.titulo))));
}

/** The issue before and after one, in its collection. */
export function vecinos(coleccion: string, numero: string): { antes: Item | null; despues: Item | null } {
  const all = numeros(coleccion);
  const at = all.findIndex((i) => i.numero === numero);
  return { antes: all[at - 1] ?? null, despues: at >= 0 ? all[at + 1] ?? null : null };
}

/** A press article that tells about an edition, in the site's language, with the issue it is in. */
export interface EnPrensa {
  item: Item;
  a: Articulo;
  /** The half whose headline it goes by; null when it is called by its kind. */
  titulo: Articulo | null;
}

/**
 * The articles that name an edition (`ediciones=`), oldest first, from issues whose text is public.
 * One the edition already shows as a card (`tarjetas`: a page moved to the press, lib/referencias.ts)
 * is left out. Pure: `enPrensa` feeds it the catalog.
 */
export function articulosDeEdicion(numerosConTexto: { item: Item; texto: NumeroTexto | null }[], coleccion: string, year: number, tarjetas: Pick<Item, 'prensa'>[] = [], idioma = 'es'): EnPrensa[] {
  const enTarjeta = (i: Item, a: Articulo) =>
    tarjetas.some(({ prensa: p }) => p && p.coleccion === i.coleccion && p.numero === i.numero && (p.articulo ? p.articulo === a.n : p.pagina === a.p));
  return numerosConTexto
    .filter(({ item }) => isPublic(item))
    .flatMap(({ item, texto }) =>
      piezas(legibles(texto))
        .filter((p) => {
          const mitades = p.tr ? [p.a, p.tr] : [p.a];
          return mitades.some((a) => a.ediciones.some((e) => e.coleccion === coleccion && e.year === year)) && !mitades.some((a) => enTarjeta(item, a));
        })
        .map((p) => ({ item, p })))
    .sort((x, y) => x.item.numero!.localeCompare(y.item.numero!) || x.p.a.n - y.p.a.n)
    .map(({ item, p }) => ({ item, a: enIdioma(p, idioma), titulo: tituloDe(p, idioma) }));
}

/** The press articles about an edition, for its page and its .md twin. */
export function enPrensa(coleccion: string, year: number, tarjetas: Pick<Item, 'prensa'>[] = [], idioma = 'es'): EnPrensa[] {
  return articulosDeEdicion(prensaAbierta().flatMap((c) => numeros(c.id).map((item) => ({ item, texto: textoDe(c.id, item.numero!) }))), coleccion, year, tarjetas, idioma);
}

/** The first words of an article, cut at a word, for a list. */
export function comienzo(a: Articulo, max = 180): string {
  const s = a.texto.map(sinMarcas).join(' ').replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, s.lastIndexOf(' ', max) > 0 ? s.lastIndexOf(' ', max) : max).replace(/[\s,;:.—–-]+$/, '')}…`;
}

// A clipping filed as a document of an edition (an Eisteddfod article under Chubut 1913) and the
// article of the issue it was cut from name the same address at the source: that is the link.
let porFuente: Map<string, { coleccion: string; numero: string; n: number }> | null = null;
let recortes: Map<string, Item[]> | null = null;

/** The article of a press issue a document was cut from, when its issue is listed. */
export function articuloDe(item: Item): { coleccion: string; numero: string; n: number } | null {
  if (!porFuente) {
    porFuente = new Map();
    for (const c of prensaAbierta()) {
      for (const i of numeros(c.id)) {
        for (const a of textoDe(c.id, i.numero!)?.articulos ?? []) if (a.fuente) porFuente.set(a.fuente, { coleccion: c.id, numero: i.numero!, n: a.n });
      }
    }
  }
  return (item.source_url && !item.numero && porFuente.get(item.source_url)) || null;
}

/** The documents filed from one article (by its address at the source). */
export function recortesDe(fuente: string | null): Item[] {
  if (!recortes) {
    recortes = new Map();
    for (const i of allItems()) if (i.source_url && !i.hidden) recortes.set(i.source_url, [...(recortes.get(i.source_url) ?? []), i]);
  }
  return (fuente && recortes.get(fuente)) || [];
}
