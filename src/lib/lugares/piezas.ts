/**
 * The shared catalogue of parts for the Lugares views: trees, openings, walls and roofs, street furniture,
 * lettering. A part ("pieza") is built once into a few merged geometries, cached by its arguments, and
 * placed any number of times with `poner`; the engine then joins the whole scene by material (fundir.ts),
 * so detail costs triangles, not draws. Every scene draws the same thing the same way from here.
 *
 * Look: paper and ink with pale tints. Sizes are metres unless a part says it is one unit tall.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Contexto, Cara } from './motor-escena';

export interface Pieza {
  partes: { geo: THREE.BufferGeometry; mat: THREE.Material }[];
  lineas: { geo: THREE.BufferGeometry; mat: THREE.LineBasicMaterial }[];
}

/** One layout for every geometry (position, normal, uv; no index), so any two can be merged. */
function limpio(g: THREE.BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
  if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
  if (!n.attributes.normal) n.computeVertexNormals();
  return n;
}
const azar = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ruido = (x: number, y: number, z: number, s: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s * 4.1) * 43758.5453; return v - Math.floor(v); };

/** Collects solids and strokes, then merges them per material into one Pieza. */
export class Taller {
  private r = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private t = new Map<THREE.LineBasicMaterial, THREE.BufferGeometry[]>();
  solido(geo: THREE.BufferGeometry, mat: THREE.Material, linea?: THREE.LineBasicMaterial, umbral = 25) {
    if (linea) this.push(this.t, linea, new THREE.EdgesGeometry(geo, umbral));
    this.push(this.r, mat, limpio(geo));
    return this;
  }
  trazo(pts: THREE.Vector3[], linea: THREE.LineBasicMaterial, cerrar = false) {
    const p: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length - 1; i++) p.push(pts[i], pts[i + 1]);
    if (cerrar) p.push(pts[pts.length - 1], pts[0]);
    this.push(this.t, linea, new THREE.BufferGeometry().setFromPoints(p));
    return this;
  }
  private push<K>(m: Map<K, THREE.BufferGeometry[]>, k: K, g: THREE.BufferGeometry) { (m.get(k) ?? m.set(k, []).get(k)!).push(g); }
  pieza(): Pieza {
    return {
      partes: [...this.r].map(([mat, gs]) => ({ mat, geo: mergeGeometries(gs)! })),
      lineas: [...this.t].map(([mat, gs]) => ({ mat, geo: mergeGeometries(gs)! })),
    };
  }
}

export function piezas(c: Contexto) {
  const { V, inkLine, softLine, pointedArch, roundArch } = c;
  const B = false as boolean; // a fuller-colour palette was tried and left out: the pale one is the look
  const PAL = B
    ? { hoja: 0x8fae6a, hoja2: 0x7c9b5b, hoja3: 0xa3bd7b, pino: 0x5f8163, tronco: 0x8a7460, madera: 0x9c6f48, maderaO: 0x7d5636, hierro: 0x4f5a55, ladrillo: 0xc0795c, mortero: 0xdccbb9, chapa: 0xa9b7bc, teja: 0xb9634a, vidrio: 0x6f8c9c, blanco: 0xf4f1ea, piedra: 0xbdb5a5, ripio: 0xddd5c2, bronce: 0x6f7f6c }
    : { hoja: 0xc9d8ac, hoja2: 0xbccf9f, hoja3: 0xd5e1bb, pino: 0xb1c7ae, tronco: 0xd9cdbb, madera: 0xcfb394, maderaO: 0xbb9d7d, hierro: 0x9aa39d, ladrillo: 0xe6b9a2, mortero: 0xf1e0d5, chapa: 0xc3cdd0, teja: 0xdba28c, vidrio: 0xa9bcc6, blanco: 0xfdfcf8, piedra: 0xdcd6c9, ripio: 0xece8de, bronce: 0xb4bfae };
  const lam = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra });
  const M = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, lam(v)])) as Record<keyof typeof PAL, THREE.MeshLambertMaterial>;
  const hojas = [M.hoja, M.hoja2, M.hoja3];
  M.vidrio = new THREE.MeshLambertMaterial({ color: PAL.vidrio, emissive: PAL.vidrio, emissiveIntensity: 0.35 });
  const cache = new Map<string, Pieza>();
  const una = (clave: string, hacer: (t: Taller) => void) => { let p = cache.get(clave); if (!p) { const t = new Taller(); hacer(t); p = t.pieza(); cache.set(clave, p); } return p; };

  /** Places a part: the instance shares the part's geometries. `linea` is the touchable thing's own line material. */
  function poner(g: THREE.Object3D, p: Pieza, x = 0, y = 0, z = 0, giro = 0, k = 1, linea?: THREE.LineBasicMaterial) {
    const o = new THREE.Group();
    for (const { geo, mat } of p.partes) o.add(new THREE.Mesh(geo, mat));
    for (const { geo, mat } of p.lineas) o.add(new THREE.LineSegments(geo, linea && mat === inkLine ? linea : mat)); // the ink takes the owner's line, so hover lights it
    o.position.set(x, y, z); o.rotation.y = giro; o.scale.setScalar(k); g.add(o);
    return o;
  }
  /** Like the engine's `place`, with the offset from the wall as an argument. */
  function enCara(g: THREE.Object3D, o: THREE.Object3D, cara: Cara, u: number, y: number, off = 0.02) {
    if (cara.axis === 'z') { o.position.set(cara.sign > 0 ? u : -u, y, cara.at + cara.sign * off); o.rotation.y = cara.sign > 0 ? 0 : Math.PI; }
    else { o.position.set(cara.at + cara.sign * off, y, cara.sign > 0 ? -u : u); o.rotation.y = cara.sign > 0 ? Math.PI / 2 : -Math.PI / 2; }
    g.add(o); return o;
  }

  /* ---------- textures, drawn once ---------- */
  const tex = (w: number, h: number, dib: (k: CanvasRenderingContext2D) => void, metrosU: number, metrosV: number) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; dib(cv.getContext('2d')!);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metrosU, 1 / metrosV); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const css = (n: number) => '#' + n.toString(16).padStart(6, '0');
  const tono = (n: number, d: number) => { const col = new THREE.Color(n); col.offsetHSL(0, 0, d); return '#' + col.getHexString(); };
  /** Brick in running bond: 24 × 7.5 cm with the joint. */
  const texLadrillo = tex(256, 192, (k) => {
    const r = azar(11); k.fillStyle = css(PAL.mortero); k.fillRect(0, 0, 256, 192);
    for (let f = 0; f < 8; f++) for (let i = -1; i < 4; i++) { k.fillStyle = tono(PAL.ladrillo, (r() - 0.5) * (B ? 0.1 : 0.05)); k.fillRect(i * 64 + (f % 2) * 32 + 2, f * 24 + 2, 60, 20); }
  }, 0.96, 0.6);
  /** Corrugated iron: one sheet (0.9 m) of ribs, with its overlap. */
  const texChapa = tex(96, 8, (k) => {
    for (let x = 0; x < 96; x++) { const s = Math.sin((x / 96) * Math.PI * 2 * 6); k.fillStyle = tono(PAL.chapa, s * (B ? 0.07 : 0.04) - (x < 2 ? 0.12 : 0)); k.fillRect(x, 0, 1, 8); }
  }, 0.9, 1);
  /** Roof tiles in rows, each row half a tile off the one below. */
  const texTeja = tex(128, 128, (k) => {
    const r = azar(5); k.fillStyle = tono(PAL.teja, -0.12); k.fillRect(0, 0, 128, 128);
    for (let f = 0; f < 4; f++) for (let i = -1; i < 4; i++) {
      const x = i * 32 + (f % 2) * 16, y = f * 32;
      k.fillStyle = tono(PAL.teja, (r() - 0.5) * 0.08); k.beginPath(); k.moveTo(x + 1, y); k.lineTo(x + 31, y); k.lineTo(x + 31, y + 20); k.arc(x + 16, y + 20, 15, 0, Math.PI); k.closePath(); k.fill();
      k.fillStyle = tono(PAL.teja, 0.07); k.fillRect(x + 6, y + 2, 5, 22);
    }
  }, 0.8, 0.8);
  const mLadrillo = lam(0xffffff, { map: texLadrillo }), mChapa = lam(0xffffff, { map: texChapa, side: THREE.DoubleSide }), mTeja = lam(0xffffff, { map: texTeja, side: THREE.DoubleSide });

  /* ---------- vegetation ---------- */
  /** A faceted lump: the unit of every crown. */
  function mota(r: number, sx: number, sy: number, sz: number, semilla: number, j = 0.2) {
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + (ruido(Math.round(v.x * 50), Math.round(v.y * 50), Math.round(v.z * 50), semilla) - 0.5) * 2 * j); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); }
    g.computeVertexNormals();
    return g;
  }
  const tronco = (t: Taller, r: number, h: number) => t.solido(new THREE.CylinderGeometry(r * 0.7, r, h, 6).translate(0, h / 2, 0), M.tronco, softLine);
  /** Lombardy poplar, the valley's windbreak: a narrow column, 1 unit tall. */
  const alamo = (n = 0) => una('alamo' + (n % 3), (t) => {
    const r = azar(31 + (n % 3));
    tronco(t, 0.018, 0.22);
    for (const [y, rad, sy] of [[0.3, 0.085, 1.7], [0.48, 0.085, 1.8], [0.66, 0.07, 1.9], [0.84, 0.05, 2.2]]) for (let q = 0; q < 2; q++)
      t.solido(mota(rad * (0.8 + r() * 0.3), 1, sy, 1, r() * 99).translate((r() - 0.5) * 0.07, y + (r() - 0.5) * 0.05, (r() - 0.5) * 0.07), hojas[Math.floor(r() * 3)]);
  });
  /** Willow by the canal, about 7 units tall: a dome with a hanging skirt. */
  const sauce = (n = 0) => una('sauce' + (n % 2), (t) => {
    const r = azar(7 + (n % 2));
    tronco(t, 0.3, 2.6);
    for (const a of [0.6, 2.5, 4.4]) t.solido(new THREE.CylinderGeometry(0.09, 0.16, 2.2, 5).translate(0, 1.1, 0).rotateZ(0.55).rotateY(a).translate(0, 2.3, 0), M.tronco, softLine);
    t.solido(mota(3.1, 1, 0.7, 1, 3).translate(0, 5, 0), hojas[0]);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + r() * 0.3, d = 2.5 + r() * 0.5; t.solido(mota(1.0 + r() * 0.3, 0.7, 1.7 + r() * 0.5, 0.7, i).translate(Math.cos(a) * d, 3.5 - r() * 0.4, Math.sin(a) * d), hojas[1 + (i % 2)]); }
  });
  /** A pine or cypress in tiers, 1 unit tall. */
  const pino = (n = 0) => una('pino' + (n % 2), (t) => {
    const r = azar(3 + (n % 2));
    tronco(t, 0.025, 0.3);
    for (let i = 0; i < 5; i++) { const y = 0.18 + i * 0.16, rad = 0.2 - i * 0.034; t.solido(new THREE.ConeGeometry(rad, 0.3, 7, 1, true).rotateY(r() * 3).translate((r() - 0.5) * 0.02, y + 0.15, (r() - 0.5) * 0.02), i % 2 ? M.pino : lam(new THREE.Color(PAL.pino).offsetHSL(0, 0, 0.04).getHex(), { side: THREE.DoubleSide })); }
  });
  /** A round-crowned tree (an elm, a fruit tree), about 6 units tall. */
  const copa = (n = 0) => una('copa' + (n % 3), (t) => {
    const r = azar(17 + (n % 3));
    tronco(t, 0.24, 2.4);
    for (const a of [0.3, 2.2, 4.1]) t.solido(new THREE.CylinderGeometry(0.07, 0.13, 1.8, 5).translate(0, 0.9, 0).rotateZ(0.7).rotateY(a).translate(0, 2.1, 0), M.tronco, softLine);
    for (let i = 0; i < 6; i++) { const a = (i / 5) * Math.PI * 2, d = i === 5 ? 0 : 1.3 + r() * 0.5; t.solido(mota(1.5 + r() * 0.5, 1, 0.85, 1, i * 3 + n).translate(Math.cos(a) * d, (i === 5 ? 5 : 3.8) + r() * 0.6, Math.sin(a) * d), hojas[i % 3]); }
  });
  const mata = (n = 0) => una('mata' + (n % 2), (t) => { const r = azar(n + 40); for (let i = 0; i < 3; i++) t.solido(mota(0.45 + r() * 0.2, 1, 0.75, 1, i + n).translate((r() - 0.5) * 0.8, 0.35, (r() - 0.5) * 0.8), hojas[i % 3]); });
  /** A tuft of dry grass: strokes only. */
  const pasto = (n = 0) => una('pasto' + (n % 3), (t) => { const r = azar(n + 60), ln = B ? lPasto : softLine; for (let i = 0; i < 6; i++) { const a = r() * 6.3, h = 0.25 + r() * 0.3; t.trazo([V((r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2), V(Math.cos(a) * 0.18, h, Math.sin(a) * 0.18)], ln); } });
  const lPasto = new THREE.LineBasicMaterial({ color: 0x8c9466 });

  /* ---------- openings ---------- */
  type Arco = 'ojival' | 'medio' | 'recto';
  const forma = (arco: Arco, w: number, h: number) => (arco === 'ojival' ? pointedArch(w, h) : arco === 'medio' ? roundArch(w, h) : new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]));
  /** A ring between an opening and the same opening grown by `m`, `fondo` deep. */
  const aro = (arco: Arco, w: number, h: number, m: number, fondo: number) => {
    const fuera = forma(arco, w + 2 * m, h + 2 * m);
    fuera.holes.push(new THREE.Path(forma(arco, w, h).getPoints(8).map((p) => new THREE.Vector2(p.x, p.y + m))));
    return new THREE.ExtrudeGeometry(fuera, { depth: fondo, bevelEnabled: false, curveSegments: 8 }).translate(0, -m, 0);
  };
  const arranque = (arco: Arco, w: number, h: number) => (arco === 'ojival' ? h - 0.866 * w : arco === 'medio' ? h - w / 2 : h);
  /** A sash window: brick or plaster surround, painted frame, sill, meeting rail and glazing bars. Faces +z, sill at y = 0. */
  const ventana = (o: { w: number; h: number; arco?: Arco; guarda?: 'ladrillo' | 'blanco' | 'no' }) => una(`v${o.w}/${o.h}/${o.arco}/${o.guarda}`, (t) => {
    const { w, h, arco = 'ojival', guarda = 'ladrillo' } = o, hs = arranque(arco, w, h);
    t.solido(new THREE.ShapeGeometry(forma(arco, w, h), 8).translate(0, 0, 0.012), M.vidrio);
    if (guarda !== 'no') t.solido(aro(arco, w + 0.14, h + 0.07, 0.13, 0.035).translate(0, 0.02, 0), guarda === 'ladrillo' ? lam(new THREE.Color(PAL.ladrillo).offsetHSL(0, 0, -0.07).getHex()) : M.blanco, inkLine);
    t.solido(aro(arco, w, h, 0.07, 0.08), M.blanco, inkLine);
    t.solido(new THREE.BoxGeometry(w + 0.34, 0.07, 0.2).translate(0, -0.1, 0.1), M.piedra, inkLine); // the sill
    const medio = Math.min(hs, h * 0.5);
    t.solido(new THREE.BoxGeometry(w, 0.06, 0.06).translate(0, medio, 0.05), M.blanco, inkLine); // the meeting rail
    t.solido(new THREE.BoxGeometry(0.035, h - 0.06, 0.04).translate(0, (h - 0.06) / 2, 0.035), M.blanco); // the upright bar
    for (const y of [medio / 2, medio + (hs - medio) / 2]) if (y > 0.2 && y < hs) t.solido(new THREE.BoxGeometry(w, 0.03, 0.035).translate(0, y, 0.035), M.blanco);
    if (arco !== 'recto' && hs > medio + 0.05) t.solido(new THREE.BoxGeometry(w, 0.035, 0.04).translate(0, hs, 0.035), M.blanco);
  });
  /** A door of one or two leaves, panelled or boarded (`tablas`), under a fanlight, with its frame and a step. Faces +z, threshold at y = 0. */
  const puerta = (o: { w: number; h: number; arco?: Arco; color?: THREE.Material; tablas?: boolean }) => una(`p${o.w}/${o.h}/${o.arco}/${o.color?.uuid}/${o.tablas}`, (t) => {
    const { w, h, arco = 'ojival', color = M.madera, tablas = false } = o, hs = arranque(arco, w, h), doble = w >= 1.3, alto = arco === 'recto' ? h : hs, r = w / 2;
    t.solido(aro(arco, w, h, 0.09, 0.09), M.blanco, inkLine);
    if (arco !== 'recto') {
      t.solido(new THREE.ShapeGeometry(forma(arco, w, h), 8).translate(0, 0, 0.012), M.vidrio);
      t.solido(new THREE.BoxGeometry(w, 0.08, 0.08).translate(0, hs, 0.05), M.blanco, inkLine); // the transom
      t.solido(new THREE.BoxGeometry(0.035, h - hs - 0.05, 0.04).translate(0, hs + (h - hs - 0.05) / 2, 0.035), M.blanco);
    }
    for (const [xa, xb] of doble ? [[-r, -0.005], [0.005, r]] : [[-r, r]]) {
      const cx = (xa + xb) / 2, an = xb - xa;
      t.solido(new THREE.BoxGeometry(an, alto, 0.045).translate(cx, alto / 2, 0.035), color, inkLine);
      const m = 0.1, corte = alto * 0.42;
      if (tablas) { for (let x = xa + 0.14; x < xb - 0.05; x += 0.14) t.trazo([V(x, 0.02, 0.06), V(x, alto - 0.02, 0.06)], softLine); continue; } // a boarded door: upright planks
      for (const [y0, y1] of [[m, corte - m / 2], [corte + m / 2, alto - m]]) t.solido(new THREE.BoxGeometry(an - 2 * m, y1 - y0, 0.02).translate(cx, (y0 + y1) / 2, 0.066), M.maderaO, inkLine);
    }
    for (const sx of doble ? [-1, 1] : [1]) t.solido(new THREE.SphereGeometry(0.03, 6, 5).translate(doble ? sx * 0.08 : r - 0.1, 1.0, 0.09), M.hierro);
    t.solido(new THREE.BoxGeometry(w + 0.5, 0.11, 0.49).translate(0, -0.065, 0.255), M.piedra, inkLine); // the step, a centimetre clear of the frame's foot and back
  });

  /* ---------- walls and roofs ---------- */
  /** A brick skin over a wall face: any outline in (u, y), 2 cm proud of the wall. */
  function piel(g: THREE.Object3D, cara: Cara, pts: [number, number][], mat: THREE.Material = mLadrillo) {
    return enCara(g, new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y)))), mat), cara, 0, 0, 0.02);
  }
  /** A gable roof over a ridge along x: sheets or tiles with a ridge cap, bargeboards and an eave line. */
  function techo(g: THREE.Object3D, linea: THREE.LineBasicMaterial, o: { x0: number; x1: number; ancho: number; alero: number; cumbrera: number; vuelo?: number; tipo?: 'chapa' | 'teja' }) {
    const { x0, x1, ancho, alero, cumbrera, vuelo = 0.35, tipo = 'chapa' } = o, pend = (cumbrera - alero) / (ancho / 2), xa = x0 - vuelo, xb = x1 + vuelo, zb = ancho / 2 + vuelo, ye = alero - vuelo * pend, y0 = 0.06;
    const largo = Math.hypot(zb, cumbrera - ye), t = new Taller();
    for (const s of [-1, 1]) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([xa, ye + y0, s * zb, xb, ye + y0, s * zb, xb, cumbrera + y0, 0, xa, ye + y0, s * zb, xb, cumbrera + y0, 0, xa, cumbrera + y0, 0], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([xa, 0, xb, 0, xb, largo, xa, 0, xb, largo, xa, largo], 2));
      geo.computeVertexNormals();
      if (s < 0) for (let i = 0; i < geo.attributes.normal.count; i++) geo.attributes.normal.setXYZ(i, 0, largo ? zb / largo : 1, -(cumbrera - ye) / largo);
      else for (let i = 0; i < geo.attributes.normal.count; i++) geo.attributes.normal.setXYZ(i, 0, zb / largo, (cumbrera - ye) / largo);
      t.solido(geo, tipo === 'teja' ? mTeja : mChapa);
      t.trazo([V(xa, ye + y0, s * zb), V(xb, ye + y0, s * zb)], linea); // the eave
      if (tipo === 'chapa') t.trazo([V(xa, (ye + cumbrera) / 2 + y0 + 0.01, (s * zb) / 2), V(xb, (ye + cumbrera) / 2 + y0 + 0.01, (s * zb) / 2)], softLine); // where the sheets lap
      for (const x of [xa, xb]) { // bargeboards
        t.solido(new THREE.BoxGeometry(0.05, 0.16, largo).rotateX(s * Math.atan2(cumbrera - ye, zb)).translate(x, (ye + cumbrera) / 2 + y0 - 0.05, (s * zb) / 2), M.blanco, linea);
      }
    }
    t.solido(new THREE.CylinderGeometry(0.09, 0.09, xb - xa, 6, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate((xa + xb) / 2, cumbrera + y0, 0), tipo === 'teja' ? lam(PAL.teja) : lam(PAL.chapa), linea);
    return poner(g, t.pieza());
  }
  /** A gravel road: a filled strip with its edges and two wheel tracks. */
  function camino(g: THREE.Object3D, pts: [number, number][], ancho: number) {
    const t = new Taller(), lados: [THREE.Vector3[], THREE.Vector3[], THREE.Vector3[], THREE.Vector3[]] = [[], [], [], []];
    pts.forEach(([x, z], i) => {
      const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / d, nz = (bx - ax) / d;
      [0.5, -0.5, 0.17, -0.17].forEach((f, k) => lados[k].push(V(x + nx * ancho * f, 0.03 + (k > 1 ? 0.005 : 0), z + nz * ancho * f)));
    });
    const tri: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length - 1; i++) tri.push(lados[0][i], lados[1][i], lados[0][i + 1], lados[1][i], lados[1][i + 1], lados[0][i + 1]);
    const geo = new THREE.BufferGeometry().setFromPoints(tri); geo.computeVertexNormals();
    t.solido(geo, new THREE.MeshBasicMaterial({ color: PAL.ripio, side: THREE.DoubleSide }));
    t.trazo(lados[0], softLine).trazo(lados[1], softLine).trazo(lados[2], lRodada).trazo(lados[3], lRodada);
    return poner(g, t.pieza());
  }
  const lRodada = new THREE.LineBasicMaterial({ color: B ? 0xc4b9a2 : 0xd9d3c5 });

  /* ---------- street furniture ---------- */
  /** A slatted bench on cast-iron ends, 1.8 m long; the seat faces +z. */
  const banco = () => una('banco', (t) => {
    for (const z of [-0.15, -0.05, 0.05, 0.15]) t.solido(new THREE.BoxGeometry(1.8, 0.035, 0.08).translate(0, 0.45, z), M.madera, inkLine);
    for (const y of [0.6, 0.72, 0.84]) t.solido(new THREE.BoxGeometry(1.8, 0.09, 0.03).rotateX(0.2).translate(0, y, -0.22 - (y - 0.6) * 0.2), M.madera, inkLine);
    const s = new THREE.Shape();
    s.moveTo(-0.3, 0); s.lineTo(-0.24, 0); s.lineTo(-0.2, 0.4); s.lineTo(0.18, 0.4); s.lineTo(0.22, 0); s.lineTo(0.28, 0); s.lineTo(0.24, 0.44); s.quadraticCurveTo(0.26, 0.62, 0.1, 0.62); s.lineTo(0.1, 0.57); s.quadraticCurveTo(0.2, 0.57, 0.19, 0.46); s.lineTo(-0.2, 0.46); s.lineTo(-0.3, 0.95); s.lineTo(-0.35, 0.94); s.lineTo(-0.26, 0.43); s.closePath();
    for (const x of [-0.8, 0.8]) t.solido(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.02).rotateY(-Math.PI / 2).translate(x, 0, 0), M.hierro, inkLine);
  });
  /** A cast-iron lamp with two globes, 4.6 m. */
  const farol = () => una('farol', (t) => {
    t.solido(new THREE.CylinderGeometry(0.12, 0.2, 0.5, 8).translate(0, 0.25, 0), M.hierro, inkLine);
    t.solido(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 8).translate(0, 0.56, 0), M.hierro, inkLine);
    t.solido(new THREE.CylinderGeometry(0.045, 0.07, 3.3, 8).translate(0, 2.25, 0), M.hierro, inkLine);
    t.solido(new THREE.SphereGeometry(0.09, 8, 6).translate(0, 3.95, 0), M.hierro);
    for (const s of [-1, 1]) {
      const curva = new THREE.CatmullRomCurve3([V(0, 3.7, 0), V(s * 0.2, 3.62, 0), V(s * 0.4, 3.8, 0), V(s * 0.42, 4.05, 0)]);
      t.solido(new THREE.TubeGeometry(curva, 8, 0.022, 5), M.hierro);
      t.solido(new THREE.CylinderGeometry(0.1, 0.06, 0.07, 8).translate(s * 0.42, 4.08, 0), M.hierro, inkLine);
      t.solido(new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.2, 1).translate(s * 0.42, 4.34, 0), new THREE.MeshLambertMaterial({ color: 0xfffbea, emissive: 0xfff3c4, emissiveIntensity: 0.5 }), softLine, 40);
      t.solido(new THREE.ConeGeometry(0.06, 0.1, 6).translate(s * 0.42, 4.62, 0), M.hierro);
    }
  });
  /** A wooden line pole, 8 m: crossarm, braces and four insulators. Wires go on with `tendido`. */
  const poste = () => una('poste', (t) => {
    t.solido(new THREE.CylinderGeometry(0.09, 0.14, 8, 7).translate(0, 4, 0), M.madera, inkLine);
    t.solido(new THREE.BoxGeometry(0.09, 0.1, 1.8).translate(0.1, 7.4, 0), M.madera, inkLine);
    for (const s of [-1, 1]) t.trazo([V(0.1, 6.8, 0), V(0.1, 7.35, s * 0.6)], inkLine);
    for (const z of POSTE_Z) { t.solido(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 4).translate(0.1, 7.5, z), M.hierro); t.solido(new THREE.CylinderGeometry(0.035, 0.05, 0.09, 6).translate(0.1, 7.6, z), M.blanco, softLine); }
  });
  const POSTE_Z = [-0.8, -0.35, 0.35, 0.8], lCable = new THREE.LineBasicMaterial({ color: 0x777c78 });
  /** Poles along a line, every `paso` metres, with sagging wires between them. */
  function tendido(g: THREE.Object3D, a: [number, number], b: [number, number], paso = 35) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / paso)), giro = -Math.atan2(b[1] - a[1], b[0] - a[0]), t = new Taller();
    const en = (k: number, off: number, y: number) => V(a[0] + ((b[0] - a[0]) * k) / n + 0.1 * Math.cos(giro) + off * Math.sin(giro), y, a[1] + ((b[1] - a[1]) * k) / n - 0.1 * Math.sin(giro) + off * Math.cos(giro));
    for (let k = 0; k <= n; k++) poner(g, poste(), a[0] + ((b[0] - a[0]) * k) / n, 0, a[1] + ((b[1] - a[1]) * k) / n, giro);
    for (let k = 0; k < n; k++) for (const z of POSTE_Z) { const p: THREE.Vector3[] = []; for (let i = 0; i <= 10; i++) { const u = i / 10, q = en(k + u, z, 7.64 - 0.9 * 4 * u * (1 - u)); p.push(q); } t.trazo(p, lCable); }
    poner(g, t.pieza());
  }

  /* ---------- lettering and sculpture ---------- */
  /** A lettered board: painted wood or a cut stone tablet, the words set in serif capitals. */
  function letrero(lineas: string[], o: { ancho?: number; tipo?: 'madera' | 'piedra' } = {}) {
    const { ancho = 2.2, tipo = 'madera' } = o, t = new Taller(), W = 768, H = 110 * lineas.length + 70, alto = (ancho * H) / W;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const k = cv.getContext('2d')!;
    const piedra = tipo === 'piedra';
    k.fillStyle = piedra ? css(PAL.piedra) : B ? '#23384f' : '#3b5273'; k.fillRect(0, 0, W, H);
    k.textAlign = 'center'; k.textBaseline = 'middle';
    lineas.forEach((txt, i) => {
      k.font = `${i ? 500 : 700} ${i ? 64 : 84}px Georgia,'Times New Roman',serif`; const y = 35 + 55 + i * 110;
      if (piedra) { k.fillStyle = 'rgba(255,255,255,.7)'; k.fillText(txt, W / 2 + 2, y + 3, W - 90); k.fillStyle = B ? '#4a463f' : '#7c766b'; } else { k.fillStyle = 'rgba(0,0,0,.35)'; k.fillText(txt, W / 2 + 3, y + 4, W - 90); k.fillStyle = B ? '#e9cf8a' : '#f6ecd0'; }
      k.fillText(txt, W / 2, y, W - 90);
    });
    if (!piedra) { k.strokeStyle = B ? '#e9cf8a' : '#f6ecd0'; k.lineWidth = 5; k.strokeRect(18, 18, W - 36, H - 36); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    t.solido(new THREE.BoxGeometry(ancho + 0.12, alto + 0.12, 0.05).translate(0, 0, 0.025), piedra ? M.piedra : M.maderaO, inkLine);
    t.solido(new THREE.PlaneGeometry(ancho, alto).translate(0, 0, 0.056), new THREE.MeshLambertMaterial({ map: tx }));
    return t.pieza();
  }
  /** A bust on a stone pedestal, about 2.3 m: a stand-in that shows what code can do before a modelled file is needed. */
  const busto = () => una('busto', (t) => {
    t.solido(new THREE.BoxGeometry(1.1, 0.2, 1.1).translate(0, 0.1, 0), M.piedra, inkLine);
    t.solido(new THREE.BoxGeometry(0.8, 1.2, 0.8).translate(0, 0.8, 0), M.piedra, inkLine);
    t.solido(new THREE.BoxGeometry(0.95, 0.12, 0.95).translate(0, 1.46, 0), M.piedra, inkLine);
    const perfil = [[0.26, 0], [0.3, 0.1], [0.24, 0.24], [0.1, 0.33], [0.085, 0.42], [0.12, 0.47], [0.135, 0.56], [0.125, 0.66], [0.08, 0.73], [0, 0.75]].map(([x, y]) => new THREE.Vector2(x, y));
    t.solido(new THREE.LatheGeometry(perfil, 10).scale(1, 1, 0.82).translate(0, 1.52, 0), M.bronce, softLine, 50);
    t.solido(new THREE.ConeGeometry(0.035, 0.09, 4).rotateX(Math.PI / 2).translate(0, 2.08, 0.12), M.bronce);
  });

  return { PAL, M, una, tex, forma, aro, mota, mLadrillo, mChapa, mTeja, lam, poner, enCara, alamo, sauce, pino, copa, mata, pasto, ventana, puerta, piel, techo, camino, banco, farol, poste, tendido, letrero, busto };
}
