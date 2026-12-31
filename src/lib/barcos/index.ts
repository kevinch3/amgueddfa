/**
 * Barcos: how the Welsh crossed to Chubut (docs/superpowers/specs/2026-12-29-barcos-por-barco-design.md).
 * The ships of src/data/barcos.json with their chapters, their checks, and the map's geometry.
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
/** What a chapter does not know yet, and what would answer it. */
export interface Hueco { titulo: string; texto: string }
/**
 * A card of a chapter. `resumen` is always in sight; the rest is folded: `parrafos`, the quotation, `despues`, the note.
 * `parte`: the part of the ship's model it tells about, with the word of its button (`boton`).
 */
export interface Ficha { id: string; parte?: string; boton?: string; titulo: string; resumen: string; parrafos: string[]; cita?: Cita; despues?: string[]; nota?: string; fuentes: Referencia[] }
/** `por`: points the route passes before this step, on a voyage with `orden`. */
export interface Paso { lat: number; lon: number; cuando: string; titulo: string; parrafos: string[]; versiones?: Versiones; por?: [number, number][] }
/**
 * `por`: points the drawn route passes through between steps, put in their place by latitude. `orden: 'ruta'`: a ship that at some
 * point goes north (she turned back, or went up the Plate): the steps are drawn in the order of the list, each with its own `por`.
 */
export interface Viaje { intro: string; orden?: 'ruta'; por: [number, number][]; pasos: Paso[]; fuentes: Referencia[] }
/** Someone of a ship without a list of names. `quien`: the name, or who it was when no source gives one. */
export interface Alguien { quien: string; detalle?: string; texto: string }
/** `lista`: `pasajeros` (the Mimosa's people, barcos-pasajeros.json) or the id of a list of barcos-listas.json. */
export interface Familias { lista?: string; parrafos?: string[]; cuentas?: { titulo: string; intro: string; filas: [string, string][] }; origen?: string; nota?: string; nacieron?: Alguien[]; falta?: Hueco; fuentes?: Referencia[] }
/** `versiones`: where the sources tell it differently, folded. */
export interface Versiones { titulo: string; parrafos: string[] }
/** `grupos`: how the deaths of the list of people are gathered, by the places of `eventos`. */
export interface Murieron { parrafos?: string[]; versiones?: Versiones; grupos?: { titulo: string; lugares: string[] }[]; personas?: Alguien[]; falta?: Hueco; fuentes?: Referencia[] }
/** `goleta` and `vapor`: any schooner or steamer, in a dashed outline, for a ship whose sizes we do not have. */
export type Dibujo = 'velero' | 'goleta' | 'vapor' | 'vesta' | 'orita';
/** What a card of the index needs. With `viaje` (and then every chapter) the ship has a page of its own: `Nave`. */
export interface Barco {
  id: string; nombre: string; anio: number; tipo?: string; largo?: number | null; ancho?: number; dibujo?: Dibujo; modelo?: string;
  ruta?: string; tiempo?: string | null; gente?: string; resumen?: string; descripcion?: string; hay?: string; presentacion?: string[]; falta?: string[];
  /** Of a ship without a page. A page gives its sources chapter by chapter. */
  fuentes?: Referencia[];
  /**
   * `imagen`: what the picture of the model shows, in words. `vistas`: what is said under the 3D view when she is seen from the
   * side (`costado`, a view with its button only if it is here) or cut open (`abierto`).
   */
  barco?: { parrafos: string[]; imagen?: string; vistas?: { costado?: string; abierto?: string }; pie: string; seguridad?: [string, string][]; fichas?: Ficha[]; fuentes: Referencia[] };
  vida?: { fichas?: Ficha[]; falta?: Hueco };
  viaje?: Viaje; familias?: Familias; murieron?: Murieron;
}
/** A ship with a page. */
export type Nave = Barco & Required<Pick<Barco, 'resumen' | 'descripcion' | 'hay' | 'falta' | 'barco' | 'vida' | 'viaje' | 'familias' | 'murieron' | 'tipo' | 'dibujo'>>;
/** The words every page shares: `mapa` goes under each map, `pregunta` closes a ship's page (`{nombre}`: the ship) and `pregunta_otros` the index. */
export interface Datos { indice: { resumen: string; descripcion: string; escala: string; otros: string; mapa: string; pregunta: string; pregunta_otros: string }; barcos: Barco[] }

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
/** The same for every sentence of a ship, or of any piece of the data. */
export function completar<T>(x: T, valores: Record<string, string | number>): T {
  if (typeof x === 'string') return llenar(x, valores) as T;
  if (Array.isArray(x)) return x.map((y) => completar(y, valores)) as T;
  return x && typeof x === 'object' ? (Object.fromEntries(Object.entries(x).map(([k, y]) => [k, completar(y, valores)])) as T) : x;
}
/** Every text inside a piece of the data, addresses left out. */
export function cadenas(x: unknown): string[] {
  if (typeof x === 'string') return [x];
  return x && typeof x === 'object' ? Object.entries(x).flatMap(([k, y]) => (k === 'url' ? [] : cadenas(y))) : [];
}
/** The blanks a sentence may leave, by the list of the ship: figures of `cuentas` (tests-js/pasajeros.test.ts holds the two together), or how many names a newspaper list has. */
export const blancosDe = (b: Barco): string[] => (b.familias?.lista === 'pasajeros' ? ['nombres', 'lista_1894', 'esperaban', 'nacidos', 'embarcaron', 'menores', 'sin_edad'] : b.familias?.lista ? ['nombres'] : []);

/** The chapters of a ship's page, always these and in this order: the anchor, its heading and its word in the bar. */
export const CAPITULOS = [
  { id: 'barco', titulo: 'Cómo era el barco', corto: 'El barco' },
  { id: 'vida', titulo: 'Cómo vivían a bordo', corto: 'A bordo' },
  { id: 'mar', titulo: 'Cómo fue el mar', corto: 'El mar' },
  { id: 'familias', titulo: 'Las familias', corto: 'Las familias' },
  { id: 'murieron', titulo: 'Los que murieron', corto: 'Los que murieron' },
  { id: 'falta', titulo: 'Qué falta saber', corto: 'Qué falta saber' },
] as const;
export type Capitulo = (typeof CAPITULOS)[number]['id'];
/** Addresses under /barcos/ that are not ships. */
export const RESERVADOS = ['pasajeros', 'pasajeros-1874-1875'];
/** The ships with a page, in the order of the data. */
export const naves = (d: Datos): Nave[] => d.barcos.filter((b) => b.viaje) as Nave[];

const deFicha = (f: Ficha) => [f.resumen, ...f.parrafos, ...(f.cita ? [f.cita.es] : []), ...(f.despues ?? []), ...(f.nota ? [f.nota] : [])];
const deHueco = (h?: Hueco) => (h ? [h.titulo, h.texto] : []);
const deVersiones = (v?: Versiones) => (v ? [v.titulo, ...v.parrafos] : []);
const deAlguien = (a: Alguien) => [a.quien, ...(a.detalle ? [a.detalle] : []), a.texto];
/** The sentences each chapter of a ship tells, in the order they are read. */
export function textos(b: Barco): Record<Capitulo, string[]> {
  return {
    barco: b.barco ? [...b.barco.parrafos, b.barco.pie, ...(b.barco.seguridad ?? []).map(([, x]) => x), ...(b.barco.fichas ?? []).flatMap(deFicha)] : [],
    vida: [...(b.vida?.fichas ?? []).flatMap(deFicha), ...deHueco(b.vida?.falta)],
    mar: b.viaje ? [b.viaje.intro, ...b.viaje.pasos.flatMap((p) => [...p.parrafos, ...deVersiones(p.versiones)])] : [],
    familias: [...(b.familias?.parrafos ?? []), ...(b.familias?.cuentas ? [b.familias.cuentas.intro, ...b.familias.cuentas.filas.flat()] : []), ...[b.familias?.origen, b.familias?.nota].filter((x) => x !== undefined), ...(b.familias?.nacieron ?? []).flatMap(deAlguien), ...deHueco(b.familias?.falta)],
    murieron: [...(b.murieron?.parrafos ?? []), ...deVersiones(b.murieron?.versiones), ...(b.murieron?.personas ?? []).flatMap(deAlguien), ...deHueco(b.murieron?.falta)],
    falta: b.falta ?? [],
  };
}
/** Of those, the ones in sight before any fold is opened. */
export function aLaVista(b: Barco): Record<Capitulo, string[]> {
  const fichas = (fs?: Ficha[]) => (fs ?? []).map((f) => f.resumen);
  return {
    barco: b.barco ? [...b.barco.parrafos, b.barco.pie, ...fichas(b.barco.fichas)] : [],
    vida: [...fichas(b.vida?.fichas), ...deHueco(b.vida?.falta)],
    mar: b.viaje ? [b.viaje.intro, ...b.viaje.pasos.flatMap((p) => p.parrafos)] : [],
    familias: [...(b.familias?.parrafos ?? []), ...deHueco(b.familias?.falta), ...(b.familias?.nacieron ?? []).flatMap(deAlguien)],
    murieron: [...(b.murieron?.parrafos ?? []), ...deHueco(b.murieron?.falta), ...(b.murieron?.personas ?? []).flatMap(deAlguien)],
    falta: b.falta ?? [],
  };
}
/** The sentences told more than once in these texts. Short ones (a date, «No dice dónde») may come back. */
export function repetidas(ts: string[]): string[] {
  const vistas = new Set<string>(), dos = new Set<string>();
  for (const o of ts.flatMap((x) => x.split(/(?<=[.:;?!»])\s+/)).map((x) => x.trim().replace(/[.:;]$/, ''))) if (o.length >= 28) (vistas.has(o) ? dos : vistas).add(o);
  return [...dos];
}
/** Who a visitor cannot know: each chapter names them in full the first time. */
export const EN_PLENO: Record<string, string> = { Wilkinson: 'Susan Wilkinson', Matthews: 'Abraham Matthews', MacDonald: 'Elvey MacDonald' };
/** The surnames a run of texts uses before giving the whole name. */
export const sinPresentar = (ts: string[]): string[] => Object.entries(EN_PLENO).filter(([corto, pleno]) => { const x = ts.join(' '), i = x.indexOf(corto); return i >= 0 && !x.slice(0, i + corto.length).endsWith(pleno); }).map(([corto]) => corto);

/** The problems in the data; empty when it is valid. What needs the lists of people or the models is in `cruces.ts`. */
export function validar(d: Datos): string[] {
  const e: string[] = [];
  const ids = d.barcos.map((b) => b.id);
  if (new Set(ids).size !== ids.length) e.push('barcos: id repetido');
  if (['resumen', 'descripcion', 'escala', 'otros', 'mapa', 'pregunta', 'pregunta_otros'].some((k) => !d.indice[k as keyof Datos['indice']]?.trim())) e.push('índice: falta un texto');
  for (const b of d.barcos) {
    const fuentes = (donde: string, fs: Referencia[] | undefined) => {
      if (!fs?.length) e.push(`${donde}: sin fuentes`);
      for (const f of fs ?? []) if (!fuenteValida(f)) e.push(`${donde}: fuente inválida`);
    };
    if (RESERVADOS.includes(b.id) || !/^[a-z0-9-]+$/.test(b.id)) e.push(`${b.id}: no puede ser una dirección`);
    if (b.dibujo && !['goleta', 'vapor'].includes(b.dibujo) && !b.largo) e.push(`${b.id}: sin medidas, no se dibuja con trazo lleno`);
    if (b.dibujo === 'vapor' && b.largo) e.push(`${b.id}: «vapor» es para los que no tienen medidas`);
    const saben = blancosDe(b);
    for (const [k, x] of Object.entries(b)) for (const h of new Set(cadenas(x).flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((q) => q[1])))) if (!saben.includes(h)) e.push(`${b.id}, ${k}: pide {${h}}, que la página no sabe llenar`);
    if (!b.viaje) {
      fuentes(b.id, b.fuentes);
      if (!b.resumen && !(b.tipo && b.ruta && b.gente)) e.push(`${b.id}: sin texto`);
      continue;
    }
    // a ship with a voyage has a page, and a page has every chapter
    for (const k of ['resumen', 'descripcion', 'hay', 'tipo', 'dibujo'] as const) if (!b[k]?.trim()) e.push(`${b.id}: falta «${k}»`);
    for (const k of ['barco', 'vida', 'familias', 'murieron'] as const) if (!b[k]) e.push(`${b.id}: falta el capítulo «${k}»`);
    if (!b.falta?.length) e.push(`${b.id}: falta el capítulo «falta»`);
    if (b.fuentes) e.push(`${b.id}: las fuentes van en su capítulo, donde se ven`);
    const { barco, vida, viaje, familias, murieron } = b;
    if (barco) { fuentes(`${b.id}, barco`, barco.fuentes); if (!barco.pie?.trim()) e.push(`${b.id}, barco: el dibujo va con su pie`); if (Boolean(b.modelo) !== Boolean(barco.imagen?.trim())) e.push(`${b.id}, barco: la imagen del modelo va con sus palabras`); if (barco.vistas && !b.modelo) e.push(`${b.id}, barco: habla de vistas de un modelo que no tiene`); }
    if (vida && !vida.fichas?.length && !vida.falta) e.push(`${b.id}, vida: ni texto ni qué falta`);
    if (familias) {
      if (!familias.parrafos?.length && !familias.falta) e.push(`${b.id}, familias: ni texto ni qué falta`);
      if (familias.parrafos?.length || familias.nacieron?.length) fuentes(`${b.id}, familias`, familias.fuentes);
    }
    if (murieron) {
      if (!murieron.parrafos?.length && !murieron.personas?.length && !murieron.falta) e.push(`${b.id}, murieron: ni texto ni qué falta`);
      if (murieron.parrafos?.length || murieron.personas?.length) fuentes(`${b.id}, murieron`, murieron.fuentes);
    }
    for (const [k, h] of [['vida', vida?.falta], ['familias', familias?.falta], ['murieron', murieron?.falta]] as const) if (h && (!h.titulo?.trim() || !h.texto?.trim())) e.push(`${b.id}, ${k}: lo que falta va con lo que lo diría`);
    const fichas = [...(barco?.fichas ?? []), ...(vida?.fichas ?? [])], anclas = [...fichas.map((f) => f.id), ...CAPITULOS.map((c) => c.id), 'mapa', ...viaje.pasos.map((_, i) => `paso-${i + 1}`)];
    if (new Set(anclas).size !== anclas.length) e.push(`${b.id}: dos fichas con la misma ancla`);
    for (const f of fichas) {
      fuentes(`${b.id}, ${f.id}`, f.fuentes);
      if (!f.titulo?.trim() || !f.resumen?.trim()) e.push(`${b.id}, ${f.id}: sin texto`);
      if (!f.parrafos.length && !f.cita && !f.despues?.length) e.push(`${b.id}, ${f.id}: se abre y no dice nada más`);
      if (f.cita && (!f.cita.es || !f.cita.cy || !f.cita.prensa)) e.push(`${b.id}, ${f.id}: cita incompleta`);
      if (Boolean(f.parte) !== Boolean(f.boton)) e.push(`${b.id}, ${f.id}: una parte del barco va con su botón`);
      if (f.parte && !b.modelo) e.push(`${b.id}, ${f.id}: nombra una parte y el barco no tiene modelo`);
    }
    fuentes(`${b.id}, viaje`, viaje.fuentes);
    if (!viaje.intro?.trim() || viaje.pasos.length < 2) e.push(`${b.id}, viaje: va con su presentación y dos pasos por lo menos`);
    for (const p of viaje.pasos) { const [x, y] = enMapa(p.lat, p.lon); if (x < 0 || x > MARCO.w || y < 0 || y > MARCO.h) e.push(`${b.id}, viaje: ${p.titulo} fuera del mapa`); if (!p.parrafos.length || !p.titulo?.trim() || !p.cuando?.trim()) e.push(`${b.id}, viaje: ${p.titulo} sin texto`); }
    const sube = viaje.pasos.some((p, i) => i > 0 && p.lat >= viaje.pasos[i - 1].lat);
    if (sube && !viaje.orden) e.push(`${b.id}, viaje: los pasos van de norte a sur`);
    if (!sube && viaje.orden && viaje.pasos.length > 1) e.push(`${b.id}, viaje: dice «orden» y va siempre de norte a sur`);
    if (viaje.orden ? viaje.por.length : viaje.pasos.some((p) => p.por)) e.push(`${b.id}, viaje: los puntos intermedios van en «por» del viaje, o en cada paso si dice «orden»`);
    const caps = textos(b), visto = aLaVista(b);
    for (const [cap, ts] of Object.entries(caps)) {
      // in what is in sight, and again with the folds open
      for (const x of new Set([...sinPresentar(visto[cap as Capitulo]), ...sinPresentar(ts)])) e.push(`${b.id}, ${cap}: la primera vez va «${EN_PLENO[x]}»`);
    }
    for (const [corto, pleno] of Object.entries(EN_PLENO)) if (Object.values(caps).filter((ts) => ts.join(' ').includes(corto)).length > 1 && !b.presentacion?.join(' ').includes(pleno)) e.push(`${b.id}: «presentacion» no dice quién es ${pleno}, y vuelve en varios capítulos`);
    for (const x of repetidas([...(b.presentacion ?? []), ...Object.values(caps).flat()])) e.push(`${b.id}: dice dos veces «${x}»`);
    if (!b.modelo && /\b3\s?D\b|tres dimensiones|tridimensional/i.test(cadenas(b).join(' '))) e.push(`${b.id}: habla de una vista en 3D que no tiene`);
  }
  return e;
}

/** Every point of a route, from north to south or in the order of the list (`orden`), and where each step falls in it. */
export function ruta(v: Pick<Viaje, 'pasos' | 'por' | 'orden'>): { puntos: Punto[]; paso: number[] } {
  const suelto = ([lat, lon]: [number, number]) => ({ lat, lon, i: -1 }), pasos = v.pasos.map((p, i) => ({ lat: p.lat, lon: p.lon, i }));
  const todos = v.orden ? pasos.flatMap((q) => [...(v.pasos[q.i].por ?? []).map(suelto), q]) : [...pasos, ...v.por.map(suelto)].sort((a, b) => b.lat - a.lat);
  return { puntos: todos.map((q) => enMapa(q.lat, q.lon)), paso: v.pasos.map((_, i) => todos.findIndex((q) => q.i === i)) };
}

/** A smooth path through points (Catmull-Rom as cubic Béziers): one curve for each point after the first. */
export function trazo(ps: Punto[]): string {
  const n = (x: number) => String(Math.round(x * 100) / 100);
  return ps.map((p, i) => {
    if (!i) return `M${n(p[0])} ${n(p[1])}`;
    const a = ps[i - 2] ?? ps[i - 1], b = ps[i - 1], d = ps[i + 1] ?? p;
    return `C${[b[0] + (p[0] - a[0]) / 6, b[1] + (p[1] - a[1]) / 6, p[0] - (d[0] - b[0]) / 6, p[1] - (d[1] - b[1]) / 6, p[0], p[1]].map(n).join(' ')}`;
  }).join('');
}
/** A map label: the steps it names (from 1), its words, and its box in the map's units. */
export interface Etiqueta { pasos: number[]; texto: string; x: number; y: number; w: number }
export const ALTO_ETIQUETA = 4.7;
/** Where the map writes «Chubut» (MapaViaje.astro): no number goes over it when there is room elsewhere. */
export const CHUBUT = { x: 9, y: 98.5, w: 11.5, alto: 3.2 };
/** The numbers of the steps beside their points. Steps too close to tell apart share one («10 a 12»), and no label covers a point or another label when there is room. */
export function etiquetas(ps: Punto[], x0 = 0, x1 = MARCO.w): Etiqueta[] {
  const cerca = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]) < ALTO_ETIQUETA;
  const grupos: number[][] = [];
  ps.forEach((p, i) => { const g = grupos.at(-1); if (g && cerca(ps[i - 1], p)) g.push(i); else grupos.push([i]); });
  const hechas: Etiqueta[] = [];
  for (const g of grupos) {
    const a = g[0] + 1, z = g.at(-1)! + 1, texto = a === z ? String(a) : `${a} ${z === a + 1 ? 'y' : 'a'} ${z}`;
    const w = Math.max(4.7, 1.75 * texto.length + 2.4), cx = g.map((i) => ps[i][0]), medio = g.reduce((n, i) => n + ps[i][1], 0) / g.length;
    const candidatas = [0, -3, 3, -5.5, 5.5].flatMap((dy) => [Math.max(...cx) + 3.1, Math.min(...cx) - 3.1 - w].map((x) => ({ x, y: medio + dy - ALTO_ETIQUETA / 2 })));
    const costo = ({ x, y }: { x: number; y: number }) =>
      (x < x0 + 0.5 || x + w > x1 - 0.5 ? 100 : 0) +
      (x < CHUBUT.x + CHUBUT.w && x + w > CHUBUT.x && y < CHUBUT.y + 0.6 && y + ALTO_ETIQUETA > CHUBUT.y - CHUBUT.alto ? 15 : 0) +
      ps.filter(([px, py]) => px > x - 1.6 && px < x + w + 1.6 && py > y - 1.6 && py < y + ALTO_ETIQUETA + 1.6).length * 10 +
      hechas.filter((h) => x < h.x + h.w + 0.5 && x + w > h.x - 0.5 && y < h.y + ALTO_ETIQUETA + 0.5 && y + ALTO_ETIQUETA > h.y - 0.5).length * 20;
    const mejor = candidatas.reduce((m, c) => (costo(c) < costo(m) ? c : m));
    hechas.push({ pasos: g.map((i) => i + 1), texto, w, ...mejor });
  }
  return hechas;
}

/** «Velero, 43 metros. De Liverpool a Golfo Nuevo, 61 días. 153 personas.» */
export function enUnaLinea(b: Barco): string {
  const may = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!b.tipo || !b.ruta) return b.resumen ?? '';
  return `${may(b.tipo)}${b.largo ? `, ${Math.round(b.largo)} metros` : ''}. De ${b.ruta}${b.tiempo ? `, ${b.tiempo}` : ''}.${b.gente ? ` ${may(b.gente)}.` : ''}`;
}
