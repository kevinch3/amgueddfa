/**
 * The Mimosa in 3D: a scene of its own (a ship has none of the Lugares views), in metres: x towards the bow, y up from the
 * waterline, z to starboard.
 *
 * Measured: length, beam and depth of hold, 139.9 x 25.5 x 15.6 ft (the ship's register, by way of Wikipedia).
 * From the one known painting (Commons, public domain): the low black hull, the clipper bow and long bowsprit, single
 * topsails, topgallants and royals on three masts, the jibs, the spanker and the ensign at its peak.
 * From a passenger's account (Y Drafod, October 1919): berths, tables and benches made by carpenters; coal and water in
 * the hold; the chair on deck at the line; the Red Dragon at the main; the boats.
 * From the old drawing of the colony's flag (`bandera-colonia.ts`): blue and white, the dragon without wings.
 * By eye, after emigrant ships of the time: mast and yard lengths, the deckhouse and galley, the stern cabins, the boats'
 * places, two tiers of berths along the side, where the cargo lies.
 *
 * The starboard shell and half deck are groups of their own (`estribor`), taken away to look inside.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { dibujarColonia } from './bandera-colonia';
import { fundir } from '../lugares/fundir';
import { aves } from '../lugares/aves';
import { mar } from '../lugares/mar';
import { ALTA_MAR, mecer } from '../lugares/olas';
import { haciaElSol, type Sol } from '../lugares/sol';

type V3 = THREE.Vector3;
type Curva = (a: number, b: number) => V3;
/** `dentro`: whether a view opens the hull. */
export interface Escena { ir: (vista: string, ya?: boolean) => void; acercar: (factor: number) => void; dentro: (vista: string) => boolean }

const T = THREE, INK = 0x22282b, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const GRUPOS = ['velas', 'bandera', 'cubierta', 'cocina', 'entrepuente', 'bodega', 'popa', 'botes', 'casco'] as const;

/** Where the camera looks (target) and stands, per part. */
export const VISTAS: Record<string, [number[], number[]]> = {
  barco: [[4.5, 13.5, 0], [44, 13, 88]], velas: [[0, 19, 0], [46, 26, 50]], bandera: [[-3, 33, 0], [10, 33, 25]], cubierta: [[-3.5, 2.4, 0], [-1, 12.5, 25]], cocina: [[6.6, 2.7, 0.4], [3.6, 5.2, 14]], botes: [[-6, 3, 2], [-1, 9, 21]], popa: [[-16, 2.2, 0], [-28, 9.5, 19]],
  abierto: [[0.8, 4.6, -1], [2, 9, 60]], entrepuente: [[-3.4, 0.5, -1.4], [-1.2, 2.6, 16.5]], bodega: [[-4, -1.5, -1], [-1.5, 0, 16.5]],
};
/** Afternoon sun over the starboard quarter, the ship heading south-west down the Atlantic: the side one sees is lit. */
const SOL_MIMOSA: Sol = { azimut: 318, altura: 44 }, RUMBO = 215;
/** The wind heels her a little to port, away from who looks (radians). */
const INCLINA = -0.035;
const ADENTRO = new Set(['abierto', 'entrepuente', 'bodega']);

/** The ship as a group, without scene or camera: `/barcos/` sails her with her sails set and her inside; Punta Cuevas anchors her furled, closed and pale. */
export interface Mimosa { ship: THREE.Group; G: Record<(typeof GRUPOS)[number], THREE.Group>; estribor: THREE.Group; boteEstribor: THREE.Group; banderas: { o: THREE.Mesh; ondear: (t: number) => void }[]; eslora: number; manga: number }

const PAPEL_PALIDO = new THREE.Color(0xe3e6e0);
/** A colour 60% of the way to the paper: the ship drawn as from another time. */
const palido = (c: number) => new THREE.Color(c).lerp(PAPEL_PALIDO, 0.6).getHex();

/** Gives a pale ship her true colours back, k from 0 (pale) to 1 (true), ink included. Kept opaque: fundir joins only opaque materials. */
export function colorear(m: Mimosa, k: number): void {
  m.ship.traverse((o) => {
    const x = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    if (!x) return;
    if (x.userData.color !== undefined) x.color.set(palido(x.userData.color)).lerp(new THREE.Color(x.userData.color), k);
  });
}

export function construirMimosa({ velas, interior, palida = false }: { velas: 'izadas' | 'aferradas'; interior: boolean; palida?: boolean }): Mimosa {
  const ship = new T.Group();
  const G = Object.fromEntries(GRUPOS.map((k) => { const g = new T.Group(); g.userData.id = k; ship.add(g); return [k, g]; })) as Record<(typeof GRUPOS)[number], THREE.Group>;
  const estribor = new T.Group(), boteEstribor = new T.Group(); boteEstribor.userData.id = 'botes'; ship.add(estribor, boteEstribor); // what comes off to look inside
  const mats = new Map<number, THREE.Material>(), lam = (c: number) => { if (!mats.has(c)) mats.set(c, Object.assign(new T.MeshLambertMaterial({ color: palida ? palido(c) : c, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), { userData: { color: c } })); return mats.get(c)!; };
  const tintas = new Map<number, THREE.LineBasicMaterial>(), tinta = (c: number) => { if (!tintas.has(c)) tintas.set(c, Object.assign(new T.LineBasicMaterial({ color: palida ? palido(c) : c }), { userData: { color: c } })); return tintas.get(c)!; };
  const lineM = tinta(INK), soft = tinta(0x8b8f86), rope = tinta(0x55534a);
  const put = (g: THREE.Group, geo: THREE.BufferGeometry, color: number, edges = true, m = lineM) => { const o = new T.Mesh(geo, lam(color)); g.add(o); if (edges) g.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), m)); return o; };
  const box = (g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, c: number, m = lineM) => put(g, new T.BoxGeometry(w, h, d).translate(x, y, z), c, true, m);
  const line = (g: THREE.Group, pts: V3[], m = lineM) => g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), m));
  const segs = (g: THREE.Group, pts: V3[], m = rope) => g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), m));
  const palo = (g: THREE.Group, a: V3, b: V3, r0: number, r1: number, c = 0xb08a5a) => { const d = b.clone().sub(a), geo = new T.CylinderGeometry(r1, r0, d.length(), 8).translate(0, d.length() / 2, 0); geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate(a.x, a.y, a.z); return put(g, geo, c, false); };

  /* ---- hull ---- */
  const L = 42.6, B = 3.9, KEEL = -3.9, max0 = (v: number) => Math.max(0, v);
  const rail = (u: number) => 2.05 + 1.25 * max0(u * 2 - 1) ** 2 + 0.55 * max0(1 - u * 2) ** 2, deckY = (u: number) => rail(u) - 1.1;
  const plan = (u: number) => u < 0.3 ? 0.68 + 0.32 * Math.sin(u / 0.3 * Math.PI / 2) : u < 0.55 ? 1 : max0(1 - ((u - 0.55) / 0.45) ** 2.4) ** 0.75;
  const pot = (u: number) => 0.22 + 1.5 * (max0(0.32 - u) / 0.32) ** 1.6 + 0.75 * (max0(u - 0.62) / 0.38) ** 1.5;
  const P = (u: number, t: number, s: number) => V(-L / 2 + u * L + 3.6 * (max0(u - 0.8) / 0.2) ** 1.5 * t ** 1.6 - 2.8 * (max0(0.1 - u) / 0.1) * t ** 3, KEEL + t * (rail(u) - KEEL), s * B * plan(u) * t ** pot(u));
  const tAt = (u: number, y: number) => (y - KEEL) / (rail(u) - KEEL), U = (x: number) => (x + L / 2) / L, half = (x: number, y: number) => Math.abs(P(U(x), max0(tAt(U(x), y)), 1).z);
  const grid = (f: Curva, nu: number, nv: number) => { const p: number[] = [], ix: number[] = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const v = f(i / nu, j / nv); p.push(v.x, v.y, v.z); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; ix.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const curva = (y: number | ((u: number) => number), s: number, d = 0, a = 0, b = 1) => Array.from({ length: 61 }, (_, i) => { const u = a + (b - a) * i / 60, v = P(u, tAt(u, typeof y === 'function' ? y(u) : y), s); v.z += s * d; return v; });
  for (const s of [-1, 1]) {
    const g = s > 0 ? estribor : G.casco, W = 0.3;
    const skin = (f: Curva, c: number) => put(g, grid(f, 64, 10), c, false);
    skin((u, k) => P(u, k * tAt(u, W), s), 0xb78a66); // copper
    skin((u, k) => { const w = tAt(u, W); return P(u, w + k * (1 - w), s); }, 0x363d40);
    if (s < 0) { const inn = (f: Curva, c: number) => put(G.casco, grid(f, 64, 10), c, false); inn((u, k) => { const v = P(u, k * tAt(u, deckY(u)), s); v.z *= 0.965; return v; }, 0xd9c6a2); for (let i = 3; i < 62; i++) { const u = i / 64; line(G.casco, Array.from({ length: 14 }, (_, j) => { const v = P(u, 0.05 + j / 13 * (tAt(u, deckY(u)) - 0.05), s); v.z *= 0.95; return v; }), soft); } }
    line(g, curva((u) => rail(u), s, 0.02)); line(g, curva(W, s, 0.02)); line(g, curva((u) => deckY(u) + 0.05, s, 0.03), tinta(0xe9dfc6));
    skin((u, k) => { const v = P(u, 1, s); v.z -= s * k * Math.min(0.28, Math.abs(v.z)); v.y += 0.03; return v; }, 0xc9ab7c); // rail cap
    put(g, grid((u, k) => { const v = P(u, tAt(u, deckY(u)), s); v.z *= k; return v; }, 64, 1), 0xe6d8b8, false); // deck
    for (let k = 1; k < 8; k++) line(g, Array.from({ length: 41 }, (_, i) => { const u = 0.02 + i / 40 * 0.95, v = P(u, tAt(u, deckY(u)), s); return V(v.x, v.y + 0.02, s * Math.min(Math.abs(v.z), k * 0.5)); }), tinta(0xc4b48f));
    put(g, grid((a, k) => { const v = P(0, k, s); v.z *= a; return v; }, 1, 10), 0x363d40, false); // transom
  }
  for (const s of [-1, 1]) for (const f of [0.35, 0.55, 0.75]) line(s > 0 ? estribor : G.casco, curva((u) => 0.3 + f * (rail(u) - 1.15 - 0.3), s, 0.015), tinta(0x566063));
  line(G.casco, [P(0, 0, 0), P(1, 0, 0), ...Array.from({ length: 12 }, (_, i) => P(1, (i + 1) / 12, 0))]);
  box(G.casco, 1.1, 3.6, 0.16, -L / 2 - 0.55, -2.0, 0, 0x6b543c); // rudder

  /* ---- masts, yards, sails ---- */
  const proa = P(1, 1, 0), bot = V(proa.x + 11.5, proa.y + 3.9, 0);
  palo(G.velas, V(proa.x - 3, proa.y - 0.7, 0), bot, 0.3, 0.12);
  const vela = (g: THREE.Group, f: Curva, n = 8, cuadra = false) => {
    if (velas === 'aferradas') { if (cuadra) put(g, new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => f(i / 8, 1).add(V(0.05, -0.12, 0)))), 8, 0.2, 5), 0xf7f1e2, false); return; } // furled: a roll of cloth on its yard; jibs and spanker stowed
    const geo = grid(f, n, 8); put(g, geo, 0xf7f1e2, false); const e: V3[] = []; for (let i = 0; i <= 16; i++) e.push(f(i / 16, 0)); for (let i = 0; i <= 16; i++) e.push(f(1, i / 16)); for (let i = 16; i >= 0; i--) e.push(f(i / 16, 1)); for (let i = 16; i >= 0; i--) e.push(f(0, i / 16)); line(g, e); for (let i = 1; i < 8; i++) line(g, Array.from({ length: 9 }, (_, j) => f(i / 8, j / 8)), tinta(0xcfc4a6)); };
  const MASTS = [{ x: 11.6, h: 31, k: 0.96, c: 1 }, { x: -1.6, h: 34, k: 1.04, c: 1 }, { x: -13, h: 27, k: 0.78, c: 0 }], tope: V3[] = [];
  const enPalo = (m: { x: number }, h: number) => V(m.x - (h - deckY(U(m.x))) * 0.035, h, 0); // on a mast, which rakes aft
  for (const [mi, m] of MASTS.entries()) {
    const y0 = deckY(U(m.x)), y = (f: number) => y0 + f * m.h, inc = (h: number) => m.x - (h - y0) * 0.035, at = (h: number) => V(inc(h), h, 0);
    palo(G.velas, V(m.x + 0.12, KEEL + 0.4, 0), at(y(0.42)), 0.34, 0.27, 0xe9dfc6); palo(G.velas, at(y(0.38)), at(y(0.7)), 0.22, 0.16); palo(G.velas, at(y(0.67)), at(y(1)), 0.14, 0.06);
    put(G.velas, new T.BoxGeometry(1.7, 0.12, 2.3).translate(inc(y(0.38)), y(0.38), 0), 0xb08a5a); tope[mi] = at(y(1));
    const verga = new T.Group(); verga.position.set(m.x, 0, 0); verga.rotation.y = -0.6; G.velas.add(verga);
    const YA = [[0.36, 15.6], [0.62, 12.4], [0.8, 8.6], [0.93, 5.6]].map(([f, w]) => [y(f), w * m.k]);
    const yard = (h: number, w: number) => { const d = inc(h) - m.x + 0.45; palo(verga, V(d, h, 0), V(d, h, w / 2), 0.15, 0.07); palo(verga, V(d, h, 0), V(d, h, -w / 2), 0.15, 0.07); };
    for (const [i, [h, w]] of YA.entries()) {
      yard(h, w); const d = inc(h) - m.x + 0.45;
      for (const s of [-1, 1]) { line(verga, [0.03, 0.1, 0.3, 0.5, 0.7, 0.92, 0.97].map((f, j) => V(d - 0.1, h - (j % 6 ? (j % 2 ? 0.35 : 0.75) * (w / 15) : 0), s * f * w / 2)), rope); segs(verga, [V(d, h + (i < 3 ? 1.6 : 0.7), 0), V(d, h, s * w * 0.47)]); } // footropes and lifts
      if (mi > 0) for (const s of [-1, 1]) segs(G.velas, [V(m.x + d * Math.cos(-0.6) + s * w * 0.47 * Math.sin(-0.6), h, -d * Math.sin(-0.6) + s * w * 0.47 * Math.cos(-0.6)), enPalo(MASTS[mi - 1], h - 3.2).setZ(s * 0.1)]); // braces
    }
    const tela = (h1: number, w1: number, h0: number, w0: number, b: number): Curva => (a, k) => { const w = w0 + (w1 - w0) * k, h = h0 + (h1 - h0) * k; return V(inc(h) - m.x + 0.55 + b * Math.sin(Math.PI * (0.12 + k * 0.88)) * (1 - (2 * a - 1) ** 2 * 0.55), h - (k < 0.01 ? -0.5 * Math.sin(Math.PI * a) : 0), (a - 0.5) * w * 0.97); };
    const pano = (...q: Parameters<typeof tela>) => vela(verga, tela(...q), 8, true);
    if (m.c) pano(YA[0][0] - 0.2, YA[0][1], y0 + 3.1, YA[0][1] * 0.95, 1.9);
    const gavia = tela(YA[1][0] - 0.15, YA[1][1], YA[0][0] + 0.25, YA[0][1], 1.7), alto = YA[1][0] - YA[0][0] - 0.4;
    vela(verga, gavia, 8, true); pano(YA[2][0] - 0.12, YA[2][1], YA[1][0] + 0.2, YA[1][1], 1.1); pano(YA[3][0] - 0.1, YA[3][1], YA[2][0] + 0.15, YA[2][1], 0.7);
    // reef points: short cords sewn to the topsail, so each hangs from its band on the cloth's own curve, on both faces
    if (velas === 'izadas') for (const cara of [-0.03, 0.03]) for (const dk of [0, 0.3]) line(verga, Array.from({ length: 17 }, (_, i) => { const v = gavia(i / 16, 1 - (1.2 + dk) / alto); v.x += cara; return v; }), tinta(0xcfc4a6)); // the reef band, sewn across the sail
    if (velas === 'izadas') for (const cara of [-0.03, 0.03]) segs(verga, Array.from({ length: 22 }, (_, i) => { const v = gavia(0.05 + Math.floor(i / 2) * 0.09, 1 - (1.35 + (i % 2) * 0.42) / alto); v.x += cara; return v; }), soft);
    for (const s of [-1, 1]) { // shrouds and ratlines
      const g = s > 0 ? estribor : G.velas, foot = (i: number) => { const x = m.x - 0.2 - i * 0.62, u = U(x); return P(u, 1, s); }, head = at(y(0.375)); const p: V3[] = [], n = 5; head.z = s * 0.4;
      for (let i = 0; i <= n; i++) p.push(foot(i), head); for (let r = 1; r < 22; r++) { const f = r / 23; p.push(foot(0).lerp(head, f), foot(n).lerp(head, f)); } segs(g, p);
      const top = at(y(0.68)), rim = V(inc(y(0.38)), y(0.38), s * 1.15), q: V3[] = []; for (const d of [-0.6, 0, 0.6]) q.push(V(rim.x + d, rim.y, rim.z), top); q.push(foot(6), top, foot(7), at(y(0.94))); segs(g, q);
    }
  }
  const est = (a: V3, b: V3) => segs(G.velas, [a, b]), M = (i: number, f: number) => { const m = MASTS[i], y0 = deckY(U(m.x)), h = y0 + f * m.h; return V(m.x - (h - y0) * 0.035, h, 0); }, BP = (f: number) => V(proa.x, proa.y, 0).lerp(bot, f);
  est(M(0, 0.38), BP(0.12)); est(M(0, 0.68), BP(0.55)); est(M(0, 0.95), BP(1)); est(M(1, 0.38), V(11.2, deckY(0.78), 0)); est(M(1, 0.68), M(0, 0.38)); est(M(1, 0.95), M(0, 0.68)); est(M(2, 0.38), V(-2, deckY(0.45), 0)); est(M(2, 0.68), M(1, 0.38)); est(M(2, 0.95), M(1, 0.68)); est(bot, P(1, 0.62, 0));
  const foque = (a: V3, b: V3, c: V3, bz: number) => vela(G.velas, (i, k) => { const lo = a.clone().lerp(c, i), v = lo.lerp(b, k); v.z += bz * Math.sin(Math.PI * i) * Math.sin(Math.PI * k) + 0.9 * i * (1 - k); return v; });
  foque(BP(0.12), M(0, 0.36), V(12.6, proa.y + 2.2, 0), 0.8); foque(BP(0.55), M(0, 0.62), V(14.2, proa.y + 2.6, 0), 1.1); foque(BP(0.97), M(0, 0.74), V(18.4, proa.y + 3.6, 0), 1.3);
  const bz = M(2, 0.06), gz = M(2, 0.33), be = V(-25.2, bz.y + 0.5, 1.6), ge = V(-21.4, gz.y + 3.2, 1.2); palo(G.velas, bz, be, 0.16, 0.09); palo(G.velas, gz, ge, 0.13, 0.07);
  vela(G.velas, (a, k) => { const v = bz.clone().lerp(be, a * 0.96).lerp(gz.clone().lerp(ge, a * 0.96), k); v.x -= 0.25; v.z += 0.9 * Math.sin(Math.PI * k) * Math.sin(Math.PI * Math.min(1, a * 1.05)); return v; });

  /* ---- flags: the colony's, with the dragon, at the main; the ensign at the spanker's peak ---- */
  const banderas: { o: THREE.Mesh; ondear: (t: number) => void }[] = [];
  const flag = (w: number, h: number, draw: (k: CanvasRenderingContext2D, w: number, h: number) => void, a: V3) => { const c = typeof document === 'undefined' ? null : document.createElement('canvas'); if (c) { c.width = 512; c.height = Math.round(512 * h / w); draw(c.getContext('2d')!, c.width, c.height); } const geo = new T.PlaneGeometry(w, h, 16, 1).translate(-w / 2, 0, 0), q = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); /* the hoist, where the canton is and where the dragon looks, is at the mast */ for (let i = 0; i < q.count; i++) q.setZ(i, 0.28 * Math.sin(q.getX(i) * 2.1) * Math.min(1, -q.getX(i))); const o = new T.Mesh(geo, Object.assign(new T.MeshBasicMaterial({ map: c ? Object.assign(new T.CanvasTexture(c), { colorSpace: T.SRGBColorSpace }) : null, color: palida ? palido(0xffffff) : 0xffffff, side: T.DoubleSide }), { userData: { color: 0xffffff } })); o.rotation.y = -0.25; o.position.copy(a); G.bandera.add(o); banderas.push({ o, ondear: (t) => { for (let i = 0; i < q.count; i++) q.setZ(i, 0.28 * Math.sin(q.getX(i) * 2.1 + t * 4.2) * Math.min(1, -q.getX(i))); q.needsUpdate = true; } }); return o; };
  flag(4.4, 2.93, dibujarColonia, V(tope[1].x, tope[1].y + 0.6, 0)); palo(G.bandera, tope[1].clone(), V(tope[1].x, tope[1].y + 2.3, 0), 0.05, 0.04);
  flag(3.6, 1.9, (k, w, h) => { k.fillStyle = '#b3261e'; k.fillRect(0, 0, w, h); const W = w / 2, H = h / 2; k.fillStyle = '#223a70'; k.fillRect(0, 0, W, H); const X = (c: string, s: number) => { k.strokeStyle = c; k.lineWidth = s; k.beginPath(); k.moveTo(0, 0); k.lineTo(W, H); k.moveTo(W, 0); k.lineTo(0, H); k.stroke(); }, C = (c: string, s: number) => { k.fillStyle = c; k.fillRect(W / 2 - s / 2, 0, s, H); k.fillRect(0, H / 2 - s / 2, W, s); }; k.save(); k.beginPath(); k.rect(0, 0, W, H); k.clip(); X('#fff', H * 0.2); X('#b3261e', H * 0.07); C('#fff', H * 0.34); C('#b3261e', H * 0.2); k.restore(); }, V(ge.x, ge.y + 0.2, ge.z));
  

  /* ---- people: plain figures, 1.70 m ---- */
  const ropa = [0x5b6b74, 0x7a5148, 0x5f6b4f, 0x8a7550, 0x4d4a55, 0x9a8f7a];
  const persona = (g: THREE.Group, x: number, y: number, z: number, i: number, h = 1.7, sit = false) => { const s = h / 1.7, k = sit ? 0.72 : 1, dama = i % 2; put(g, new T.CylinderGeometry(0.15 * s, (dama ? 0.34 : 0.19) * s, 1.38 * s * k, 9).translate(x, y + 0.69 * s * k, z), ropa[i % 6], false); put(g, new T.SphereGeometry(0.135 * s, 10, 8).translate(x, y + (1.38 * k + 0.13) * s, z), 0xe2c3a4, false); put(g, dama ? new T.SphereGeometry(0.15 * s, 10, 6, 0, 7, 0, 1.6).translate(x, y + (1.38 * k + 0.15) * s, z) : new T.CylinderGeometry(0.09 * s, 0.17 * s, 0.13 * s, 9).translate(x, y + (1.38 * k + 0.26) * s, z), dama ? 0x4a3d38 : 0x2f3130, false); };

  /* ---- deck ---- */
  const D = (x: number) => deckY(U(x)), cb = G.cubierta;
  const ck = G.cocina;
  box(ck, 5.2, 1.95, 2.7, 6.4, D(6.4) + 0.97, 0, 0xf1e8d2); box(ck, 5.5, 0.12, 3.0, 6.4, D(6.4) + 2.0, 0, 0xc9ab7c); // deckhouse: galley and crew
  palo(ck, V(8, D(8) + 2, -0.7), V(8, D(8) + 3.1, -0.7), 0.13, 0.13, 0x3a3f41); for (const x of [4.9, 7.4]) box(ck, 0.75, 1.55, 0.05, x, D(x) + 0.85, 1.36, 0x8a6f4e); box(ck, 0.55, 0.45, 0.05, 6.2, D(6.2) + 1.25, 1.36, 0xa9bcc6);
  box(ck, 0.9, 0.9, 0.7, 9.6, D(9.6) + 0.45, -0.7, 0x8a6f4e); put(ck, new T.CylinderGeometry(0.42, 0.42, 1.0, 14).translate(9.7, D(9.7) + 0.5, 0.6), 0xa27a4c); // the water cask and a chest by the galley
  persona(ck, 7.6, D(7.6), 1.85, 3); persona(ck, 5.2, D(5.2), 1.9, 2);
  for (const [x, w] of [[1.4, 2.4], [-7.2, 2.6]]) { box(cb, w, 0.45, 2.1, x, D(x) + 0.22, 0, 0xc9ab7c); for (let i = -2; i <= 2; i++) line(cb, [V(x + i * w / 5.2, D(x) + 0.46, -1), V(x + i * w / 5.2, D(x) + 0.46, 1)], soft); }
  put(cb, new T.CylinderGeometry(0.32, 0.32, 2.1, 12).rotateX(Math.PI / 2).translate(16.2, D(16.2) + 0.7, 0), 0x8a6f4e); // windlass
  for (const s of [-1, 1]) { // anchors at the bow: the starboard one goes with its side
    const g = s > 0 ? estribor : G.casco, u = 0.93, p = P(u, 1, s), z = p.z + s * 0.35; palo(g, V(p.x - 0.4, p.y, p.z * 0.6), V(p.x + 0.2, p.y + 0.25, z + s * 0.5), 0.12, 0.1, 0x6b543c); palo(g, V(p.x, p.y - 0.2, z), V(p.x - 0.5, p.y - 2.1, z), 0.09, 0.09, 0x3a3f41); palo(g, V(p.x - 1.2, p.y - 1.75, z), V(p.x + 0.2, p.y - 2.15, z), 0.08, 0.08, 0x3a3f41); palo(g, V(p.x, p.y - 0.45, z - 0.7), V(p.x, p.y - 0.45, z + 0.7), 0.08, 0.08, 0x8a6f4e);
  }
  for (const m of MASTS) for (const s of [-1, 1]) box(cb, 0.1, 0.9, 0.1, m.x - 0.9, D(m.x) + 0.45, s * 0.7, 0x8a6f4e, soft), s > 0 && box(cb, 0.12, 0.12, 1.7, m.x - 0.9, D(m.x) + 0.9, 0, 0x8a6f4e, soft); // fife rails
  box(cb, 2.2, 0.75, 0.6, -10.9, D(-10.9) + 0.4, -1.9, 0xc9ab7c); for (let i = 0; i < 9; i++) line(cb, [V(-11.9 + i * 0.25, D(-10.9) + 0.1, -1.59), V(-11.9 + i * 0.25, D(-10.9) + 0.72, -1.59)], soft); // hen coop
  for (const x of [-4.2, -4.8]) put(cb, new T.CylinderGeometry(0.14, 0.18, 1.1, 10).translate(x, D(x) + 0.55, -0.4), 0x55616a); // pumps
  box(cb, 0.7, 0.62, 0.75, -9.8, D(-9.8) + 0.45, 0.2, 0xb08a5a); box(cb, 0.12, 0.95, 0.75, -10.1, D(-10.1) + 0.75, 0.2, 0xb08a5a); // the chair of the crossing of the line
  for (const [x, z, i, h] of [[-9.8, 0.2, 2], [-9.1, 1.1, 0], [-9.2, -0.9, 4], [-6, 1.9, 1], [-5.4, 2.4, 3], [-5.2, 1.7, 5, 1.1], [-3.4, 2.5, 1], [-2.9, -2.3, 2], [0.2, 2.3, 3], [0.7, 2.6, 0, 1.2], [3, 2.4, 1], [3.1, -2, 4], [9.8, 1.6, 2], [13.6, 0.9, 0], [14.2, -1, 4]]) persona(cb, x, D(x) + (x === -9.8 ? 0.35 : 0), z, i, h, x === -9.8);

  /* ---- stern: cabins, wheel ---- */
  const pp = G.popa; box(pp, 6, 1.0, 3.6, -16.4, D(-16.4) + 0.5, 0, 0xf1e8d2); box(pp, 6.3, 0.12, 3.9, -16.4, D(-16.4) + 1.05, 0, 0xc9ab7c); for (const x of [-18.2, -16.9, -15.6, -14.3]) for (const z of [1.81, -1.81]) box(pp, 0.7, 0.4, 0.04, x, D(x) + 0.55, z, 0xa9bcc6);
  box(pp, 1.5, 0.4, 1.3, -16.2, D(-16.2) + 1.3, 0, 0xb7c9cf); const rueda = new T.TorusGeometry(0.62, 0.05, 6, 24).rotateY(Math.PI / 2).translate(-20.6, D(-20.6) + 1.0, 0); put(pp, rueda, 0x8a6f4e, false); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; palo(pp, V(-20.6, D(-20.6) + 1 + 0.82 * Math.sin(a), 0.82 * Math.cos(a)), V(-20.6, D(-20.6) + 1 - 0.82 * Math.sin(a), -0.82 * Math.cos(a)), 0.03, 0.03, 0x8a6f4e); } persona(pp, -21.3, D(-21.2), 0, 4);

  /* ---- boats ---- */
  const bote = (g: THREE.Group, x: number, y: number, z: number) => { const f = (u: number, k: number) => { const a = (u * 2 - 1), w = (1 - a * a) ** 0.6 * 0.95; return V(x + a * 3.1, y + 0.75 * (1 - Math.sin(k * Math.PI) ** 0.7) + 0.25 * a * a, z + Math.cos(k * Math.PI) * w); }; put(g, grid(f, 20, 12), 0xf4ecd8, false); line(g, Array.from({ length: 21 }, (_, i) => f(i / 20, 0))); line(g, Array.from({ length: 21 }, (_, i) => f(i / 20, 1))); for (const a of [0.3, 0.5, 0.7]) box(g, 0.25, 0.05, 1.5, x + (a * 2 - 1) * 3.1, y + 0.55, z, 0xb08a5a, soft); };
  bote(G.botes, 6.4, D(6.4) + 2.15, 0.0); { const z = -(half(-7, rail(U(-7))) + 0.9); bote(G.botes, -7, rail(U(-7)) + 0.5, z); for (const x of [-9.4, -4.6]) { line(G.botes, [V(x, rail(U(x)), z + 1), V(x, rail(U(x)) + 2.2, z + 0.7), V(x, rail(U(x)) + 2.5, z)]); line(G.botes, [V(x, rail(U(x)) + 2.5, z), V(x, rail(U(x)) + 1.2, z)], rope); } }
  { const z = half(-7, rail(U(-7))) + 0.9, g = boteEstribor; bote(g, -7, rail(U(-7)) + 0.5, z); for (const x of [-9.4, -4.6]) { line(g, [V(x, rail(U(x)), z - 1), V(x, rail(U(x)) + 2.2, z - 0.7), V(x, rail(U(x)) + 2.5, z)]); line(g, [V(x, rail(U(x)) + 2.5, z), V(x, rail(U(x)) + 1.2, z)], rope); } }

  if (interior) {
  /* ---- 'tween decks: two tiers of berths, tables and benches ---- */
  const E = G.entrepuente, FY = -1.15, piso = (g: THREE.Group, y: number, a: number, b: number, c: number) => put(g, grid((i, k) => { const x = a + (b - a) * i; return V(x, y, (k * 2 - 1) * half(x, y) * 0.95); }, 40, 1), c, false);
  piso(E, FY, -19, 17.5, 0xcdb68a); line(E, Array.from({ length: 41 }, (_, i) => { const x = -19 + i / 40 * 36.5; return V(x, FY + 0.01, half(x, FY) * 0.95); }));
  for (const x of [-13.6, 13.4]) { const h = D(x) - FY - 0.05, w = half(x, 0) * 0.94; box(E, 0.08, h, w, x, FY + h / 2, -w / 2, 0xe3d3ae); }
  const manta = [0x8c4a3c, 0x5b6b74, 0xb08d4f, 0x6c7a5c, 0xe9e1cf, 0x7a6a7c];
  for (let i = 0, x = -12.3; x < 12.6; x += 2.02, i++) { const z = -half(x, 0.2) * 0.95 + 0.72;
    for (const [n, h] of [[0, 0.32], [1, 1.2]]) { const y = FY + h; box(E, 1.95, 0.07, 1.3, x, y, z, 0xb08a5a); box(E, 1.8, 0.14, 1.12, x, y + 0.1, z, manta[(i * 2 + n) % 6], soft); box(E, 0.3, 0.12, 1.0, x - 0.72, y + 0.2, z, 0xf7f1e2, soft); box(E, 1.95, 0.2, 0.04, x, y + 0.1, z + 0.66, 0xb08a5a); }
    for (const dx of [-0.98, 0.98]) box(E, 0.08, 1.75, 0.08, x + dx, FY + 0.88, z + 0.66, 0x8a6f4e); if (i % 3 === 1) box(E, 0.95, 0.42, 0.5, x, FY + 0.21, z + 1.05, 0x7d5b3d); }
  for (const x of [-8.6, -4.4, 5.6, 9.4]) { box(E, 3.1, 0.07, 0.75, x, FY + 0.74, -0.35, 0xc9ab7c); for (const dx of [-1.3, 1.3]) box(E, 0.08, 0.72, 0.6, x + dx, FY + 0.36, -0.35, 0x8a6f4e); for (const z of [-1.05, 0.35]) box(E, 3.1, 0.06, 0.28, x, FY + 0.44, z, 0xb08a5a); for (let k = 0; k < 4; k++) put(E, new T.CylinderGeometry(0.07, 0.05, 0.1, 8).translate(x - 1.1 + k * 0.7, FY + 0.83, -0.35 + (k % 2 ? 0.2 : -0.2)), 0xeae6da, false); }
  for (const [x, z, i, h, s] of [[-9.4, -1.05, 1, 1.7, 1], [-8.4, 0.35, 0, 1.7, 1], [-7.7, -1.05, 4, 1.2, 1], [-4.9, 0.35, 3, 1.7, 1], [-3.8, -1.05, 2, 1.7, 1], [-1, -0.6, 1, 1.7], [-0.4, 0.1, 5, 1.05], [2.9, -0.9, 0, 1.7], [3.3, 0, 3, 1.7], [5.2, -1.05, 5, 1.7, 1], [6.2, 0.35, 2, 1.7, 1], [9.1, 0.35, 1, 1.7, 1], [10.1, -1.05, 4, 1.3, 1], [11.9, -0.4, 3, 1.7]]) persona(E, x, FY, z, i, h, s);
  for (const x of [-6.5, 0.4, 7.5]) { line(E, [V(x, D(x), -0.35), V(x, FY + 1.75, -0.35)]); box(E, 0.2, 0.28, 0.2, x, FY + 1.6, -0.35, 0xe5b95a); }
  { const a = V(1.9, FY, -0.2), b = V(1.0, D(1.4) + 0.3, -0.2); for (const dz of [-0.3, 0.3]) palo(E, a.clone().setZ(-0.2 + dz), b.clone().setZ(-0.2 + dz), 0.05, 0.05, 0x8a6f4e); for (let i = 1; i < 8; i++) { const p = a.clone().lerp(b, i / 8); box(E, 0.2, 0.04, 0.6, p.x, p.y, p.z, 0xb08a5a, soft); } }
  box(E, 1.9, 0.5, 0.9, -17, FY + 0.35, -1.5, 0xb08a5a); box(E, 1.8, 0.12, 0.8, -17, FY + 0.65, -1.5, 0x5b6b74, soft); box(E, 1.1, 0.07, 0.8, -15, FY + 0.76, -0.5, 0xc9ab7c); box(E, 0.1, 0.72, 0.1, -15, FY + 0.36, -0.5, 0x8a6f4e);
  /* deck beams */ for (let x = -18; x <= 16; x += 2.02) box(E, 0.16, 0.18, half(x, D(x) - 0.12) * 0.94, x, D(x) - 0.14, -half(x, D(x) - 0.12) * 0.47, 0xb99a6b, soft);

  /* ---- hold ---- */
  const H = G.bodega, HY = -3.25; piso(H, HY, -15, 13.5, 0xb39a70); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const barril = (x: number, y: number, z: number) => { const g = new T.LatheGeometry([[0, -0.48], [0.29, -0.48], [0.37, -0.25], [0.4, 0], [0.37, 0.25], [0.29, 0.48], [0, 0.48]].map(([a, b]) => new T.Vector2(a, b)), 16).rotateZ(Math.PI / 2).translate(x, y, z); put(H, g, 0xa27a4c); for (const d of [-0.24, 0.24]) put(H, new T.CylinderGeometry(0.385, 0.385, 0.06, 16).rotateZ(Math.PI / 2).translate(x + d, y, z), 0x4b4f50, false); };
  for (let i = 0; i < 6; i++) { const x = -11.6 + i * 1.25; for (let j = 0; j < 3; j++) if (0.45 + j * 0.84 < half(x, HY + 0.3)) barril(x, HY + 0.42, -0.1 - j * 0.84); if (i < 5) for (let j = 0; j < 2; j++) barril(x + 0.6, HY + 1.14, -0.5 - j * 0.84); }
  for (let i = 0; i < 90; i++) { const a = rnd(), r = rnd(); put(H, new T.IcosahedronGeometry(0.2 + 0.16 * rnd(), 0).translate(-1.6 + (a - 0.5) * 3.8, HY + 0.15 + 0.95 * (1 - Math.abs(a - 0.5) * 2) * r, 0.2 - rnd() * 2.3), 0x3a3d3e, false); }
  for (let i = 0; i < 12; i++) box(H, 1.0 + 0.4 * rnd(), 0.62, 0.8, 3 + (i % 4) * 1.55, HY + 0.32 + Math.floor(i / 8) * 0.64, -0.2 - (Math.floor(i / 4) % 2) * 0.95, [0xc4a26c, 0xb18a58, 0x94714a][i % 3]);
  for (let i = 0; i < 14; i++) put(H, new T.SphereGeometry(0.42, 10, 7).scale(1.15, 0.6, 0.8).translate(9.3 + (i % 5) * 0.75, HY + 0.26 + Math.floor(i / 10) * 0.42, 0 - (Math.floor(i / 5) % 2) * 0.75), 0xe4d8ba, false);
  }
  return { ship, G, estribor, boteEstribor, banderas, eslora: L, manga: 2 * B };
}

/** Builds the ship in `stage` and lets it be turned; `tocar` is told which part was touched. */
export function montar(stage: HTMLElement, tocar: (id: string) => void): Escena {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ren = new T.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 2)); stage.prepend(ren.domElement);
  const CIELO = new T.Color(0xe9eee9), PAPEL = new T.Color(0xf3efe6);
  const scene = new T.Scene(); scene.background = CIELO;
  const cam = new T.PerspectiveCamera(30, 1, 0.5, 900), ctl = new OrbitControls(cam, ren.domElement);
  Object.assign(ctl, { enableDamping: true, minDistance: 6, maxDistance: 170, maxPolarAngle: 1.72, enablePan: false, enableZoom: false }); // the wheel and a vertical swipe belong to the page; buttons bring it closer
  ren.domElement.style.touchAction = 'pan-y';
  scene.add(new T.AmbientLight(0xffffff, 1.95)); const sol = new T.DirectionalLight(0xfff4e0, 1.55); sol.position.set(...haciaElSol(SOL_MIMOSA, 90 - RUMBO)).multiplyScalar(70); scene.add(sol);
  const { ship, G, estribor, boteEstribor, banderas, eslora: L, manga } = construirMimosa({ velas: 'izadas', interior: true }), B = manga / 2; scene.add(ship);

  /* ---- sea ---- */
  // the ship stands still and the water runs by: about five knots, slowed as the swell is
  const agua = mar({ olas: ALTA_MAR, cielo: 0xe9eee9, avance: 2.6, casco: { eslora: L, manga: 2 * B } }); scene.add(agua.grupo);
  const pajaros = aves({ zona: 'altamar', centro: [0, 9, 0], radio: 150 }); scene.add(pajaros.grupo);

  /* ---- camera, opening, touch ---- */
  for (const g of [...Object.values(G), estribor, boteEstribor]) fundir(g, { vivos: banderas.map((b) => b.o) }); // hundreds of shapes, a few dozen draws
  let abierto = false, vuelo: { t0: number; a0: V3; b0: V3; a: V3; b: V3 } | null = null;
  const abrir = (v: boolean) => { abierto = v; estribor.visible = boteEstribor.visible = agua.grupo.visible = pajaros.grupo.visible = !v; scene.background = v ? PAPEL : CIELO; };
  function ir(vista: string, ya = false) {
    const [t, p] = VISTAS[vista] ?? VISTAS.barco, a = V(t[0], t[1], t[2]), b = V(p[0], p[1], p[2]).sub(a).multiplyScalar(Math.max(1, 1.45 / cam.aspect)).add(a);
    abrir(ADENTRO.has(vista));
    if (ya || quieto) { ctl.target.copy(a); cam.position.copy(b); vuelo = null; } else vuelo = { t0: performance.now(), a0: ctl.target.clone(), b0: cam.position.clone(), a, b };
  }
  const rayo = new T.Raycaster(), pt = new T.Vector2(); let desde: [number, number] | null = null;
  const tocado = (e: PointerEvent): string | undefined => {
    const r = ren.domElement.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rayo.setFromCamera(pt, cam);
    const visibles = ship.children.filter((g) => g.visible), h = rayo.intersectObjects(visibles, true).find((x) => (x.object as THREE.Mesh).isMesh);
    for (let o: THREE.Object3D | null = h?.object ?? null; o; o = o.parent) if (o.userData.id) return o.userData.id === 'casco' ? undefined : o.userData.id;
  };
  ren.domElement.addEventListener('pointerdown', (e) => { desde = [e.clientX, e.clientY]; vuelo = null; });
  ren.domElement.addEventListener('pointerup', (e) => { if (!desde || Math.hypot(e.clientX - desde[0], e.clientY - desde[1]) > 6) return; const id = tocado(e); if (id) tocar(id); });
  ren.domElement.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) stage.classList.toggle('sobre', Boolean(tocado(e))); });
  const medir = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(medir).observe(stage); medir(); ir('barco', true);
  let cerca = true; new IntersectionObserver(([x]) => { cerca = x.isIntersecting; }).observe(stage); // off screen it rests
  ren.setAnimationLoop((t) => {
    if (!cerca) return;
    if (vuelo) { const k = Math.min(1, (t - vuelo.t0) / 1100), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; ctl.target.lerpVectors(vuelo.a0, vuelo.a, e); cam.position.lerpVectors(vuelo.b0, vuelo.b, e); if (k >= 1) vuelo = null; }
    // it rides the swell it is drawn on; cut open, or for who asked for less motion, it stands still
    const s = quieto ? 0 : t / 1000, m = abierto || quieto ? null : mecer(ALTA_MAR, L, 2 * B, s);
    ship.position.y = m?.alza ?? 0; ship.rotation.set((m?.balanceo ?? 0) + INCLINA * Number(!abierto), 0, m?.cabeceo ?? 0); agua.mover(s);
    if (!quieto) { for (const b of banderas) b.ondear(s); pajaros.mover(s); }
    ctl.update(); ren.render(scene, cam);
  });
  const acercar = (f: number) => { const a = ctl.target.clone(), d = cam.position.clone().sub(a), l = T.MathUtils.clamp(d.length() * f, ctl.minDistance, ctl.maxDistance); vuelo = { t0: performance.now() - (quieto ? 1100 : 600), a0: a, b0: cam.position.clone(), a, b: a.clone().add(d.setLength(l)) }; };
  return { ir, acercar, dentro: (v) => ADENTRO.has(v) };
}
