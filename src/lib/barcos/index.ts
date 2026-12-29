/**
 * Barcos: how the Welsh crossed to Chubut (docs/superpowers/specs/2026-12-25-barcos-mimosa-design.md).
 * The texts, sources, fleet and voyages of src/data/barcos.json, their checks, and the map's geometry.
 */
import datos from '../../data/barcos.json';
import tierra from '../../data/barcos-tierra.json';

/** A source that opens: a page on the web, or an article of our press (`/prensa/…`). */
export interface Fuente { texto: string; url: string }
/** A printed book, cited by its page and without a link. */
export interface Libro { autor: string; titulo: string; editorial?: string; anio: number; pagina: string }
export type Referencia = Fuente | Libro;
/** A passage of our own press transcriptions: our Spanish and the original, word for word. */
export interface Cita { es: string; cy: string; prensa: string }
export interface Parte { id: string; boton?: string; titulo: string; adentro?: boolean; datos?: [string, string][]; parrafos: string[]; cita?: Cita; nota?: string; fuentes: Referencia[] }
export interface Barco { id: string; nombre: string; anio: number; tipo: string; largo: number | null; dibujo: 'velero' | 'goleta' | 'vesta' | 'orita'; ruta: string; tiempo: string | null; gente: string; fuentes: Referencia[] }
export interface Paso { lat: number; lon: number; cuando: string; titulo: string; texto: string; desconocido?: boolean }
/** `por`: points the drawn route passes through between steps. */
export interface Viaje { id: string; nombre: string; nota: string; fuentes: Referencia[]; pasos: Paso[]; por: [number, number][] }
/**
 * `cuenta` and `menores` are sentences with `{blanks}` that the page fills from the passenger list (`llenar`); `origen` says
 * how the places were counted, and `muertes` where the sources disagree on the births and deaths the page lists from that list.
 */
export interface Abordo { cuenta: string; menores: string; oficios: string; origen: string; comida: string[]; muertes: string; fuentes: Record<'gente' | 'origen' | 'comida' | 'precio' | 'muertes', Referencia[]> }
export interface Datos { partes: Parte[]; flota: Barco[]; viajes: Viaje[]; abordo: Abordo; falta: [string, string][] }

export const BARCOS = datos as unknown as Datos;
export const TIERRA: string = tierra.d;

export type Punto = [number, number];
/** The map's frame, in degrees: 82° W to 12° E, 60° N to 56° S. */
export const MARCO = { w: 94, h: 116 };
export const enMapa = (lat: number, lon: number): Punto => [lon + 82, 60 - lat];

export const esLibro = (r: Referencia): r is Libro => !('url' in r);
/** How a book is cited: «S. Wilkinson, Mimosa (Y Lolfa, 2015), p. 157». */
export const citar = (l: Libro): string => `${l.autor}, ${l.titulo} (${l.editorial ? `${l.editorial}, ` : ''}${l.anio}), ${/[-–,]/.test(l.pagina) ? 'pp.' : 'p.'} ${l.pagina}`;
/** The pages of a book: «157», «161–162», «12, 177–178». */
const PAGINA = /^\d+([–-]\d+)?(, \d+([–-]\d+)?)*$/;
/** A link needs its words and an address of `web`; a book its author, title, year and page. */
export function fuenteValida(r: Referencia, web = /^(https?:\/\/|\/prensa\/)/): boolean {
  if (!r || typeof r !== 'object') return false;
  if (esLibro(r)) return [r.autor, r.titulo].every((s) => typeof s === 'string' && !!s.trim()) && (r.editorial === undefined || (typeof r.editorial === 'string' && !!r.editorial.trim())) && PAGINA.test(r.pagina ?? '') && Number.isInteger(r.anio) && r.anio >= 1500 && r.anio <= 2100;
  return !!r.texto?.trim() && web.test(r.url ?? '');
}
/** Several lists of sources as one: each link once, and each book once with all its pages in order. */
export function juntar(...listas: Referencia[][]): Referencia[] {
  const links = new Map<string, Fuente>(), libros = new Map<string, Libro & { paginas: string[] }>();
  for (const r of listas.flat()) {
    if (!esLibro(r)) { if (!links.has(r.url)) links.set(r.url, r); continue; }
    const k = `${r.autor}|${r.titulo}|${r.anio}`, l = libros.get(k) ?? { ...r, paginas: [] };
    for (const p of r.pagina.split(',').map((x) => x.trim())) if (p && !l.paginas.includes(p)) l.paginas.push(p);
    libros.set(k, l);
  }
  return [...links.values(), ...[...libros.values()].map(({ paginas, ...l }) => ({ ...l, pagina: paginas.sort((a, b) => parseInt(a, 10) - parseInt(b, 10)).join(', ') }))];
}
/** A sentence with its `{blanks}` filled in. A blank without a value is a mistake in the data. */
export function llenar(texto: string, valores: Record<string, string | number>): string {
  return texto.replace(/\{(\w+)\}/g, (_, k: string) => { if (!(k in valores)) throw new Error(`«{${k}}» no tiene valor en: ${texto}`); return String(valores[k]); });
}
/** The blanks the page can fill in each sentence of `abordo`: figures of `cuentas` (tests-js/pasajeros.test.ts holds the two together). */
export const BLANCOS: Record<'cuenta' | 'menores', string[]> = { cuenta: ['nombres', 'lista_1894', 'esperaban', 'nacidos'], menores: ['embarcaron', 'menores', 'sin_edad'] };

/** The problems in the data; empty when it is valid. */
export function validar(d: Datos): string[] {
  const e: string[] = [];
  const fuentes = (donde: string, fs: Referencia[] | undefined) => {
    if (!fs?.length) e.push(`${donde}: sin fuentes`);
    for (const f of fs ?? []) if (!fuenteValida(f)) e.push(`${donde}: fuente inválida`);
  };
  const unicos = (que: string, ids: string[]) => { if (new Set(ids).size !== ids.length) e.push(`${que}: id repetido`); };
  unicos('partes', d.partes.map((p) => p.id)); unicos('flota', d.flota.map((b) => b.id)); unicos('viajes', d.viajes.map((v) => v.id));
  for (const p of d.partes) { fuentes(p.id, p.fuentes); if (!p.titulo || !p.parrafos.length) e.push(`${p.id}: sin texto`); if (p.cita && (!p.cita.es || !p.cita.cy || !p.cita.prensa)) e.push(`${p.id}: cita incompleta`); }
  for (const b of d.flota) { fuentes(b.id, b.fuentes); if (b.largo === null && b.dibujo !== 'goleta') e.push(`${b.id}: sin medidas, no se dibuja con trazo lleno`); }
  for (const v of d.viajes) {
    fuentes(`viaje ${v.id}`, v.fuentes);
    for (const p of v.pasos) { const [x, y] = enMapa(p.lat, p.lon); if (x < 0 || x > MARCO.w || y < 0 || y > MARCO.h) e.push(`viaje ${v.id}: ${p.titulo} fuera del mapa`); }
    if (v.pasos.some((p, i) => i > 0 && p.lat >= v.pasos[i - 1].lat)) e.push(`viaje ${v.id}: los pasos van de norte a sur`);
  }
  for (const k of Object.keys(BLANCOS) as (keyof typeof BLANCOS)[]) {
    const texto = d.abordo[k];
    if (!texto?.trim()) e.push(`a bordo: falta «${k}»`);
    for (const [, b] of (texto ?? '').matchAll(/\{(\w+)\}/g)) if (!BLANCOS[k].includes(b)) e.push(`a bordo: «${k}» pide {${b}}, que la página no sabe llenar`);
  }
  for (const k of ['oficios', 'origen', 'muertes'] as const) if (!d.abordo[k]?.trim()) e.push(`a bordo: falta «${k}»`);
  for (const [k, fs] of Object.entries(d.abordo.fuentes)) fuentes(`a bordo, ${k}`, fs);
  return e;
}

/** Every point of a route from north to south, and where each step falls in it. */
export function ruta(v: Viaje): { puntos: Punto[]; paso: number[] } {
  const todos = [...v.pasos.map((p, i) => ({ lat: p.lat, lon: p.lon, i })), ...v.por.map(([lat, lon]) => ({ lat, lon, i: -1 }))].sort((a, b) => b.lat - a.lat);
  return { puntos: todos.map((q) => enMapa(q.lat, q.lon)), paso: v.pasos.map((_, i) => todos.findIndex((q) => q.i === i)) };
}

/** A smooth path through points (Catmull-Rom as cubic Béziers). */
export function trazo(ps: Punto[]): string {
  const n = (x: number) => String(Math.round(x * 100) / 100);
  return ps.map((p, i) => {
    if (!i) return `M${n(p[0])} ${n(p[1])}`;
    const a = ps[i - 2] ?? ps[i - 1], b = ps[i - 1], d = ps[i + 1] ?? p;
    return `C${[b[0] + (p[0] - a[0]) / 6, b[1] + (p[1] - a[1]) / 6, p[0] - (d[0] - b[0]) / 6, p[1] - (d[1] - b[1]) / 6, p[0], p[1]].map(n).join(' ')}`;
  }).join('');
}

/** Which of `n` figures stand for one of the `k`, spread evenly. */
export const repartidos = (n: number, k: number): boolean[] => Array.from({ length: n }, (_, i) => Math.floor(((i + 1) * k) / n) > Math.floor((i * k) / n));
