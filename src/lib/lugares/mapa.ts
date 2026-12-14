/**
 * The Lugares map: a plain equirectangular drawing of the lower Chubut valley, with inset boxes
 * for the places outside it (Puerto Madryn, the Cordillera, the meseta). Pure, so it can be tested.
 */
import type { Zona } from './index';
export type { Zona };

export interface Marco {
  /** West and east edges (degrees). */
  lon0: number;
  lon1: number;
  /** North (top) and south edges (degrees). */
  lat0: number;
  lat1: number;
  /** Where the box's top-left corner sits in the SVG, and its width (px). */
  x: number;
  y: number;
  ancho: number;
}

export const ANCHO = 640;

export const MARCOS: Record<Zona, Marco> = {
  valle: { lon0: -65.97, lon1: -65.0, lat0: -43.08, lat1: -43.43, x: 0, y: 0, ancho: ANCHO },
  cordillera: { lon0: -71.6, lon1: -71.28, lat0: -42.89, lat1: -43.22, x: 8, y: 8, ancho: 120 },
  meseta: { lon0: -67.36, lon1: -67.26, lat0: -43.7, lat1: -43.77, x: 136, y: 8, ancho: 70 },
  madryn: { lon0: -65.05, lon1: -64.99, lat0: -42.755, lat1: -42.79, x: 502, y: 8, ancho: 130 },
};

const cosMedio = (m: Marco) => Math.cos((Math.abs(m.lat0 + m.lat1) / 2) * (Math.PI / 180));
/** Pixels per degree of latitude in a frame. */
const escala = (m: Marco) => m.ancho / ((m.lon1 - m.lon0) * cosMedio(m));

/** lon/lat → SVG [x, y] in the given zone's frame. */
export function proyectar(zona: Zona, lon: number, lat: number): [number, number] {
  const m = MARCOS[zona];
  const k = escala(m);
  return [m.x + (lon - m.lon0) * cosMedio(m) * k, m.y + (m.lat0 - lat) * k];
}

/** Height (px) of a frame's box. */
export const altoDe = (zona: Zona) => (MARCOS[zona].lat0 - MARCOS[zona].lat1) * escala(MARCOS[zona]);

export const ALTO = Math.round(altoDe('valle'));

/** Whether a position falls inside a zone's box. */
export const dentro = (zona: Zona, lon: number, lat: number) => {
  const m = MARCOS[zona];
  return lon >= m.lon0 && lon <= m.lon1 && lat <= m.lat0 && lat >= m.lat1;
};

/** Px above each inset's frame for its title. */
export const TITULO = 14;

/** The box a zone is drawn in (an inset's box excludes its title strip). */
export function cajaDibujada(zona: Zona): { x: number; y: number; w: number; h: number } {
  const m = MARCOS[zona];
  return zona === 'valle' ? { x: 0, y: 0, w: ANCHO, h: ALTO } : { x: m.x, y: m.y + TITULO, w: m.ancho, h: altoDe(zona) };
}

/** Where a position is drawn: insets sit TITULO px below their frame. */
export function dibujar(zona: Zona, lon: number, lat: number): [number, number] {
  const [x, y] = proyectar(zona, lon, lat);
  return [x, zona === 'valle' ? y : y + TITULO];
}

/** Whether a drawn point (with a margin) falls on an inset box, title included. */
export function bajoRecuadro(x: number, y: number, margen = 8): boolean {
  return (['madryn', 'cordillera', 'meseta'] as Zona[]).some((z) => {
    const c = cajaDibujada(z);
    return x > c.x - margen && x < c.x + c.w + margen && y > c.y - TITULO - margen && y < c.y + c.h + margen;
  });
}
