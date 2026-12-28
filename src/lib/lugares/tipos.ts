/**
 * The shape of a place in the Lugares views. This is the data model as the first two places
 * (Capilla Moriah, Cementerio de Tir Halen) need it; what differs between them is listed in
 * docs/superpowers/specs/2026-12-14-lugares-design.md.
 */
import type { Ambiente } from './entorno';
import type { Punto } from './geo';
import type { Sol } from './sol';
import type { AguaDeBallenas } from './ballenas';

export interface Vec3Like { x: number; y: number; z: number }

/** A camera position: where it looks (target) and where it stands (pos). */
export interface Toma { target: Vec3Like; pos: Vec3Like }

/** The three views every place has, in the order of their buttons, with the buttons' labels. */
export const VISTAS = { frente: 'Frente', conjunto: 'Conjunto', planta: 'Planta' } as const;
export type NombreVista = keyof typeof VISTAS;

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

/** Real ground under a place (relieve.ts): a grid from scripts/lugares_terreno.py and where the place sits on it. */
export interface Relieve {
  datos: { lado: number; paso: number; alturas: number[][] };
  /** The place's frame, as given to `marco` (0 when x = East and z = South). */
  eje: number;
  d?: Punto;
  /** The grid's centre in metres East and North of the place's origin, when they differ. */
  centro?: Punto;
  /** Width of the ground block, metres (the grid must reach its corners after the frame's turn). */
  lado: number;
  /** How far the pads under buildings blend back to the real ground (12 m), and the contour step. */
  margen?: number;
  curvas?: number;
  /** Groups the place has already set at their own heights: they are left where they are, and make no pads. */
  fijos?: object[];
  /** Hints of snow: above this height (metres over the place's own ground) the block pales to white. */
  nieve?: number;
}

export interface Sitio {
  /**
   * Every place has the same three views and opens on the first. `frente`: at eye level, the side a visitor
   * would photograph. `conjunto`: from above and to one side, the whole place with what surrounds it; left
   * out, the engine frames it from the other two (`conjuntoDe` in geo.ts). `planta`: from straight above.
   * A detail (a sculpture, a wheel) is reached by touching it, through its `vuelo`, not by a view of its own.
   */
  vistas: { frente: Toma; conjunto?: Toma; planta: Toma };
  /** Where the opening glide starts (it ends at the first view). */
  intro: Toma;
  /** How far the camera's target may wander (y defaults to [0, 4]: raise it for places on high ground), and the zoom limits. */
  limites: { x: [number, number]; z: [number, number]; y?: [number, number] };
  distancia: [number, number];
  /** Camera distance and height when it flies to a square. */
  enfoque: { d: number; h: number };
  /** The hint's first sentence ("Tocá un cuadro o la capilla."). */
  toca: string;
  /** The cemetery's squares; a place without a cemetery (Bethel in Gaiman) has none. */
  cementerio?: Cementerio;
  /** The panel's HTML when nothing is chosen. */
  inicio: () => string;
  /** Real ground; without it the place stands on flat paper. */
  relieve?: Relieve;
  /** Where the sun stands (sol.ts), so that light and shadows fall as they would there; left out, an hour that lights the opening view. */
  sol?: Sol;
  /** The frame's turn, as given to `marco`: north for the sun. A place with `relieve` has it there already. */
  eje?: number;
  /** Grass, shrubs, trees and native birds of its zone, around what the scene draws (entorno.ts, aves.ts). */
  ambiente?: Ambiente;
  /** Water a whale may surface in (ballenas.ts): only places with open sea. */
  mar?: AguaDeBallenas;
  /** Called once a frame (the Moriah flags turn to face the camera). */
  animar?: () => void;
  /** The groups `animar` turns or moves: the engine joins everything else by material (fundir.ts) and must leave these whole. */
  vivos?: unknown[];
}
