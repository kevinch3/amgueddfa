/**
 * Barcos: how the Welsh crossed to Chubut (docs/superpowers/specs/2026-12-25-barcos-mimosa-design.md).
 * The texts, sources, fleet and voyages of src/data/barcos.json, their checks, and the map's geometry.
 */
import datos from '../../data/barcos.json';
import tierra from '../../data/barcos-tierra.json';

export interface Fuente { texto: string; url: string }
/** A passage of our own press transcriptions: our Spanish and the original, word for word. */
export interface Cita { es: string; cy: string; prensa: string }
export interface Parte { id: string; boton?: string; titulo: string; adentro?: boolean; datos?: [string, string][]; parrafos: string[]; cita?: Cita; nota?: string; fuentes: Fuente[] }
export interface Barco { id: string; nombre: string; anio: number; tipo: string; largo: number | null; dibujo: 'velero' | 'goleta' | 'vesta' | 'orita'; ruta: string; tiempo: string | null; gente: string; fuentes: Fuente[] }
export interface Paso { lat: number; lon: number; cuando: string; titulo: string; texto: string; desconocido?: boolean }
/** `por`: points the drawn route passes through between steps. */
export interface Viaje { id: string; nombre: string; nota: string; fuentes: Fuente[]; pasos: Paso[]; por: [number, number][] }
export interface Datos { partes: Parte[]; flota: Barco[]; viajes: Viaje[]; abordo: { personas: number; menores_de_13: number; oficios: string; origen: [string, number][]; comida: string[]; fuentes: Record<'gente' | 'origen' | 'comida' | 'precio', Fuente[]> }; falta: [string, string][] }

export const BARCOS = datos as unknown as Datos;
export const TIERRA: string = tierra.d;

export type Punto = [number, number];
/** The map's frame, in degrees: 82° W to 12° E, 60° N to 56° S. */
export const MARCO = { w: 94, h: 116 };
export const enMapa = (lat: number, lon: number): Punto => [lon + 82, 60 - lat];

/** The problems in the data; empty when it is valid. */
export function validar(d: Datos): string[] {
  const e: string[] = [];
  const fuentes = (donde: string, fs: Fuente[] | undefined) => {
    if (!fs?.length) e.push(`${donde}: sin fuentes`);
    for (const f of fs ?? []) if (!f.texto?.trim() || !/^(https?:\/\/|\/prensa\/)/.test(f.url ?? '')) e.push(`${donde}: fuente inválida`);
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
  if (d.abordo.menores_de_13 > d.abordo.personas) e.push('a bordo: más chicos que personas');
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
