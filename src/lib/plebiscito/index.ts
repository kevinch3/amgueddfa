/**
 * «El plebiscito de 1902» (/plebiscito-1902/): its text is src/content/historia/plebiscito-1902.md, its lists
 * (steps, people, press by country, what is missing) src/data/plebiscito-1902.json, and its lines
 * src/data/plebiscito-1902-mapa.json, apart because that file has a licence of its own (ODbL). `validar` is what
 * the build asks of the three (docs/reglas.md).
 */
import datos from '../../data/plebiscito-1902.json';
import mapa from '../../data/plebiscito-1902-mapa.json';

export type Fuente = { texto: string; url: string };
/** What a step of the map can show. */
export const CAPAS = ['cumbres', 'divisoria', 'argentina', 'chile', 'disputa', 'laudo', 'reparto', 'hoy', 'valle', 'escuela'] as const;
export type Capa = (typeof CAPAS)[number];
export type Paso = { id: string; boton: string; cuando: string; titulo: string; texto: string; capas: Capa[]; fuentes: Fuente[] };
export type Pais = { pais: string; notas: (Fuente & { dice: string })[]; falta: string };
export type Datos = {
  pasos: Paso[];
  personas: { grupos: { titulo: string; gente: { nombre: string; texto: string }[] }[]; fuentes: Fuente[] };
  prensa: Pais[];
  falta: { que: string; dato: string }[];
  /** Words the page quotes from our own clippings; each must be in its issue, letter by letter. */
  citas: { texto: string; numero: string }[];
};

export type Punto = [number, number];
export const ESTADOS = ['documentado', 'interpolado'] as const;
export type Estado = (typeof ESTADOS)[number];
export type Linea = {
  nombre: string; origen_del_trazo: string; trazo: Punto[];
  tramos: { desde: number; hasta: number; estado: Estado; por: string }[];
  puntos: { nombre: string; lat?: number; lon?: number; fuente: string; coordenada: string; estado: Estado; nota?: string }[];
};
export const LINEAS = ['argentina', 'chile', 'laudo', 'hoy', 'divisoria'] as const;
export type Mapa = {
  licencia: { nombre: string; url: string; credito: string };
  marco: { oeste: number; sur: number; este: number; norte: number };
  fuentes: Record<string, { titulo: string; url: string }>;
  lineas: Record<(typeof LINEAS)[number], Linea>;
  lugares: { id: string; nombre: string; lat: number; lon: number }[];
  base: { tierra: Punto[][]; lagos: Record<string, Punto[][]>; rios: Record<string, Punto[][]> };
  recuadro: { tierra: Punto[][]; borde: Punto[][] };
};

export const DATOS = datos as Datos;
export const MAPA = mapa as unknown as Mapa;

/** Where the text gives way to something drawn: a line of its own, `[[mapa]]`. */
export const MARCAS = ['antes-despues', 'mapa', 'personas', 'prensa', 'falta'] as const;
export type Marca = (typeof MARCAS)[number];
export type Bloque = { marca: Marca } | { md: string; linea: number };
const MARCA = new RegExp(`^\\[\\[(${MARCAS.join('|')})\\]\\]\\s*$`);

/** The text cut at its marks; `linea` is how many lines of the body come before the piece. */
export function bloques(cuerpo: string): Bloque[] {
  const out: Bloque[] = [];
  let md: string[] = [], linea = 0;
  const cerrar = () => { if (md.some((l) => l.trim())) out.push({ md: md.join('\n'), linea }); md = []; };
  cuerpo.split('\n').forEach((l, i) => {
    const m = MARCA.exec(l);
    if (m) { cerrar(); out.push({ marca: m[1] as Marca }); linea = i + 1; } else md.push(l);
  });
  cerrar();
  return out;
}

const FUENTES = /^Fuentes?: .*\]\(/m;
/** These bring their own sources, or tell only what is missing. */
const CON_FUENTES = /^\[\[(mapa|personas|prensa|falta)\]\]/m;

/** The headings (## or ###) whose text names no source. The opening has no heading: what it says is told again, with sources, below. */
export function sinFuentes(cuerpo: string): string[] {
  const out: string[] = [];
  for (const seccion of cuerpo.split(/^(?=## )/m).filter((s) => s.startsWith('## '))) {
    const partes = seccion.split(/^(?=### )/m);
    for (const p of partes) {
      const [titulo, ...resto] = p.split('\n'), texto = resto.join('\n').trim();
      const presenta = p === partes[0] && partes.length > 1; // what comes before the first ### is sourced by its parts
      if (!presenta && !FUENTES.test(texto) && !CON_FUENTES.test(texto)) out.push(titulo.replace(/^#+ /, ''));
    }
  }
  return out;
}

/** Every address written in the text. */
export const enlaces = (cuerpo: string): string[] => [...cuerpo.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);

/** «prensa/recortes/1902-08-09» of an address in our press; null for any other. */
export const numeroDe = (u: string): string | null => /^\/prensa\/([\w-]+\/[\w-]+)\/$/.exec(u)?.[1] ?? null;

/** Pages of the site, other than the press, the article may link to. */
const PAGINAS = ['/contacto/'];

/**
 * What is wrong with the three files, in words. `numero` gives the printed text of a public issue of our press
 * («recortes/1902-08-09»), or null when there is none.
 */
export function validar(d: Datos, m: Mapa, cuerpo: string, numero: (n: string) => string | null): string[] {
  const mal: string[] = [];
  const enlace = (u: string, donde: string) => {
    const n = numeroDe(u);
    if (n ? numero(n) === null : !PAGINAS.includes(u) && !/^https:\/\/\S+$/.test(u)) mal.push(`${donde}: enlace sin destino: ${u}`);
  };
  const fuentes = (fs: Fuente[], donde: string) => {
    if (!fs.length) mal.push(`${donde}: sin fuentes`);
    for (const f of fs) { if (!f.texto.trim()) mal.push(`${donde}: fuente sin nombre`); enlace(f.url, donde); }
  };

  for (const t of sinFuentes(cuerpo)) mal.push(`«${t}»: sin fuentes`);
  for (const u of enlaces(cuerpo)) enlace(u, 'texto');
  const puestas = bloques(cuerpo).flatMap((b) => ('marca' in b ? [b.marca] : []));
  for (const x of MARCAS) if (puestas.filter((p) => p === x).length !== 1) mal.push(`texto: [[${x}]] tiene que estar una vez`);

  if (new Set(d.pasos.map((p) => p.id)).size !== d.pasos.length) mal.push('pasos: id repetido');
  if (!d.pasos.some((p) => p.id === SIN_JS)) mal.push(`pasos: falta «${SIN_JS}», el que se ve sin JavaScript`);
  for (const p of d.pasos) {
    fuentes(p.fuentes, `paso ${p.id}`);
    for (const c of p.capas) if (!CAPAS.includes(c)) mal.push(`paso ${p.id}: capa desconocida: ${c}`);
  }
  fuentes(d.personas.fuentes, 'personas');
  for (const p of d.prensa) {
    if (!p.notas.length && !p.falta) mal.push(`prensa ${p.pais}: sin notas, y no dice qué falta`);
    if (p.notas.length) fuentes(p.notas, `prensa ${p.pais}`);
  }
  const todo = [cuerpo, ...d.pasos.map((p) => p.texto), ...d.prensa.flatMap((p) => p.notas.map((n) => n.dice))].join('\n');
  for (const c of d.citas) {
    if (!todo.includes(c.texto)) mal.push(`cita que la página no usa: «${c.texto}»`);
    if (!numero(c.numero)?.includes(c.texto)) mal.push(`cita que no está en ${c.numero}: «${c.texto}»`);
  }

  if (!m.licencia?.url || !m.licencia.credito) mal.push('mapa: sin licencia');
  for (const id of LINEAS) {
    const l = m.lineas[id], donde = `línea ${id}`;
    if (!l) { mal.push(`${donde}: falta`); continue; }
    if (!l.origen_del_trazo) mal.push(`${donde}: no dice de dónde sale el trazo`);
    let hasta = 0;
    for (const t of l.tramos) {
      if (t.desde !== hasta || t.hasta <= t.desde) mal.push(`${donde}: los tramos no siguen uno al otro en ${t.desde}`);
      if (!ESTADOS.includes(t.estado) || !t.por) mal.push(`${donde}: tramo ${t.desde} sin estado o sin motivo`);
      hasta = t.hasta;
    }
    if (hasta !== l.trazo.length - 1) mal.push(`${donde}: hay trazo sin tramo desde ${hasta}`);
    for (const p of l.puntos) {
      if (!ESTADOS.includes(p.estado)) mal.push(`${donde}, ${p.nombre}: sin estado`);
      for (const f of [p.fuente, p.coordenada]) if (!m.fuentes[f]) mal.push(`${donde}, ${p.nombre}: fuente desconocida: ${f}`);
    }
  }
  const colonia = m.lugares[0];
  if (!colonia) mal.push('mapa: falta la colonia');
  else {
    const oeste = (['argentina', 'laudo'] as const).flatMap((id) => cruces(m.lineas[id]?.trazo ?? [], colonia.lat));
    const este = cruces(m.lineas.chile?.trazo ?? [], colonia.lat);
    if (!oeste.length || !este.length || Math.max(...oeste) >= colonia.lon || Math.min(...este) <= colonia.lon) mal.push('mapa: la colonia tiene que quedar entre los dos pedidos y al este del laudo');
  }
  return mal;
}

/** The longitudes where a line crosses a latitude. */
export function cruces(trazo: Punto[], lat: number): number[] {
  return trazo.slice(1).flatMap((b, i) => {
    const a = trazo[i];
    return (a[1] - lat) * (b[1] - lat) <= 0 && a[1] !== b[1] ? [a[0] + ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1])] : [];
  });
}

/** The step drawn before the script runs, and the only one without it. */
export const SIN_JS = 'laudo';
