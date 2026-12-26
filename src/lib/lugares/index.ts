/**
 * The places of Lugares: every Welsh chapel, cemetery and well-known site of the circuit, read from
 * src/data/lugares.json. Unlisted for now: the pages are noindex, outside the sitemap, llms.txt,
 * site search and the navigation, and are shared by link until real data arrives
 * (docs/decisiones.md, 2026-12-14). Design: docs/superpowers/specs/2026-12-14-lugares-mapa-design.md.
 */
import datos from '../../data/lugares.json';
import { bajoRecuadro, dentro, dibujar } from './mapa';

export type Tipo = 'capilla' | 'cementerio' | 'sitio';
export type Zona = 'valle' | 'madryn' | 'cordillera' | 'meseta';
export type Precision = 'osm' | 'wikidata' | 'aproximada';

export interface Fuente {
  texto: string;
  url: string;
}

export interface Lugar {
  /** URL-safe id; the list row is #l-<slug>. */
  slug: string;
  nombre: string;
  /** Town or rural area. */
  donde: string;
  tipo: Tipo;
  /** A well-known place: larger marker with its name always shown. */
  destacado: boolean;
  lat: number;
  lon: number;
  precision: Precision;
  /** Where the position comes from, e.g. an OSM object ("w459834387"). */
  fuente_posicion: string;
  /** Which frame of the map draws it. */
  zona: Zona;
  /** Nudge in map pixels, for places that would overlap. */
  desplazamiento?: [number, number];
  anio?: number;
  congregacion?: string;
  /** A few sentences in our own Spanish. The first says what the place is: it opens the page's description. */
  resumen: string;
  fuentes: Fuente[];
  /** Slug of the 3D page that shows this place (/lugares/<vista3d>/). */
  vista3d?: string;
  /** Linked places (a chapel and its cemetery). */
  relacionado?: string[];
  /** A page of another section that tells more of the same story (site path). */
  ver_tambien?: { texto: string; ruta: string };
}

const TIPOS: Tipo[] = ['capilla', 'cementerio', 'sitio'];
const ZONAS: Zona[] = ['valle', 'madryn', 'cordillera', 'meseta'];
const PRECISIONES: Precision[] = ['osm', 'wikidata', 'aproximada'];

/** The problems in a list of places; empty when it is valid. */
export function validar(lugares: Lugar[]): string[] {
  const errores: string[] = [];
  const slugs = new Set<string>();
  for (const l of lugares) {
    if (slugs.has(l.slug)) errores.push(`${l.slug}: slug repetido`);
    slugs.add(l.slug);
  }
  for (const l of lugares) {
    const s = l.slug;
    if (!/^[a-z0-9-]+$/.test(s)) errores.push(`${s}: slug inválido`);
    for (const k of ['nombre', 'donde', 'resumen', 'fuente_posicion'] as const) if (!l[k]?.trim()) errores.push(`${s}: falta ${k}`);
    if (!TIPOS.includes(l.tipo)) errores.push(`${s}: tipo inválido`);
    if (!PRECISIONES.includes(l.precision)) errores.push(`${s}: precision inválida`);
    if (!ZONAS.includes(l.zona)) errores.push(`${s}: zona inválida`);
    else if (!dentro(l.zona, l.lon, l.lat)) errores.push(`${s}: posición fuera de su zona (${l.zona})`);
    else if (l.zona === 'valle' && bajoRecuadro(...dibujar('valle', l.lon, l.lat))) errores.push(`${s}: queda bajo un recuadro del mapa`);
    if (!l.fuentes?.length) errores.push(`${s}: sin fuentes`);
    for (const f of l.fuentes ?? []) if (!f.texto?.trim() || !/^(https:\/\/|\/prensa\/)/.test(f.url ?? '')) errores.push(`${s}: fuente sin url`);
    for (const r of l.relacionado ?? []) if (!slugs.has(r)) errores.push(`${s}: relacionado desconocido (${r})`);
  }
  return errores;
}

export const LUGARES = datos as Lugar[];
{
  const errores = validar(LUGARES);
  if (errores.length) throw new Error(`src/data/lugares.json:\n${errores.join('\n')}`);
}

/** The 3D pages: each distinct vista3d slug. */
export const VISTAS: string[] = [...new Set(LUGARES.flatMap((l) => (l.vista3d ? [l.vista3d] : [])))];
