/**
 * The shape of a place in the Lugares views. This is the data model as the first two places
 * (Capilla Moriah, Cementerio de Tir Halen) need it; what differs between them is listed in
 * docs/superpowers/specs/2026-12-14-lugares-design.md.
 */
import type { Punto } from './geo';

export interface Vec3Like { x: number; y: number; z: number }

/** A camera position: where it looks (target) and where it stands (pos). */
export interface Toma { target: Vec3Like; pos: Vec3Like }

export interface Vista extends Toma {
  /** The view button's label. */
  nombre: string;
}

export interface Cementerio {
  /** The outline in the local frame (from OpenStreetMap). */
  poligono: Punto[];
  /** Square side in metres, the row letters, the first column's x edge, the first row's z edge, and the grid size. */
  celda: number;
  filas: string;
  x1: number;
  z0: number;
  ncol: number;
  nrow: number;
  /** Whether the squares follow a plan the cemetery keeps, or a grid drawn here until one is known. */
  grilla: 'oficial' | 'provisoria';
  /** Size of the row and column labels. */
  rotulo: number;
  /** Sample tombs (until real data arrives): seed, chance a square has some, how many at most. */
  semilla: number;
  densidad: (cx: number, cz: number) => number;
  maxTumbas: number;
  /** False where a grave never goes (paths, fenced areas, buildings). */
  libre?: (x: number, z: number) => boolean;
}

/** Something in the view that can be touched: a building, a monument, a sector, a sign. */
export interface Objeto {
  id: string;
  tipo: 'edificio' | 'monumento' | 'sector' | 'cartel';
  /** The hover label. */
  nombre: string;
  /** The panel's HTML (the close button is added by the engine). */
  ficha: () => string;
  /** Where the camera goes when it is chosen. */
  vuelo?: Toma;
}

export interface Sitio {
  vistas: Record<string, Vista>;
  vistaInicial: string;
  /** Where the opening glide starts (it ends at the first view). */
  intro: Toma;
  /** How far the camera's target may wander (y defaults to [0, 4]: raise it for places on high ground), and the zoom limits. */
  limites: { x: [number, number]; z: [number, number]; y?: [number, number] };
  distancia: [number, number];
  /** Camera distance and height when it flies to a square. */
  enfoque: { d: number; h: number };
  /** The hint's first sentence ("Tocá un cuadro o la capilla."). */
  toca: string;
  /** The cemetery's squares and sample tombs; a place without a cemetery (Bethel in Gaiman) has none. */
  cementerio?: Cementerio;
  /** The panel's HTML when nothing is chosen. */
  inicio: () => string;
  /** Called once a frame (the Moriah flags turn to face the camera). */
  animar?: () => void;
}
