/**
 * The search files of the press, one per year of each open title
 * (/prensa/datos/texto/<coleccion>-<year>.json) and their index. Build time only.
 */
import { numeros } from './catalog';
import { anosDe, prensaAbierta, textoDe, titular } from './prensa';
import { yearKey, type SearchYear, type SearchYearEntry } from './prensa-search';
import { isPublic } from './visibilidad';

let cache: Map<string, SearchYear> | null = null;

/** Every year with public text, by its key ("y-drafod-1913"). */
export function searchYears(): Map<string, SearchYear> {
  if (cache) return cache;
  cache = new Map();
  for (const c of prensaAbierta()) {
    for (const { year } of anosDe(c.id)) {
      const list = numeros(c.id)
        .filter((i) => i.fecha.year === year && isPublic(i))
        .map((i) => ({ numero: i.numero!, arts: (textoDe(c.id, i.numero!)?.articulos ?? []).map((a) => [a.n, a.p, titular(a.titulo) || a.titulo, a.lang, a.texto] as [number, number, string, string, string[]]) }))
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
