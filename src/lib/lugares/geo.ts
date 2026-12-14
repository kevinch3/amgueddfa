/**
 * Plain geometry for the Lugares views (no Three.js, so it can be tested): the local frame of a
 * place, the point-in-outline test, the seeded random numbers of the sample tombs, and the
 * squares a cemetery is divided into.
 */
import type { Cementerio } from './tipos';

export type Punto = [number, number];

/**
 * From metres East/North (measured from the place's OpenStreetMap origin) to the local frame:
 * x along the place's main axis, z 90° to its right seen from above. `eje` is the angle of that
 * axis, in degrees counter-clockwise from East.
 */
export function marco(eje: number, [dx, dz]: Punto = [0, 0]): (p: Punto) => Punto {
  const a = (eje * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return ([E, N]) => [E * c + N * s + dx, E * s - N * c + dz];
}

/** Whether a point is inside a polygon (ray casting). */
export function inside([x, z]: Punto, poly: readonly Punto[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** A small seeded random generator (mulberry32): the sample tombs come out the same every visit. */
export function rng(seed: number): () => number {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Cuadro {
  /** Row letter plus column number, as the cemetery labels it ("C5"). */
  id: string;
  fila: string;
  col: number;
  /** The square's corner with the lowest x and z, and its centre. */
  x0: number;
  z0: number;
  cx: number;
  cz: number;
}

/**
 * The squares of a cemetery: columns are numbered from `x1` backwards (−x), rows lettered from
 * `z0` towards +z. Only squares whose centre is inside the outline are kept. Each cemetery sets
 * its own grid (decided 2026-12-14): there is no rule shared by every place.
 */
export function cuadros(cm: Cementerio): Cuadro[] {
  const out: Cuadro[] = [];
  for (let r = 0; r < cm.nrow; r++) {
    for (let c = 0; c < cm.ncol; c++) {
      const x1 = cm.x1 - c * cm.celda, x0 = x1 - cm.celda, z0 = cm.z0 + r * cm.celda;
      const cx = x0 + cm.celda / 2, cz = z0 + cm.celda / 2;
      if (!inside([cx, cz], cm.poligono)) continue;
      out.push({ id: `${cm.filas[r]}${c + 1}`, fila: cm.filas[r], col: c + 1, x0, z0, cx, cz });
    }
  }
  return out;
}
