/**
 * Plain geometry for the Lugares views (no Three.js, so it can be tested): the local frame of a
 * place, the point-in-outline test, seeded random numbers (scattered stones, trees), and the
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

/** The inverse of `marco(eje, d)`: a local point back to metres East and North. (The turn is its own inverse.) */
export function aEN(eje: number, [dx, dz]: Punto = [0, 0]): (p: Punto) => Punto {
  const a = (eje * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return ([x, z]) => { const u = x - dx, v = z - dz; return [u * c + v * s, u * s - v * c]; };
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

/**
 * The «Conjunto» view of a place that gives none: what the front view looks at, seen from above and to one
 * side, from as far as the plan is high (so it takes in about the ground the plan shows). The camera stays on
 * the side the front view is taken from, turned 35° so two faces of a building show.
 */
export function conjuntoDe(frente: Toma, planta: Toma): Toma {
  const c = frente.target, alto = planta.pos.y - planta.target.y, g = (35 * Math.PI) / 180;
  let dx = frente.pos.x - c.x, dz = frente.pos.z - c.z;
  if (Math.hypot(dx, dz) < 1e-6) { dx = 1; dz = 1; }
  const k = 1 / Math.hypot(dx, dz), x = (dx * Math.cos(g) - dz * Math.sin(g)) * k, z = (dx * Math.sin(g) + dz * Math.cos(g)) * k;
  return { target: { x: c.x, y: 2, z: c.z }, pos: { x: c.x + x * alto * 0.5, y: alto * 0.3, z: c.z + z * alto * 0.5 } };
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

/** A small seeded random generator (mulberry32): a scene comes out the same every visit. */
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

/** Distance from `p` to the polygon: 0 inside, else to its nearest edge. */
export function distanciaA(p: Punto, poly: readonly Punto[]): number {
  if (inside(p, poly)) return 0;
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(p[0] - ax - t * dx, p[1] - az - t * dz));
  }
  return d;
}

/** A height `h` eased to 0 near a levelled pad: 0 at distance 0, `h` from `margen` on, smoothly in between. */
export function mezcla(h: number, d: number, margen: number): number {
  if (d <= 0) return 0;
  if (d >= margen) return h;
  const t = d / margen;
  return h * t * t * (3 - 2 * t);
}

/** Where a site sits on a height grid, and the ground it levels. */
export interface Asiento {
  /** The site's frame, as given to `marco`. */
  eje: number;
  d?: Punto;
  /** The grid's centre in metres East and North of the site's origin (when the grid was fetched elsewhere). */
  centro?: Punto;
  /** The levelled ground (buildings, a cemetery): polygons in the local frame, and how far it blends back to the real ground. */
  plataformas?: readonly (readonly Punto[])[];
  margen?: number;
}

/** Ground height at a local point, relative to the ground at the site's origin, levelled on the pad. */
export function relieveLocal(t: Terreno, a: Asiento): (x: number, z: number) => number {
  const aGrid = aEN(a.eje, a.d), [ce, cn] = a.centro ?? [0, 0];
  const h0 = alturaEn(t, -ce, -cn), margen = a.margen ?? 15;
  // each pad with the box beyond which it cannot matter: a block has hundreds of thousands of ground points
  // and most are far from every pad, so the distance is worked out only inside a pad's box
  const pads = [...new Map((a.plataformas ?? []).map((p) => [p.join(';'), p])).values()].map((p) => {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    return { p, x0: Math.min(...xs) - margen, x1: Math.max(...xs) + margen, z0: Math.min(...zs) - margen, z1: Math.max(...zs) + margen };
  });
  return (x, z) => {
    const [e, n] = aGrid([x, z]);
    const h = alturaEn(t, e - ce, n - cn) - h0;
    let d = Infinity;
    for (const q of pads) {
      if (x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue;
      d = Math.min(d, distanciaA([x, z], q.p));
      if (d === 0) return 0;
    }
    return mezcla(h, d, margen);
  };
}
