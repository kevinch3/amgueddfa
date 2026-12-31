/**
 * «Historias que cuentan los diarios»: the pages the museum made from its newspapers, listed in
 * src/data/historias.json. The press front page shows a few; the rest wait in /prensa/historias/,
 * a page that is built only when there is something more to list.
 */
import datos from '../data/historias.json';
import { leible, personas } from './cartas';
import { numeros } from './catalog';
import { RECORTE } from './colonia-1882';
import { isPublic } from './visibilidad';

export interface Historia {
  id: string;
  /** One of the museum's own pages, given to url(). */
  url: string;
  /** Keys of src/i18n. */
  titulo: string;
  texto: string;
  /** What fills the text's {placeholders}. */
  vars?: Record<string, number>;
  /** Its page is in Spanish only: the other languages say so. */
  solo_castellano?: boolean;
}

export const HISTORIAS = datos.historias as Historia[];

/** The front page never shows more: it stays the same length with thirty stories. */
export const EN_PORTADA = 3;
export const enPortada = (lista: Historia[]): Historia[] => lista.slice(0, EN_PORTADA);
/** Whether /prensa/historias/ exists, and with it the link «Ver todas las historias». */
export const hayLista = (lista: Historia[]): boolean => lista.length > EN_PORTADA;

/** The stories whose newspapers are here, with the numbers their texts give. */
export function historias(): Historia[] {
  const cartas = personas().flatMap((p) => p.lista);
  const anos = cartas.map((c) => c.ano);
  return HISTORIAS.flatMap((h) => {
    if (h.id === 'cartas') return cartas.some(leible) ? [{ ...h, vars: { total: cartas.length, desde: Math.min(...anos), hasta: Math.max(...anos) } }] : [];
    if (h.id === 'colonia-1882') return numeros('recortes').some((i) => i.numero === RECORTE.numero && isPublic(i)) ? [h] : [];
    return [h];
  });
}
