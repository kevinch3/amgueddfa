/**
 * Small pieces the places share once they are drawn in more detail: coloured materials, flat patches of
 * ground, round-crowned trees, hinted wall courses, wire fences and name signs. Everything here is
 * illustration: each place says in its texts what is approximate.
 */
import * as THREE from 'three';
import type { Contexto } from './motor-escena';

export interface CaraMuro { axis: 'x' | 'z'; at: number; sign: 1 | -1 }
/** A rectangle on a wall kept clear of courses: centre u, width, from y, to y. */
export type Hueco = [number, number, number, number];

export function detalles(c: Contexto) {
  const { V, outlined, polyline, softLine, wallMat } = c;
  const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
  const plano = (color: number) => new THREE.MeshBasicMaterial({ color });
  const CESPED = 0xdde6d0, RIPIO = 0xe9e5dc, LADRILLO = 0xe6b9a2, CHAPA = 0xb9c4c7, PIEDRA = 0xcdc6b8;

  /** A flat patch of ground between two corners. */
  function paño(g: THREE.Object3D, xa: number, xb: number, za: number, zb: number, m: THREE.Material, y = 0.05) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, zb - za, Math.max(1, Math.ceil((xb - xa) / 2)), Math.max(1, Math.ceil((zb - za) / 2))).rotateX(-Math.PI / 2).translate((xa + xb) / 2, y, (za + zb) / 2), m);
    g.add(o); return o;
  }
  /** A flat patch with any outline. */
  function parche(g: THREE.Object3D, pts: [number, number][], m: THREE.Material, y = 0.05) {
    const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, y, 0), m);
    g.add(o); return o;
  }
  /** A tree with a round crown; `k` scales it, `alto` stretches the crown (poplar, cypress). */
  function copa(g: THREE.Object3D, x: number, z: number, k = 1, color = 0xc9d8ac, alto = 0.85) {
    g.add(outlined(new THREE.CylinderGeometry(0.16 * k, 0.24 * k, 2.2 * k, 6).translate(x, 1.1 * k, z), wallMat, softLine));
    g.add(outlined(new THREE.SphereGeometry(2.3 * k, 8, 6).scale(1, alto, 1).translate(x, (2.0 + 2.3 * alto) * k, z), mat(color), softLine));
  }
  /** Short strokes that hint the courses of brick or stone on a wall face. */
  function hiladas(g: THREE.Object3D, cara: CaraMuro, u0: number, u1: number, y0: number, y1: number, n: number, linea: THREE.LineBasicMaterial, semilla = 7, huecos: Hueco[] = [], techo?: (u: number) => number) {
    let q = semilla; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const libre = (u: number, y: number) => !huecos.some(([cu, w, ya, yb]) => Math.abs(u - cu) < w / 2 + 0.25 && y > ya - 0.15 && y < yb + 0.25) && (!techo || y < techo(u) - 0.1);
    const p = (u: number, y: number) => (cara.axis === 'z' ? V(u, y, cara.at + cara.sign * 0.075) : V(cara.at + cara.sign * 0.075, y, u));
    for (let k = 0; k < n; k++) {
      const u = u0 + al() * (u1 - u0 - 0.7), y = y0 + al() * (y1 - y0), w = 0.25 + al() * 0.45;
      if (libre(u, y) && libre(u + w, y)) g.add(polyline([p(u, y), p(u + w, y)], linea));
    }
  }
  /** A fence of posts and wires along a line of points. */
  function alambrado(g: THREE.Object3D, pts: [number, number][], alto = 1.2, paso = 3, color = 0xa5927c) {
    const ln = new THREE.LineBasicMaterial({ color }), m = mat(color);
    for (let i = 0; i < pts.length - 1; i++) {
      const [xa, za] = pts[i], [xb, zb] = pts[i + 1], d = Math.hypot(xb - xa, zb - za), n = Math.max(1, Math.round(d / paso));
      for (let k = 0; k <= n; k++) { const x = xa + ((xb - xa) * k) / n, z = za + ((zb - za) * k) / n; g.add(outlined(new THREE.BoxGeometry(0.09, alto, 0.09).translate(x, alto / 2, z), m, ln)); }
      for (const h of [0.35, 0.7, 1]) g.add(polyline([V(xa, alto * h, za), V(xb, alto * h, zb)], ln));
    }
  }
  /** A name sign on two posts; `rot` turns it about the vertical. */
  function cartel(g: THREE.Object3D, x: number, z: number, rot: number, lineas: string[], fondo = '#2f4d9f', ancho = 1.8) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64 * lineas.length + 48; const k = cv.getContext('2d')!;
    k.fillStyle = fondo; k.fillRect(0, 0, cv.width, cv.height); k.strokeStyle = '#fff'; k.lineWidth = 6; k.strokeRect(8, 8, cv.width - 16, cv.height - 16);
    k.fillStyle = '#fff'; k.textAlign = 'center'; k.font = '700 54px system-ui,sans-serif';
    lineas.forEach((t, i) => k.fillText(t, 256, 74 + i * 64, 470));
    const alto = (ancho * cv.height) / cv.width, s = new THREE.Group();
    s.add(new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto).translate(0, 2.4 - alto / 2, 0.03), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide })));
    for (const dx of [-ancho * 0.36, ancho * 0.36]) s.add(outlined(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 5).translate(dx, 1.2, 0), wallMat, softLine));
    s.position.set(x, 0, z); s.rotation.y = rot; g.add(s); return s;
  }
  /** The ribs of a corrugated roof whose ridge runs along x. */
  function costillas(g: THREE.Object3D, x0: number, x1: number, ancho: number, alero: number, cumbrera: number, vuelo = 0.3, paso = 0.45) {
    const ye = alero - vuelo * ((cumbrera - alero) / (ancho / 2));
    for (let x = x0 + paso / 2; x < x1; x += paso) for (const s of [-1, 1]) g.add(polyline([V(x, ye + 0.04, s * (ancho / 2 + vuelo)), V(x, cumbrera + 0.04, 0)], softLine));
  }
  /** A coloured board on a wall face (a door, a shutter, a painted frame), `u` being the world coordinate along the wall; with upright bars and cross rails if asked. */
  function panel(g: THREE.Object3D, cara: CaraMuro, u: number, w: number, y0: number, h: number, m: THREE.Material, linea: THREE.LineBasicMaterial, barras = 0, rieles = 0) {
    const p = (uu: number, y: number, o = 0.12) => (cara.axis === 'z' ? V(uu, y, cara.at + cara.sign * o) : V(cara.at + cara.sign * o, y, uu));
    const geo = cara.axis === 'z' ? new THREE.BoxGeometry(w, h, 0.08).translate(u, y0 + h / 2, cara.at + cara.sign * 0.06) : new THREE.BoxGeometry(0.08, h, w).translate(cara.at + cara.sign * 0.06, y0 + h / 2, u);
    const o = outlined(geo, m, linea); g.add(o);
    for (let i = 1; i <= barras; i++) g.add(polyline([p(u - w / 2 + (w * i) / (barras + 1), y0), p(u - w / 2 + (w * i) / (barras + 1), y0 + h)], linea));
    for (let i = 1; i <= rieles; i++) g.add(polyline([p(u - w / 2, y0 + (h * i) / (rieles + 1)), p(u + w / 2, y0 + (h * i) / (rieles + 1))], linea));
    return o;
  }
  /** A low round shrub. */
  function mata(g: THREE.Object3D, x: number, z: number, r = 0.7, color = 0xbfd0a8) { g.add(outlined(new THREE.SphereGeometry(r, 7, 5).scale(1, 0.75, 1).translate(x, r * 0.6, z), mat(color), softLine)); }
  /**
   * A faint sign that water runs along a course: a few short strokes that seem to drift downstream. The strokes are drawn once, in four
   * sets a quarter step apart, and the sets fade in and out in turn, so nothing moves and the ground can still shape them.
   * Returns the function to call on every frame.
   */
  function corriente(g: THREE.Object3D, pts: [number, number][], ancho: number, o: { y?: number; paso?: number; largo?: number; color?: number; fuerza?: number; ritmo?: number } = {}) {
    const { y = 0.12, paso = 6, largo = 0.7, color = 0x6f97a3, fuerza = 0.55, ritmo = 0.006 } = o, K = 4;
    const tramos: { x: number; z: number; ux: number; uz: number; s0: number; d: number }[] = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const [xa, za] = pts[i], [xb, zb] = pts[i + 1], d = Math.hypot(xb - xa, zb - za); tramos.push({ x: xa, z: za, ux: (xb - xa) / d, uz: (zb - za) / d, s0: total, d }); total += d; }
    const en = (s: number, lado: number) => { const t = tramos.find((q) => s <= q.s0 + q.d) ?? tramos[tramos.length - 1], r = s - t.s0; return V(t.x + t.ux * r - t.uz * lado, y, t.z + t.uz * r + t.ux * lado); };
    const mats = Array.from({ length: K }, () => new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    for (let k = 0; k < K; k++) {
      const p: THREE.Vector3[] = [];
      for (let j = 0; j * paso + (k * paso) / K + largo < total; j++) { const s = j * paso + (k * paso) / K, lado = (((j * 7919) % 13) / 12 - 0.5) * ancho * 0.7; p.push(en(s, lado), en(s + largo, lado)); }
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(p), mats[k]));
    }
    let t = 0;
    return () => { t = (t + ritmo) % 1; mats.forEach((m, k) => { let d = Math.abs(t - k / K); d = Math.min(d, 1 - d); m.opacity = fuerza * Math.max(0, 1 - 4 * d); }); };
  }
  return { corriente, panel, mata, mat, plano, paño, parche, copa, hiladas, alambrado, cartel, costillas, CESPED, RIPIO, LADRILLO, CHAPA, PIEDRA };
}
