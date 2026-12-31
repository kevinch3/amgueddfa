/**
 * The steamship Vesta (Scott & Co., Greenock, 1881) in 3D, in metres: x towards the bow, 0 at the middle of the register
 * length, y up from the waterline, z to starboard.
 *
 * Measured: length, beam and depth, 112.1 x 12.0 x 8.4 m (the ship's register, by way of Clydeships).
 * From two photographs of the National Museums Liverpool (her side, B/HAR/13/36 and 40, and her bow), most likely of 1889-1898, after the voyage of 1886;
 * both cameras were solved together: the masts, the funnel and their rake, the houses, the yard, the derricks, the boats and
 * the rails. They were taken in port: here the derricks are down and the yard nearly square, as at sea.
 * From the letters of 1886 (Y Celt): what she carried and what happened on board.
 * By eye: the draught, the colours, the stern under water, the smoke, everything inside, how the cargo lay and where each
 * scene took place. The upper deck inside is empty on purpose: nobody says where they slept or ate.
 *
 * The starboard half is taken off by a clipping plane, not by hiding groups: whatever is drawn while `corta` is set is cut.
 */
import * as THREE from 'three';
import { montarBarco, type Escena, type Vistas } from './escena';
import { humo, type Aire } from './humo';
import { fundir } from '../lugares/fundir';
import { mar } from '../lugares/mar';
import type { Ola } from '../lugares/olas';
const T = THREE; type V3 = THREE.Vector3; type G = THREE.Group; type Curva = (a: number, b: number) => V3;
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const PARTES = ['casco', 'velas', 'maquinas', 'botes', 'borda', 'timon', 'cubierta', 'bodega'] as const;
/** Sizes and places, metres. */
export const M = { L: 112.1, manga: 12, puntal: 8.4, FB: 3.2, FONDO: 0.6, proaLanza: 1.26, popaVuela: 4.4, arrPopa: 1.2, arrProa: 1.8, xm: -26.4, xf: 28.1, hm: 35.5, hf: 36.6, caida: 0.11, xfu: -5.6, hfu: 11.3, puenteA: -18.1, puenteB: 12.5, hPuente: 2.07, toldilla: -36, castillo: 39.6, hCastillo: 1.8 };

/** What each view looks at, and from where. */
export const VISTAS: Vistas = {
  barco: [[1, 13.5, 0], [67, 25, 130]], costado: [[-2, 16, 0], [-2, 16, 158]], abierto: [[-2, 13, 0], [5, 30, 151]],
  casco: [[34, 4, 0], [84, 11, 50]], velas: [[27, 17, 0], [58, 17, 58]], maquinas: [[-7, 6, 0], [6, 14, 50]], botes: [[-7.5, 7.6, 3], [2, 18, 38]],
  borda: [[-30.5, 4.7, 3.5], [-26, 11.5, 23]], timon: [[-38, 4.5, 0], [-32, 28, 42]], cubierta: [[21.5, 4.6, 3], [27, 12.5, 24]], bodega: [[20, 0.6, -1], [25, 7, 43]],
};
const ADENTRO = new Set(['abierto', 'maquinas', 'bodega']), GENERALES = new Set(['barco', 'costado', 'abierto']);
/** A calm sea: she is far longer than its waves. */
const CALMA: Ola[] = [{ hacia: [-0.82, 0.57], largo: 38, alto: 0.34 }, { hacia: [-0.45, -0.89], largo: 21, alto: 0.18 }, { hacia: [-0.98, 0.2], largo: 11, alto: 0.08 }];
/** The wind of each view: engines stopped for the burial and for the boat, a fair wind for the sails; the rest, under way. */
export const AIRE: Record<string, Aire> = { velas: 'favor', borda: 'parado', botes: 'parado' };
/** The smoke is hidden in the cut hull, but for the card of the funnel. */
export const conHumo = (vista: string): boolean => !ADENTRO.has(vista) || vista === 'maquinas';

/** The ship as a group, already joined by material. `abrir` cuts her; `izadas`: the sails, set only for the 7th of July. */
export interface Vesta { ship: G; g: Record<string, G>; abrir: (v: boolean) => void; izadas: G; eslora: number; manga: number }

export function construirVesta(): Vesta {
  const { L, FB } = M, KEEL = FB - M.puntal - M.FONDO, B = M.manga / 2;
  const ship = new T.Group(), g = Object.fromEntries([...PARTES, 'gente', 'dentro', 'izadas', 'corte'].map((k) => { const o = new T.Group(); o.userData.id = k; ship.add(o); return [k, o]; })) as Record<string, G>;
  /** Closed: the plane is far away. Open: it takes off the starboard half of whatever is drawn with a `corta` ink or fill. */
  const plano = new T.Plane(V(0, 0, -1), 1e4), clip = [plano];
  const mats = new Map<string, THREE.Material>(), lam = (c: number, corta: boolean) => { const k = `${c}${corta}`; if (!mats.has(k)) mats.set(k, new T.MeshLambertMaterial({ color: c, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: corta ? clip : null })); return mats.get(k)!; };
  const tintas = new Map<string, THREE.LineBasicMaterial>(), tinta = (c: number, corta: boolean) => { const k = `${c}${corta}`; if (!tintas.has(k)) tintas.set(k, new T.LineBasicMaterial({ color: c, clippingPlanes: corta ? clip : null })); return tintas.get(k)!; };
  let corta = true; // the brush: whether what is drawn next is cut away
  const INK = 0x22282b, SOFT = 0x8b8f86, ROPE = 0x55534a, HIERRO = 0x363d40, BLANCO = 0xf1e8d2, TABLA = 0xe6d8b8, MADERA = 0xb08a5a, OSCURO = 0x4b5356, GRIS = 0x6a7274;
  const put = (o: G, geo: THREE.BufferGeometry, c: number, edges = true, e = INK) => { o.add(new T.Mesh(geo, lam(c, corta))); if (edges) o.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), tinta(e, corta))); };
  const box = (o: G, w: number, h: number, d: number, x: number, y: number, z: number, c: number, e = INK) => put(o, new T.BoxGeometry(w, h, d).translate(x, y, z), c, true, e);
  const line = (o: G, p: V3[], c = INK) => o.add(new T.Line(new T.BufferGeometry().setFromPoints(p), tinta(c, corta)));
  const segs = (o: G, p: V3[], c = ROPE) => o.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(p), tinta(c, corta)));
  const palo = (o: G, a: V3, b: V3, r0: number, r1: number, c = MADERA, n = 8, edges = false) => { const d = b.clone().sub(a), geo = new T.CylinderGeometry(r1, r0, d.length(), n).translate(0, d.length() / 2, 0); geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate(a.x, a.y, a.z); put(o, geo, c, edges); };
  const grid = (f: Curva, nu: number, nv: number) => { const p: number[] = [], ix: number[] = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const v = f(i / nu, j / nv); p.push(v.x, v.y, v.z); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; ix.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); return q; };

  /* ---- hull: a long box with a straight stem, a round counter and little sheer ---- */
  const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), suave = (v: number) => { const k = cl(v); return k * k * (3 - 2 * k); };
  const deckY = (x: number) => { const u = x / (L / 2); return FB + (u < 0 ? M.arrPopa : M.arrProa) * u * u; };
  const xa = (y: number) => -L / 2 + 1.2 - (M.popaVuela + 1.2) * suave((y + 1.4) / 7.7) ** 0.8, xp = (y: number) => L / 2 - 0.45 + (M.proaLanza + 0.5) * cl((y - KEEL) / 13);
  const W = (u: number, y: number) => { const h = suave((y - KEEL - 1) / 9), q = cl((y - KEEL) / 2.6), pantoque = (1 - (1 - q) ** 3.5) ** (1 / 3.5), dp = cl(u / 0.2), da = cl((1 - u) / 0.27); return B * pantoque * (1 - (1 - dp) ** 2) ** (1.7 - 1.25 * h) * (1 - (1 - da) ** 2.1) ** (1.25 - 0.45 * h); };
  const P = (u: number, y: number, s: number) => V(xa(y) + (xp(y) - xa(y)) * u, y, s * W(u, y)), U = (x: number, y: number) => cl((x - xa(y)) / (xp(y) - xa(y))), half = (x: number, y: number) => W(U(x, y), y);
  const PX = (x: number, y: number, s: number, d = 0) => V(x, y, s * (half(x, y) + d)); // on the shell at a given x
  const EX = (k: number) => cl(k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2) * 0.5 + k * 0.5; // more stations towards the ends
  const casco = g.casco; g.corte.userData.id = 'casco';
  for (const s of [-1, 1]) {
    const yTop = (u: number) => { let y = FB; for (let i = 0; i < 3; i++) y = deckY(xa(y) + (xp(y) - xa(y)) * u); return y; };
    put(s > 0 ? g.corte : casco, grid((u, k) => P(EX(u), KEEL + (0 - KEEL) * k ** 2.2, s), 56, 9), 0x8a7a70, false);
    put(casco, grid((u, k) => { const e = EX(u); return P(e, yTop(e) * k, s); }, 56, 4), HIERRO, false);
    const tira = (a: number, b: number, h0: number, h1: number, c = HIERRO, n = 24) => put(casco, grid((u, k) => { const x = a + (b - a) * u, y = deckY(x) + h0 + (h1 - h0) * k; const x2 = cl(x, xa(y), xp(y)); return PX(x2, y, s); }, n, 1), c, false);
    // raised parts carry the shell up; ends follow the stern and the stem exactly
    const punta = (popa: boolean, a: number, h: number) => { const n = 26, f = (k: number, t: number) => { const y0 = deckY(popa ? xa(FB + 1.2) : xp(FB + 1.8)), e = EX(k), x0 = popa ? xa(y0) : a, x1 = popa ? a : xp(y0), x = x0 + (x1 - x0) * e, y = deckY(x) + h * t; const u = popa ? e * U(a, y) : U(a, y) + (1 - U(a, y)) * e; return P(u, y, s); }; put(casco, grid(f, n, 1), HIERRO, false); line(casco, Array.from({ length: n + 1 }, (_, i) => f(i / n, 1))); put(casco, grid((k, t) => { const v = f(k, 1); v.z -= s * Math.min(Math.abs(v.z), 0.22) * t; v.y += 0.04; return v; }, n, 1), BLANCO, false); return f; };
    punta(true, M.toldilla, 1.55); const fc = punta(false, M.castillo, M.hCastillo);
    tira(M.puenteA, M.puenteB, 0, M.hPuente);
    put(casco, grid((u, k) => { const x = M.castillo - 1.7 * (1 - u), y = deckY(x) + M.hCastillo * k * u ** 2.2; return PX(x, y, s); }, 8, 1), HIERRO, false); // the bulwark sweeps up to the forecastle
    // decks
    put(casco, grid((u, k) => { const e = EX(u), y = yTop(e), v = P(e, y, s); v.z *= k; v.y -= 0.04; return v; }, 56, 1), TABLA, false);
    put(casco, grid((u, k) => { const v = fc(u, 1); v.z *= k; v.y -= 0.02; return v; }, 26, 1), TABLA, false);
    put(casco, grid((u, k) => { const x = M.puenteA + (M.puenteB - M.puenteA) * u, y = deckY(x) + M.hPuente, v = PX(x, y, s); v.z *= k; return v; }, 24, 1), TABLA, false);
    for (const x of [M.puenteA, M.puenteB]) put(casco, grid((a, k) => { const y = deckY(x) + M.hPuente * k; return V(x, y, s * a * half(x, y)); }, 1, 1), BLANCO, true);
    put(casco, grid((a, k) => { const y = deckY(M.castillo) + M.hCastillo * k; return V(M.castillo, y, s * a * half(M.castillo, y)); }, 1, 1), BLANCO, true);
    // the lines painted or riveted along the side
    const larga = (dy: number, a: number, b: number, c: number, d = 0.03) => line(casco, Array.from({ length: 61 }, (_, i) => { const x = a + (b - a) * i / 60, y = deckY(x) + dy, x2 = cl(x, xa(y) + 0.05, xp(y) - 0.05); return PX(x2, y, s, d); }), c);
    larga(0, -60, 56.6, 0xe9dfc6); larga(M.hPuente, M.puenteA, M.puenteB, 0xe9dfc6); larga(1.0, M.puenteA, M.puenteB, 0x6b7578); larga(0.95, M.castillo, 56.8, 0x6b7578); larga(-1.4, -55, 55, 0x566063, 0.015);
    line(casco, Array.from({ length: 81 }, (_, i) => { const v = P(i / 80, 0, s); v.z += s * 0.02; return v; }));
    for (const x of [M.puenteA, M.puenteB]) line(casco, [PX(x, deckY(x), s, 0.03), PX(x, deckY(x) + M.hPuente, s, 0.03)]);
    // sidelights of the bridge, seen in the closer picture
    for (let i = 0; i < 14; i++) { const x = -16.8 + i * 2.05, y = deckY(x) + 1.45; put(casco, new T.CircleGeometry(0.17, 8).rotateY(s > 0 ? 0 : Math.PI).translate(x, y, s * (half(x, y) + 0.03)), 0xcfd8d6, false); }
    // rails: stanchions and two bars
    const baranda = (a: number, b: number, h: (x: number) => number, z: (x: number) => number, alto = 1.05, c = 0xf4ecd8) => { const n = Math.max(2, Math.round(Math.abs(b - a) / 1.6)), p: V3[] = []; const at = (i: number, y: number) => { const x = a + (b - a) * i / n; return V(x, h(x) + y, s * z(x)); }; for (let i = 0; i <= n; i++) { p.push(at(i, 0), at(i, alto)); if (i < n) for (const y of [alto * 0.5, alto]) p.push(at(i, y), at(i + 1, y)); } segs(casco, p, c); };
    const oscura = 0x59605f; baranda(M.toldilla, M.puenteA, deckY, (x) => half(x, deckY(x)) - 0.12, 1.05, oscura); baranda(M.puenteB, M.castillo, deckY, (x) => half(x, deckY(x)) - 0.12, 1.05, oscura);
    baranda(M.puenteA, 11.8, (x) => deckY(x) + M.hPuente, (x) => half(x, FB) - 0.12, 1.05, oscura); baranda(M.castillo + 0.3, 55.8, (x) => deckY(x) + M.hCastillo, (x) => Math.max(0.05, half(x, deckY(x) + M.hCastillo) - 0.15), 1.05, oscura);
    baranda(-50, M.toldilla, () => 7.05, () => 4.7, 0.95, oscura);
    // anchor
    const y = deckY(53) - 0.2; put(casco, new T.TorusGeometry(0.34, 0.09, 6, 14).translate(55.2, y, s * (half(55.2, y) + 0.05)), OSCURO, false);
    const ax = 51.2, ay = deckY(ax) + M.hCastillo, az = s * (half(ax, ay) + 0.12); palo(casco, V(ax, ay - 2.4, s * (half(ax, ay - 2.4) + 0.14)), V(ax, ay + 0.6, az), 0.1, 0.1, OSCURO);
  }
  line(casco, Array.from({ length: 22 }, (_, i) => { const y = KEEL + i / 21 * (deckY(56) + M.hCastillo - KEEL); return V(xp(y) + 0.02, y, 0); })); line(casco, Array.from({ length: 22 }, (_, i) => { const y = KEEL + i / 21 * (deckY(-58) + 1.55 - KEEL); return V(xa(y) - 0.02, y, 0); }));
  corta = false;
  // the screw turns in its aperture behind the hull; the rudder hangs on a post that runs from the keel up into the counter
  const xt = -L / 2 - 0.75, xh = -L / 2 + 0.25;
  { const s = new T.Shape([[-2.3, KEEL + 0.35], [0, KEEL + 0.15], [0, 1.15], [-0.55, 1.35], [-2.3, -0.1]].map(([a, b]) => new T.Vector2(a, b))); put(casco, new T.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }).translate(xt - 0.12, 0, -0.12), OSCURO); }
  palo(casco, V(xt, KEEL + 0.05, 0), V(xt, 2.0, 0), 0.16, 0.16, HIERRO, 8); box(casco, 2.4, 0.3, 0.3, xt + 1.1, KEEL + 0.15, 0, HIERRO);
  palo(casco, V(xh + 1, -2.6, 0), V(xh - 0.35, -2.6, 0), 0.34, 0.2, MADERA, 12);
  for (let i = 0; i < 4; i++) put(casco, new T.CircleGeometry(1, 14).scale(0.48, 0.95, 1).rotateY(Math.PI / 2 - 0.5).translate(0, 1.15, 0).rotateX(i * Math.PI / 2 + 0.4).translate(xh, -2.6, 0), MADERA);

  /* ---- houses ---- */
  corta = true; const D = (x: number) => deckY(x), cub = g.cubierta, bot = g.botes, tim = g.timon, HP = (x: number) => D(x) + M.hPuente;
  // poop: a low white house under a wide roof, with boats and rails above; the steering gear in its box right aft
  box(casco, 13.6, 3.3, 7.6, -43.2, 5.25, 0, BLANCO); box(casco, 14.8, 0.16, 9.6, -43.2, 6.97, 0, 0xc9ab7c); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) put(casco, new T.CircleGeometry(0.2, 8).rotateY(s > 0 ? 0 : Math.PI).translate(-48.6 + i * 2.1, 5.9, s * 3.83), 0x6d7a7e, false); segs(casco, Array.from({ length: 16 }, (_, i) => V(-50 + (i >> 1) * 1.95, i % 2 ? 6.9 : D(-43), s * 4.7)), 0x59605f); }
  box(tim, 3.9, 2.15, 2.6, -56.6, D(-56.6) + 1.03, 0, 0x8a6f4e); box(tim, 4.1, 0.1, 2.8, -56.6, D(-56.6) + 2.15, 0, 0xc9ab7c);
  // bridge: two levels, white, with the open navigating deck above
  box(bot, 8.6, 2.35, 8.4, 7.5, HP(7.5) + 1.17, 0, BLANCO); box(bot, 11, 0.16, 10.8, 6.9, HP(7.5) + 2.42, 0, 0xc9ab7c);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(bot, 0.9, 0.75, 0.05, 4.1 + i * 1.7, HP(7.5) + 1.45, s * 4.22, 0x8d9ea4); for (let i = 0; i < 5; i++) box(bot, 0.05, 0.75, 0.95, 11.82, HP(7.5) + 1.45, -3.2 + i * 1.6, 0x8d9ea4);
  for (const z of [-2.6, 2.6]) box(bot, 0.06, 1.75, 0.8, M.puenteB + 0.04, D(12.5) + 0.95, z, 0x8a6f4e);
  { const y = HP(7.5) + 2.5, p: V3[] = [], e = [[1.6, -5.2], [12.2, -5.2], [12.2, 5.2], [1.6, 5.2], [1.6, -5.2]]; for (let k = 0; k < 4; k++) { const [x0, z0] = e[k], [x1, z1] = e[k + 1], n = 7; for (let i = 0; i < n; i++) { const a = V(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n), b = V(x0 + (x1 - x0) * (i + 1) / n, y, z0 + (z1 - z0) * (i + 1) / n); p.push(a, a.clone().setY(y + 1.05)); for (const h of [0.5, 1.05]) p.push(a.clone().setY(y + h), b.clone().setY(y + h)); } } segs(bot, p, 0x59605f); }
  // wheel and binnacle on the navigating deck, and the chain that ran aft along the port and starboard side of the deck
  corta = false; { const y = HP(7.5) + 2.5; put(tim, new T.TorusGeometry(0.75, 0.06, 6, 20).rotateY(Math.PI / 2).translate(7.4, y + 0.95, 0), 0x8a6f4e, false); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; palo(tim, V(7.4, y + 0.95 + 0.95 * Math.sin(a), 0.95 * Math.cos(a)), V(7.4, y + 0.95 - 0.95 * Math.sin(a), -0.95 * Math.cos(a)), 0.035, 0.035, 0x8a6f4e, 5); } palo(tim, V(8.6, y, 0), V(8.6, y + 1.15, 0), 0.22, 0.16, MADERA, 8); }
  corta = true; const cadena: V3[] = []; for (const s of [-1, 1]) { const pts = [V(7.4, HP(7) + 0.08, s * 4.75), V(M.puenteA + 0.1, HP(-18) + 0.08, s * 4.75), V(M.puenteA - 0.25, D(-18.4) + 0.12, s * 4.75), V(M.toldilla, D(-36) + 0.12, s * 4.35), V(-50.6, D(-50.6) + 0.12, s * 4.15), V(-54.6, D(-54.6) + 1.0, s * 1.1)]; for (let k = 0; k < 5; k++) palo(tim, pts[k], pts[k + 1], 0.055, 0.055, 0x7a4a34, 4); cadena.push(...pts); }
  // engine casing, ventilators, funnel
  const maq = g.maquinas; box(maq, 5.4, 1.45, 4.4, -14.2, HP(-14) + 0.72, 0, BLANCO); box(maq, 5.8, 0.18, 4.8, -14.2, HP(-14) + 1.52, 0, OSCURO); box(maq, 3, 1.5, 4.2, 1.3, HP(1) + 0.75, 0, BLANCO); box(maq, 7.4, 0.5, 4.6, -5.4, HP(-5) + 0.25, 0, OSCURO);
  corta = false; const viento = (x: number, y: number, z: number, h: number) => { palo(maq, V(x, y, z), V(x, y + h, z), 0.24, 0.24, GRIS, 8); put(maq, new T.SphereGeometry(0.27, 12, 8).translate(x, y + h, z), GRIS, false); put(maq, new T.CylinderGeometry(0.5, 0.25, 0.6, 18).rotateZ(-Math.PI / 2).translate(x + 0.3, y + h + 0.04, z), GRIS); };
  for (const [x, z, h] of [[-10.6, -2.4, 3.2], [-10.6, 2.4, 3.2], [-8.9, -1.6, 3.5], [-8.9, 1.6, 3.5], [-0.4, 1.7, 3.0], [-0.4, -1.7, 3.0]]) viento(x, HP(x), z, h);
  { const a = V(M.xfu, HP(M.xfu) + 0.1, 0), t = Math.tan(M.caida), b = V(M.xfu - t * M.hfu, a.y + M.hfu, 0); palo(maq, a, b, 1.42, 1.42, GRIS, 24, true); palo(maq, b.clone(), V(b.x - 0.02, b.y + 0.12, 0), 1.5, 1.5, OSCURO, 24, true); palo(maq, V(a.x + 1.48, a.y, 0.4), V(b.x + 1.48, b.y + 0.35, 0.4), 0.14, 0.14, OSCURO, 6); for (const s of [-1, 1]) segs(maq, [V(b.x, b.y - 1, s * 1.4), V(0.6, HP(0), s * 5.6), V(b.x, b.y - 1, s * 1.4), V(-10, HP(-10), s * 5.6)]); }

  /* ---- boats: two by the casing, two on the poop ---- */
  const bote = (x: number, y: number, z: number, m: number) => { const f = (u: number, k: number) => { const a = u * 2 - 1, w = (1 - a * a) ** 0.6 * 0.3 * m; return V(x + a * m, y + 0.85 * (1 - Math.sin(k * Math.PI) ** 0.7) + 0.25 * a * a, z + Math.cos(k * Math.PI) * w); }; put(bot, grid(f, 14, 8), 0xf4ecd8, false); for (const k of [0, 1]) line(bot, Array.from({ length: 15 }, (_, i) => f(i / 14, k))); for (const a of [-0.4, 0, 0.4]) box(bot, 0.22, 0.05, 0.5 * m, x + a * m, y + 0.62, z, MADERA, SOFT); };
  { const p: V3[] = []; for (const [x, a, b] of [[-50, -4.7, 4.7], [-36, -4.7, -0.5], [-36, 0.5, 4.7]]) { const n = Math.round((b - a) / 1.6); for (let i = 0; i <= n; i++) { const z = a + (b - a) * i / n; p.push(V(x, 7.05, z), V(x, 8, z)); } for (const y of [7.52, 8]) p.push(V(x, y, a), V(x, y, b)); } segs(bot, p, 0x59605f); }
  for (const s of [-1, 1]) for (const [x, y0, z, m] of [[-14, HP(-14), 4.35, 3.6], [-44.2, 7.05, 3.45, 2.7]]) { bote(x, y0 + 0.42, s * z, m);
    for (const d of [-0.72, 0.72]) { const q = [V(x + d * m, y0, s * (z + 0.32 * m)), V(x + d * m, y0 + 2.1, s * (z + 0.32 * m)), V(x + d * m, y0 + 2.6, s * (z + 0.18 * m)), V(x + d * m, y0 + 2.65, s * z)]; for (let k = 0; k < 3; k++) palo(bot, q[k], q[k + 1], 0.06, 0.06, OSCURO, 6); segs(bot, [q[3], V(x + d * m, y0 + 1.3, s * z)]); }
    for (const d of [-0.36, 0.36]) box(bot, 0.22, 0.55, 0.24 * m, x + d * m, y0 + 0.27, s * z, MADERA, SOFT); }

  /* ---- deck gear ---- */
  for (const [x, w] of [[-33.8, 6], [-22, 3.6], [19.6, 6], [33.2, 5]]) { box(cub, w, 0.85, 4.6, x, D(x) + 0.42, 0, 0x7d8483); box(cub, w + 0.1, 0.1, 4.7, x, D(x) + 0.9, 0, 0xc9ab7c); for (let i = -1; i <= 1; i++) line(cub, [V(x + i * w / 3.4, D(x) + 0.97, -2.3), V(x + i * w / 3.4, D(x) + 0.97, 2.3)], SOFT); }
  corta = false; const guinche = (x: number) => { box(cub, 1.2, 0.35, 2, x, D(x) + 0.2, 0, OSCURO); put(cub, new T.CylinderGeometry(0.36, 0.36, 2.2, 18).rotateX(Math.PI / 2).translate(x, D(x) + 0.75, 0), GRIS); }; for (const x of [-29.4, -24.4, 25.4, 30]) guinche(x);
  corta = true; { const y = D(41) + M.hCastillo; box(cub, 2.4, 1.6, 2.6, 41.3, y + 0.8, 0, BLANCO); put(cub, new T.CylinderGeometry(0.5, 0.65, 0.95, 18).translate(44, D(44) + M.hCastillo + 0.5, 0), OSCURO); put(cub, new T.CylinderGeometry(0.4, 0.4, 2.6, 18).rotateX(Math.PI / 2).translate(48.4, D(48.4) + M.hCastillo + 0.6, 0), OSCURO); for (const s of [-1, 1]) box(cub, 0.5, 1.05, 0.2, 48.4, D(48.4) + M.hCastillo + 0.5, s * 1.15, OSCURO);
    const pc = D(50.4) + M.hCastillo; palo(cub, V(50.4, pc, 0), V(50.4, 9.7, 0), 0.22, 0.16, OSCURO, 10); palo(cub, V(50.4, 9.5, 0), V(52.6, 10, 0), 0.12, 0.08, OSCURO, 8); segs(cub, [V(50.4, 9.7, 0), V(52.6, 10, 0)]); }

  /* ---- masts, yard, derricks, rigging ---- */
  // At sea: derricks lowered on their rests and the yard nearly square. The photographs, taken in port, show the derricks up.
  // No ratlines: none can be made out in either photograph.
  corta = false; const ve = g.velas, t = Math.tan(M.caida), en = (x: number, h: number, z = 0) => V(x - t * h, FB + h, z), PALO = 0xbd9a68, CABO = 0x7f7c70;
  palo(ve, en(M.xf, KEEL + 1 - FB), en(M.xf, 20.6), 0.44, 0.35, PALO, 14); palo(ve, en(M.xf, 20.6), en(M.xf, 23), 0.3, 0.27, PALO, 14); // lower mast and its head
  for (const [h0, h1, r0, r1] of [[20.2, 29.1, 0.26, 0.19], [29.1, 34.1, 0.17, 0.12], [34.1, M.hf, 0.08, 0.05]]) palo(ve, en(M.xf + 0.5, h0), en(M.xf + 0.5, h1), r0, r1, PALO, 12); for (const [h, r] of [[29.1, 0.27], [34.1, 0.18]]) palo(ve, en(M.xf + 0.5, h - 0.13), en(M.xf + 0.5, h + 0.13), r, r, OSCURO, 12); // topmast, stepped just forward of the head
  box(ve, 1.7, 0.14, 2.4, M.xf + 0.2 - t * 20.6, FB + 20.6, 0, PALO); box(ve, 1.15, 0.22, 0.64, M.xf + 0.24 - t * 22.8, FB + 22.8, 0, OSCURO);
  palo(ve, en(M.xm, -6.07), en(M.xm, 19.4), 0.42, 0.31, PALO, 14); palo(ve, en(M.xm, 19.4), en(M.xm, M.hm), 0.31, 0.09, PALO, 14); palo(ve, en(M.xm, 19.25), en(M.xm, 19.55), 0.38, 0.38, OSCURO, 14); // it stands on the shaft tunnel
  const verga = en(M.xf, 16.3).add(V(0.62, 0, 0)), br = 0.3, yv = (k: number, dy = 0) => V(verga.x + k * 8.5 * Math.sin(br), verga.y + dy, k * 8.5 * Math.cos(br)); palo(ve, yv(0), yv(1), 0.2, 0.09, PALO, 10); palo(ve, yv(0), yv(-1), 0.2, 0.09, PALO, 10); segs(ve, [yv(0.97), en(M.xf, 22.8), yv(-0.97), en(M.xf, 22.8)], CABO);
  const pico = [en(M.xf - 0.35, 15.4), V(19.3, FB + 18.8, 0)]; palo(ve, pico[0], pico[1], 0.13, 0.08, PALO, 10); segs(ve, [pico[1], en(M.xf, 21.5)], CABO); // standing gaff, in both photographs
  const pluma = (a: V3, b: V3, apoyo?: number) => { palo(ve, a, b, 0.17, 0.11, PALO, 10); if (apoyo !== undefined) { const p = a.clone().lerp(b, 0.96); palo(ve, V(p.x, apoyo, p.z), V(p.x, p.y - 0.1, p.z), 0.07, 0.07, OSCURO, 6); } };
  pluma(V(M.xm - 0.7, FB + 1.6, 0), V(-41.6, 8.9, 0), 7.05); pluma(V(M.xm + 0.3, FB + 1.6, 0), V(-16.5, 7.4, 0), 6.96); pluma(V(M.xf - 0.7, FB + 1.6, 0), V(12.75, 6.1, 0), D(13)); pluma(V(M.xf + 0.3, FB + 1.6, 0), V(40.2, 7.95, 0), D(39.7) + M.hCastillo); for (const x of [17.2, 26.5]) palo(ve, V(x, D(x), 5.4), V(x, D(x) + 0.3, 5.4), 0.12, 0.08, OSCURO, 6); palo(ve, V(17, D(17) + 0.45, 5.4), V(26.7, D(27) + 0.45, 5.4), 0.17, 0.11, PALO, 10); // the small one, to starboard as in the photographs
  for (const [x, h, hc, n] of [[M.xm, 19.3, 28, 5], [M.xf, 20.6, 29.1, 6]]) for (const s of [-1, 1]) { corta = s > 0; const pie = (d: number) => { const q = x - d; return V(q, D(q) + 0.1, s * (half(q, D(q)) - 0.1)); }, cab = en(x, h, s * 0.36), p: V3[] = []; for (let i = 0; i < n; i++) p.push(pie(0.3 + i * 0.72), cab); for (const d of [4.4, 5.1]) p.push(pie(d), en(x + (x > 0 ? 0.5 : 0), hc, s * 0.15)); segs(ve, p, CABO); }
  // stays: from the topmast band to the stemhead; from the crosstrees to a stout post on the forecastle; from the mainmast collar to the casing roof
  corta = false; const roda = V(56, D(56) + M.hCastillo, 0), poste = V(45.8, 9.2, 0); palo(ve, V(45.8, D(45.8) + M.hCastillo, 0), V(45.8, 9.35, 0), 0.24, 0.2, OSCURO, 10);
  segs(ve, [en(M.xf + 0.5, 29.1), roda, en(M.xf + 0.4, 20.3), poste, en(M.xm, 19.4), V(-13, HP(-13) + 1.6, 0)], CABO);
  // sails: only in the view that tells of the 7th of July
  const iz = g.izadas, tela = (f: Curva, n = 8) => { put(iz, grid(f, n, 8), 0xf7f1e2, false); for (const k of [0, 1]) { line(iz, Array.from({ length: 13 }, (_, i) => f(i / 12, k))); line(iz, Array.from({ length: 13 }, (_, i) => f(k, i / 12))); } for (let i = 1; i < 8; i++) line(iz, Array.from({ length: 9 }, (_, j) => f(i / 8, j / 8)), 0xcfc4a6); };
  tela((a, k) => { const q = yv((a * 2 - 1) * 0.94, -0.25 - (1 - k) * 11.2); q.x += t * (1 - k) * 11.2 + 0.3; const c = 1.5 * Math.sin(Math.PI * (0.1 + 0.9 * k)) * (1 - (2 * a - 1) ** 2 * 0.5); q.x += c * Math.cos(br); q.z -= c * Math.sin(br); return q; });
  tela((a, k) => { const lo = en(M.xf - 0.3, 3.6).lerp(V(17.6, FB + 4.4, -1.2), a), hi = pico[0].clone().lerp(pico[1], a), v = lo.lerp(hi, k); v.z -= 0.8 * Math.sin(Math.PI * k) * Math.sin(Math.PI * a); return v; });
  tela((a, k) => { const tack = V(45.2, 9.05, 0), clew = V(33.5, FB + 5.6, -1.2), v = tack.lerp(clew, a).lerp(en(M.xf + 0.4, 20.1), k * 0.97); v.z -= 1.0 * Math.sin(Math.PI * k) * Math.sin(Math.PI * a) ; return v; });

  { const e = (k: number) => yv(k, -11.45).add(V(t * 11.2 + 0.3, 0, 0)); segs(iz, [V(33.5, FB + 5.6, -1.2), V(30.5, D(30.5) + 1, -5.7), V(17.6, FB + 4.4, -1.2), V(13.5, D(13.5) + 1, -5.7), e(-0.94), V(40.5, D(40) + 2.6, -5.2), e(0.94), V(40.5, D(40) + 2.6, 5.2), e(-0.94), V(15, D(15) + 1, -5.7), e(0.94), V(15, D(15) + 1, 5.7)], CABO); }

  /* ---- people, 1.70 m: a few of the 465, for scale ---- */
  const ropa = [0x5b6b74, 0x7a5148, 0x5f6b4f, 0x8a7550, 0x4d4a55, 0x9a8f7a];
  const persona = (o: G, x: number, y: number, z: number, i: number, h = 1.7) => { const s = h / 1.7, dama = i % 2; put(o, new T.CylinderGeometry(0.15 * s, (dama ? 0.34 : 0.19) * s, 1.38 * s, 7, 1, true).translate(x, y + 0.69 * s, z), ropa[i % 6], false); put(o, new T.SphereGeometry(0.135 * s, 7, 5).translate(x, y + 1.51 * s, z), 0xe2c3a4, false); put(o, dama ? new T.SphereGeometry(0.155 * s, 7, 4, 0, 7, 0, 1.6).translate(x, y + 1.53 * s, z) : new T.CylinderGeometry(0.09 * s, 0.17 * s, 0.13 * s, 7).translate(x, y + 1.64 * s, z), dama ? 0x4a3d38 : 0x2f3130, false); };
  corta = true; const ge = g.gente;
  // the Sunday service in the fore well: rows before the preacher
  persona(cub, 24.4, D(24), 3.9, 4); for (let i = 0; i < 24; i++) { const x = 22.4 - (i % 8) * 0.92 - (i >> 3) * 0.3, z = 2.9 + (i >> 3) * 0.95; persona(cub, x, D(x), z + 0.12 * Math.sin(i * 2.3), i * 5 + 1, i % 5 === 2 ? 1.15 : 1.7); }
  // the burial at the rail, aft: four bearers, the minister, the parents, nobody else near
  const bo = g.borda; for (const [x, z, i] of [[-31.3, 5.0, 0], [-30.5, 5.0, 2], [-31.3, 4.0, 4], [-30.5, 4.0, 2], [-29.2, 4.6, 4], [-28.6, 3.7, 1], [-28.1, 3.9, 0], [-32.8, 3.8, 3], [-33.3, 3.4, 2], [-32.6, 3.0, 5]]) persona(bo, x, D(x), z, i);
  for (const [x, z, i, h] of [[-21, 4.6, 1], [-20.2, 4.8, 3, 1.1], [15, -3.6, 0], [16.2, -4.2, 3], [36, 3.2, 2], [36.8, 3.6, 1], [37.2, 3, 3, 1.2], [33, -3.6, 5], [-27, -4, 2], [-25.6, -4.3, 1]] as number[][]) persona(ge, x, D(x), z, i, h);
  for (const [x, z, i] of [[9.8, 2.4, 0], [6.3, 0, 2], [10.4, -2.6, 4]]) persona(ge, x, HP(7.5) + 2.5, z, i); for (const [x, z, i, h] of [[-3, 4.4, 1], [-2.2, 4.7, 3, 1.2], [0.6, 4.6, 2], [-9, 4.6, 5]] as number[][]) persona(ge, x, HP(x), z, i, h); for (const [x, z, i] of [[44, 2, 0], [48.8, -1.5, 2], [52.5, 0.8, 4]]) persona(ge, x, D(x) + M.hCastillo, z, i);

  /* ---- inside: only the port half is drawn ---- */
  corta = false; const H = g.bodega, I = g.dentro, TD = FB - 2.45, SO = KEEL + 0.95, MAMP = [-49, -19.5, 2, 26, 47], semi = (o: G, y: (x: number) => number, a: number, b: number, c: number) => { const n = 24, z = (x: number) => -half(x, y(x)) * 0.985; put(o, grid((i, k) => { const x = a + (b - a) * i; return V(x, y(x), z(x) * k); }, n, 1), c, false); line(o, Array.from({ length: n + 1 }, (_, i) => { const x = a + (b - a) * i / n; return V(x, y(x), 0); })); };
  put(I, grid((u, k) => { const x = -50.5 + 102 * u, y = KEEL + 0.3 + (D(x) - 0.2 - KEEL) * k ** 1.6; const v = PX(cl(x, xa(y) + 0.4, xp(y) - 0.4), y, -1); v.z = Math.min(0, v.z * 0.97 + 0.08); return v; }, 54, 9), 0xc9c6b6, false); // the shell from inside
  for (let x = -49.6; x < 51; x += 2.6) line(I, Array.from({ length: 10 }, (_, j) => { const y = SO + (D(x) - 0.3 - SO) * j / 9; const v = PX(cl(x, xa(y) + 0.5, xp(y) - 0.5), y, -1); v.z *= 0.96; return v; }), 0x9a9b8e);
  semi(I, () => SO, -49, 47, 0xb9b39c); semi(I, (x) => TD + (D(x) - FB) * 0.8, -49, -19.5, 0xd8c79c); semi(I, (x) => TD + (D(x) - FB) * 0.8, 2, 47, 0xd8c79c);
  for (const x of MAMP) put(I, grid((a, k) => { const y = SO + (D(x) - 0.1 - SO) * k; return V(x, y, -half(x, y) * 0.975 * a); }, 1, 6), 0xaeb0a4, false), line(I, [V(x, SO, 0), V(x, D(x) - 0.1, 0)]);
  for (const [a, b] of [[-49, -19.5], [2, 47]]) for (let x = a + 1.3; x < b; x += 2.6) box(I, 0.12, 0.2, half(x, D(x) - 0.2) * 0.96, x, D(x) - 0.2, -half(x, D(x) - 0.2) * 0.48, 0x8d9087, SOFT);
  // boilers, engine, shaft: by eye
  for (const z of [-1.9]) for (const x of [-7.4, -2.6]) { put(maq, new T.CylinderGeometry(2.05, 2.05, 4.2, 20).rotateZ(Math.PI / 2).translate(x, SO + 2.4, z - 0.4), GRIS); for (const d of [-1.2, 1.2]) put(maq, new T.CylinderGeometry(2.09, 2.09, 0.12, 20).rotateZ(Math.PI / 2).translate(x + d, SO + 2.4, z - 0.4), OSCURO, false); }
  { const y0 = SO + 4.6, y1 = HP(M.xfu) + 0.1; palo(maq, V(M.xfu + Math.tan(M.caida) * (y1 - y0), y0, 0), V(M.xfu, y1, 0), 1.3, 1.3, GRIS, 24, true); box(maq, 5.2, 1, 2.6, M.xfu + 0.6, SO + 4.3, -1.35, OSCURO); }
  for (const [x, r, h] of [[-15.6, 1.15, 1.6], [-12.6, 0.7, 1.4]]) { put(maq, new T.CylinderGeometry(r, r, h, 16).translate(x, SO + 5.2, -1.3), GRIS); for (const s of [-1, 1]) { palo(maq, V(x + s * 0.6, SO + 0.3, -1.3 - 0.9), V(x + s * 0.35, SO + 4.4, -1.3 - 0.4), 0.14, 0.12, OSCURO, 6); palo(maq, V(x + s * 0.6, SO + 0.3, -0.4), V(x + s * 0.35, SO + 4.4, -0.9), 0.14, 0.12, OSCURO, 6); } palo(maq, V(x, SO + 4.4, -1.3), V(x + 0.3, SO + 1.2, -1.3), 0.1, 0.13, 0xc9c6b6, 6); }
  box(maq, 6.6, 0.5, 2.8, -14, SO + 0.25, -1.4, OSCURO); palo(maq, V(-10.8, SO + 1, -1.3), V(-19.5, SO + 0.9, 0), 0.16, 0.16, 0xc9c6b6, 8); palo(maq, V(-19.5, SO + 0.9, 0), V(xh, -2.6, 0), 0.16, 0.16, 0xc9c6b6, 8);
  { const yt = (x: number) => -3.1 + 1.1 * (-19.5 - x) / 29.5, p: V3[] = []; put(maq, grid((u, k) => { const x = -19.5 - 29.5 * u; return V(x, yt(x), k - 0.5); }, 12, 1), 0xaeb0a4, true); for (let i = 0; i <= 12; i++) { const x = -19.5 - 29.5 * i / 12; for (const z of [-0.5, 0.5]) p.push(V(x, SO, z), V(x, yt(x), z)); } segs(maq, p, 0x7d8483); }

  /* ---- the cargo: two locomotives, wagons, rails. Letters say what; how it lay, and the engines' shape, are by eye ---- */
  const riel = (x: number, y: number, z: number, l: number, nx: number, ny: number) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { box(H, l, 0.1, 0.09, x, y + 0.08 + j * 0.24, z - i * 0.22, i % 2 ? 0x7b6257 : 0x8a6d5f, 0x4f4037); } for (const d of [-0.36, 0.36]) box(H, 0.18, 0.12, nx * 0.22 + 0.2, x + d * l, y, z - (nx - 1) * 0.11, MADERA, SOFT); };
  riel(-44, SO + 0.1, -0.7, 7.3, 8, 7); riel(-36, SO + 0.1, -0.7, 7.3, 10, 9); riel(-28, SO + 0.1, -0.7, 7.3, 10, 9); riel(-36, SO + 0.1, -3.3, 7.3, 7, 6); riel(-28, SO + 0.1, -3.3, 7.3, 8, 7);
  const rueda = (x: number, y: number, z: number, r: number, c = OSCURO) => put(H, new T.CylinderGeometry(r, r, 0.12, 14).rotateX(Math.PI / 2).translate(x, y, z), c);
  const loco = (x: number) => { const y = SO + 0.28, z = -2.2, V_ = 0x5d7468; box(H, 7, 0.28, 0.3, x, y - 0.14, z + 0.75, MADERA, SOFT); box(H, 7, 0.28, 0.3, x, y - 0.14, z - 0.75, MADERA, SOFT);
    for (const d of [-1.45, 0, 1.45]) for (const s of [-0.62, 0.62]) rueda(x + d, y + 0.45, z + s, 0.45); palo(H, V(x - 1.45, y + 0.4, z + 0.72), V(x + 1.45, y + 0.4, z + 0.72), 0.05, 0.05, 0xc9c6b6, 5);
    box(H, 5.9, 0.28, 1.7, x, y + 0.98, z, 0x8a4a38); put(H, new T.CylinderGeometry(0.56, 0.56, 3.4, 16).rotateZ(Math.PI / 2).translate(x + 0.95, y + 1.72, z), V_); box(H, 2.5, 0.85, 2.0, x + 0.35, y + 1.55, z, V_); box(H, 1.5, 1.95, 2.0, x - 1.95, y + 2.1, z, V_); box(H, 1.8, 0.1, 2.25, x - 1.95, y + 3.12, z, OSCURO); box(H, 0.7, 0.55, 0.05, x - 1.95, y + 2.45, z + 1.02, 0xcfd8d6);
    palo(H, V(x + 2.2, y + 2.2, z), V(x + 2.2, y + 3.35, z), 0.17, 0.23, OSCURO, 10, true); put(H, new T.SphereGeometry(0.33, 10, 6, 0, 7, 0, 1.6).translate(x + 1, y + 2.25, z), 0xb99a4b, false); box(H, 0.18, 0.4, 1.9, x + 3, y + 0.95, z, 0x8a4a38); for (const s of [-0.6, 0.6]) palo(H, V(x + 3.05, y + 0.95, z + s), V(x + 3.4, y + 0.95, z + s), 0.12, 0.17, OSCURO, 8); segs(H, [V(x + 2.6, y + 2, z + 0.5), V(x + 4, SO, z + 1.4), V(x - 2.6, y + 1.2, z + 0.9), V(x - 4, SO, z + 1.4)]); };
  loco(8); loco(18.2);
  const vagon = (x: number, y: number, z: number) => { for (const d of [-1.1, 1.1]) for (const s of [-0.55, 0.55]) rueda(x + d, y + 0.34, z + s, 0.34); box(H, 3.9, 0.22, 1.5, x, y + 0.72, z, 0x7d5b3d); box(H, 3.7, 0.65, 0.08, x, y + 1.15, z + 0.72, MADERA); box(H, 3.7, 0.65, 0.08, x, y + 1.15, z - 0.72, MADERA); for (const d of [-1.82, 1.82]) box(H, 0.08, 0.65, 1.45, x + d, y + 1.15, z, MADERA); };
  for (const [x, k, z] of [[29.2, 0, -1.2], [33.8, 0, -1.2], [29.2, 1, -1.2], [33.8, 1, -1.2], [29.2, 0, -3.2], [33.8, 0, -3.2], [38.4, 0, -1.2], [38.4, 1, -1.2]]) vagon(x, SO + 0.05 + k * 1.75, z);
  riel(43, SO + 0.1, -0.35, 5, 5, 4); persona(H, 13.1, SO, -0.9, 0); persona(H, 41, SO, -0.5, 2);
  corta = true;
  const abrir = (v: boolean) => { plano.constant = v ? -0.015 : 1e4; I.visible = H.visible = v; g.corte.visible = !v; };
  for (const o of Object.values(g)) fundir(o); // before anything is hidden: fundir leaves hidden things alone
  abrir(false); iz.visible = false;
  return { ship, g, abrir, izadas: iz, eslora: L, manga: M.manga };
}

/** Her view: under way on a calm sea, with her smoke. */
export const montar = (stage: HTMLElement, tocar: (id: string) => void): Escena => montarBarco(stage, tocar, () => {
  const { ship, abrir, izadas, eslora, manga } = construirVesta(), nube = humo(), reducido = matchMedia('(prefers-reduced-motion: reduce)');
  const BOCA = V(M.xfu - Math.tan(M.caida) * M.hfu, M.FB + M.hPuente + M.hfu + 0.3, 0), boca = V(0, 0, 0), ENCENDIDA = 40; // she has been smoking for a while when the page opens, seconds
  return {
    ship, eslora, manga, vistas: VISTAS, adentro: ADENTRO, encuadre: (v) => (GENERALES.has(v) ? 1.6 : 1.25), camara: { cerca: 1, lejos: 1800, min: 10, max: 420, polo: 1.6 },
    sol: { sol: { azimut: 318, altura: 44 }, lejos: 140, rumbo: 215 }, olas: CALMA, agua: mar({ olas: CALMA, radio: 760, cielo: 0xe9eee9 }), aparte: [nube.malla], recorta: true, teclado: true,
    abrir: (abierto, vista) => { abrir(abierto); izadas.visible = vista === 'velas'; nube.malla.visible = conHumo(vista); },
    cuenta: (h, abierto) => !(abierto && h.point.z > 0.05 && ((h.object as THREE.Mesh).material as THREE.Material).clippingPlanes),
    parte: (id) => (id === 'izadas' ? 'velas' : (PARTES as readonly string[]).includes(id) ? id : undefined),
    vive: ({ quieto }) => !quieto && nube.malla.visible,
    mover: ({ s, vista, ya }) => { if (nube.malla.visible) { ship.updateMatrixWorld(); nube.mover(ENCENDIDA + s, ship.localToWorld(boca.copy(BOCA)), AIRE[vista] ?? 'viaje', ya); } },
    quieto: () => reducido.matches || document.documentElement?.dataset.movimiento === 'reducido', desliza: (quieto) => !quieto,
  };
});
