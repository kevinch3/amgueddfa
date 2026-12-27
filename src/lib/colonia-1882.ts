/**
 * «La colonia en 1882, en números» (/prensa/colonia-1882/): the government's report for 1882, as Y Drych printed it.
 * The numbers are in src/data/colonia-1882.json (pairs are men, women); each one is in the clipping, word for word.
 */
import data from '../data/colonia-1882.json';

export const COLONIA = data;
/** The clipping that prints the report: its Spanish text and its Welsh one. */
export const RECORTE = { numero: '1883-04-26', es: 'a2', cy: 'a1' } as const;

const suma = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
export const personas = suma([data.hombres, data.mujeres]);
const gales = suma(data.nacidos.gales);
const colonia = suma(data.nacidos.colonia);
export const nacidos = { gales, colonia, otros: personas - gales - colonia };
export const edades = Object.entries(data.edades).map(([id, par]) => ({ id, n: suma(par) }));
export const enEdadEscolar = suma(Object.values(data.escuela));

/** How many figures stand for `n`, one for each `cada` (never none for something that was there). */
export const figuras = (n: number, cada: number): number => (n > 0 ? Math.max(1, Math.round(n / cada)) : 0);
/** Lengths of a list of bars, in percent of the longest. */
export function largos(ns: number[]): number[] {
  const mayor = Math.max(...ns);
  return ns.map((n) => Math.round((1000 * n) / mayor) / 10);
}
