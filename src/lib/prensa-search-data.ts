/**
 * The search files of the press, one per year of each open title
 * (/prensa/datos/texto/<coleccion>-<year>.json) and their index. Build time only.
 */
import { numeros } from './catalog';
import { anosDe, iguales, legible, piezas, prensaAbierta, sinMarcas, sinTitulo, textoDe, titular, tituloDe, type Articulo, type Pieza } from './prensa';
import { yearKey, type SearchArticle, type SearchYear, type SearchYearEntry } from './prensa-search';
import { isPublic } from './visibilidad';

const tituloLimpio = (a: Articulo) => (sinTitulo(a.titulo) ? '' : titular(a.titulo));

/** A piece as the search carries it: with its translation when it has one, and what both print the same only once. */
export function articulo({ a, tr }: Pieza): SearchArticle {
  if (!legible(a)) return [a.n, a.p, '', a.lang, a.texto, 1];
  const texto = a.texto.map(sinMarcas);
  if (!tr) return [a.n, a.p, tituloLimpio(a), a.lang, texto];
  // A name the translation gives to a piece the page calls by its kind («Aviso») is not on the page: not searched either.
  const suyo = [tituloDe({ a, tr }, tr.lang) ? tituloLimpio(tr) : '', ...tr.texto.map(sinMarcas)];
  const parejo = suyo.length === texto.length + 1;
  const [titulo, ...resto] = [tituloLimpio(a), ...texto].map((x, i) => ((parejo || i === 0) && iguales(x, suyo[i]) ? '' : x));
  return [a.n, a.p, titulo, a.lang, resto, 0, [tr.lang, suyo[0], suyo.slice(1)]];
}

let cache: Map<string, SearchYear> | null = null;

/** Every year with public text, by its key ("y-drafod-1913"). */
export function searchYears(): Map<string, SearchYear> {
  if (cache) return cache;
  cache = new Map();
  for (const c of prensaAbierta()) {
    for (const { year } of anosDe(c.id)) {
      const list = numeros(c.id)
        .filter((i) => i.fecha.year === year && isPublic(i))
        .map((i) => ({ numero: i.numero!, ...(i.cabecera ? { cab: i.cabecera } : {}), arts: piezas(textoDe(c.id, i.numero!)?.articulos ?? []).map(articulo) }))
        .filter((n) => n.arts.length > 0);
      if (list.length) cache.set(yearKey(c.id, year), { coleccion: c.id, year, numeros: list });
    }
  }
  return cache;
}

/** The years to search, oldest first, title by title. */
export function searchYearIndex(): SearchYearEntry[] {
  return [...searchYears().values()].map((y) => ({ coleccion: y.coleccion, year: y.year, n: y.numeros.length }));
}
