/**
 * Plain geometry for the Lugares views (no Three.js, so it can be tested): the local frame of a
 * place, the point-in-outline test, the seeded random numbers of the sample tombs, and the
 * squares a cemetery is divided into.
 */
import type { Cementerio, Toma } from './tipos';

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

/** South, as a unit direction in the local frame of `marco(eje)` (for a frame with x = East and z = South, eje = 0). */
export function sur(eje = 0): Punto {
  const a = (eje * Math.PI) / 180;
  return [-Math.sin(a), Math.cos(a)];
}

/**
 * A view from straight above, turned so that `abajo` (a local direction, e.g. `sur(eje)` for north up) sits at
 * the bottom of the screen. The camera leans about 3° that way: one only a hair off vertical does not fix the
 * screen's turn reliably (a plan came out south-up).
 */
export function desdeArriba([x, z]: Punto, alto: number, abajo: Punto): Toma {
  const l = Math.hypot(abajo[0], abajo[1]) || 1, d = alto * 0.055;
  return { target: { x, y: 0, z }, pos: { x: x + (abajo[0] / l) * d, y: alto, z: z + (abajo[1] / l) * d } };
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

/** A height grid from scripts/lugares_terreno.py: a square `lado` metres wide centred on the
 *  place, a node every `paso` metres, rows from north to south and columns from west to east. */
export interface Terreno {
  lado: number;
  paso: number;
  alturas: number[][];
}

/** Ground height at (E, N) metres from the grid's centre, interpolated; outside the grid it holds the edge value. */
export function alturaEn(t: Terreno, e: number, n: number): number {
  const filas = t.alturas.length, cols = t.alturas[0].length;
  const fi = Math.min(Math.max((e + t.lado / 2) / t.paso, 0), cols - 1);
  const fj = Math.min(Math.max((t.lado / 2 - n) / t.paso, 0), filas - 1);
  const i = Math.min(Math.floor(fi), cols - 2), j = Math.min(Math.floor(fj), filas - 2);
  const tx = fi - i, ty = fj - j, a = t.alturas;
  return (a[j][i] * (1 - tx) + a[j][i + 1] * tx) * (1 - ty) + (a[j + 1][i] * (1 - tx) + a[j + 1][i + 1] * tx) * ty;
}

/** The contour at height `nivel` as segments [[E, N], [E, N]] (marching squares over each grid cell). */
export function curvas(t: Terreno, nivel: number): [Punto, Punto][] {
  const a = t.alturas, filas = a.length, cols = a[0].length, out: [Punto, Punto][] = [];
  const en = (i: number, j: number): Punto => [-t.lado / 2 + i * t.paso, t.lado / 2 - j * t.paso];
  const corte = (p: Punto, hp: number, q: Punto, hq: number): Punto => {
    const f = (nivel - hp) / (hq - hp);
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  };
  for (let j = 0; j < filas - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      // corners: nw, ne, se, sw; the edges between them, in order
      const c: [Punto, number][] = [[en(i, j), a[j][i]], [en(i + 1, j), a[j][i + 1]], [en(i + 1, j + 1), a[j + 1][i + 1]], [en(i, j + 1), a[j + 1][i]]];
      const cruces: Punto[] = [];
      for (let k = 0; k < 4; k++) {
        const [p, hp] = c[k], [q, hq] = c[(k + 1) % 4];
        if ((hp < nivel) !== (hq < nivel)) cruces.push(corte(p, hp, q, hq));
      }
      if (cruces.length === 2) out.push([cruces[0], cruces[1]]);
      else if (cruces.length === 4) out.push([cruces[0], cruces[1]], [cruces[2], cruces[3]]); // saddle: either pairing reads
    }
  }
  return out;
}
