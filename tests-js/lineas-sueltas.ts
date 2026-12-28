/**
 * Finds strokes that hang in the air. A model's lines are 1 px wide at any distance, so a stroke drawn a little in
 * front of the thing it belongs to looks right from straight ahead and like a black scratch across the view from
 * anywhere else. The rule: a stroke rests on a surface, or is joined to strokes that do (a chain, a rope, a spoke).
 * The lines of the land (contours, roads, fences, a stream) are lifted over the ground on purpose and are let be.
 * Not seen: a stroke held at one end only, whatever it does after that, because so is a rope.
 */
import * as THREE from 'three';

/** How far a stroke may be from the surface it is drawn on, and from the stroke that holds it, metres. */
const APOYO = 0.1, UNION = 0.03, PASO = 0.08;
/** A line of the land: at least this long, and never higher than this over a large face that looks up, metres. */
const LARGO = 4, ALZADA = 1, CARA_SUELO = 3;

export interface Suelta { a: number[]; b: number[]; color: string }

/** A grid of cells over boxes: `cerca` gives what may touch a point's cell. What is too large for it is always given. */
class Rejilla<X> {
  private celdas = new Map<string, X[]>();
  private grandes: [THREE.Box3, X][] = [];
  /** `solo`: the only cells worth filling, when they are known beforehand. */
  constructor(private lado: number, private solo?: Set<string>) {}
  private rango = (b: THREE.Box3) => [b.min, b.max].map((p) => [p.x, p.y, p.z].map((v) => Math.floor(v / this.lado)));
  pon(b: THREE.Box3, x: X) {
    const [i, f] = this.rango(b);
    if (f.reduce((n, v, k) => n * (v - i[k] + 1), 1) > 3000) { this.grandes.push([b, x]); return; }
    for (let p = i[0]; p <= f[0]; p++) for (let q = i[1]; q <= f[1]; q++) for (let r = i[2]; r <= f[2]; r++) {
      const c = `${p},${q},${r}`;
      if (this.solo && !this.solo.has(c)) continue;
      const l = this.celdas.get(c);
      if (l) l.push(x); else this.celdas.set(c, [x]);
    }
  }
  static celda = (p: THREE.Vector3, lado: number) => [p.x, p.y, p.z].map((v) => Math.floor(v / lado)).join();
  cerca(p: THREE.Vector3): X[] {
    return [...(this.celdas.get(Rejilla.celda(p, this.lado)) ?? []), ...this.grandes.filter(([b]) => b.containsPoint(p)).map(([, x]) => x)];
  }
}

const muestras = (s: THREE.Line3) => {
  const n = Math.min(150, Math.max(1, Math.ceil(s.distance() / PASO)));
  return Array.from({ length: n + 1 }, (_, i) => s.at(i / n, new THREE.Vector3()));
};

/** A box on the level y = 0, to look a face up by where it lies. */
const plana = (b: THREE.Box3) => { b.min.y = b.max.y = 0; return b; };

/** Whether a line follows the ground: long, and nearly all of it (its ends may run off the drawn ground) a little above a large face that looks up. */
function deLaTierra(v: THREE.Vector3[], suelo: Rejilla<THREE.Triangle>, alzada: number) {
  const t = new THREE.Box3().setFromPoints(v).getSize(new THREE.Vector3()), q = new THREE.Vector3();
  return Math.hypot(t.x, t.z) >= LARGO && v.filter((p) => suelo.cerca(q.set(p.x, 0, p.z)).some((c) => c.closestPointToPoint(p, q).distanceTo(p) <= alzada && q.y <= p.y + APOYO)).length >= 0.9 * v.length;
}

/** The segments of a line object, grouped into the strokes they make: those that share an end go together. */
function cadenas(v: THREE.Vector3[], tramos: [number, number][]) {
  const jefe = new Map<string, string>(), de = (k: string): string => { let r = k; while (jefe.get(r) !== r) r = jefe.get(r)!; for (let x = k; x !== r;) { const y = jefe.get(x)!; jefe.set(x, r); x = y; } return r; };
  const punto = (i: number) => { const k = v[i].toArray().map((x) => Math.round(x * 100)).join(); if (!jefe.has(k)) jefe.set(k, k); return k; };
  for (const [i, j] of tramos) jefe.set(de(punto(i)), de(punto(j)));
  const out = new Map<string, [number, number][]>();
  for (const t of tramos) { const k = de(punto(t[0])), l = out.get(k); if (l) l.push(t); else out.set(k, [t]); }
  return [...out.values()];
}

/** The segments under `raiz` that nothing holds. Hidden things are left out. `alzada`: how high the lines of this land are lifted. */
export function lineasSueltas(raiz: THREE.Object3D, alzada = ALZADA): Suelta[] {
  raiz.updateMatrixWorld(true);
  const triangulos: THREE.Triangle[] = [], suelo = new Rejilla<THREE.Triangle>(20), lineas: THREE.Line[] = [], segs: { s: THREE.Line3; color: string; tierra: boolean }[] = [], q = new THREE.Vector3(), m = new THREE.Matrix4(), im = new THREE.Matrix4();
  const visitar = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined, p = geo?.attributes.position, ix = geo?.index;
    const en = (i: number, mat: THREE.Matrix4) => new THREE.Vector3().fromBufferAttribute(p!, ix ? ix.getX(i) : i).applyMatrix4(mat), n = ix?.count ?? p?.count ?? 0;
    if ((o as THREE.Mesh).isMesh) {
      const inst = o as THREE.InstancedMesh;
      for (let k = 0; k < (inst.isInstancedMesh ? inst.count : 1); k++) {
        m.copy(o.matrixWorld); if (inst.isInstancedMesh) { inst.getMatrixAt(k, im); m.multiply(im); }
        for (let i = 0; i + 2 < n; i += 3) { 
          const t = new THREE.Triangle(en(i, m), en(i + 1, m), en(i + 2, m)), area = t.getArea();
          if (!area) continue;
          triangulos.push(t);
          if (area > CARA_SUELO && Math.abs(t.getNormal(q).y) > 0.5) suelo.pon(plana(new THREE.Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(alzada)), t);
        }
      }
    } else if ((o as THREE.Line).isLine) lineas.push(o as THREE.Line);
    o.children.forEach(visitar);
  };
  visitar(raiz);
  for (const o of lineas) {
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix?.count ?? p.count, par = (o as THREE.LineSegments).isLineSegments;
    const v = Array.from({ length: n }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld));
    if (n < 2) continue;
    const color = (o.material as THREE.LineBasicMaterial).color?.getHexString() ?? 'shader', tramos: [number, number][] = [];
    for (let i = 0; i + 1 < n; i += par ? 2 : 1) tramos.push([i, i + 1]);
    if ((o as THREE.LineLoop).isLineLoop && n > 2) tramos.push([n - 1, 0]);
    // judged stroke by stroke, not by the whole object: many short ones drawn together are not a long one
    for (const t of cadenas(v, tramos.filter(([i, j]) => v[i].distanceTo(v[j]) > 0.01))) { const tierra = deLaTierra(t.flat().map((i) => v[i]), suelo, alzada); for (const [i, j] of t) segs.push({ s: new THREE.Line3(v[i], v[j]), color, tierra }); }
  }

  const caras = new Rejilla<THREE.Triangle>(0.5, new Set(segs.flatMap(({ s, tierra }) => (tierra ? [] : muestras(s).map((p) => Rejilla.celda(p, 0.5))))));
  for (const t of triangulos) caras.pon(new THREE.Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(APOYO), t);
  const apoyada = (s: THREE.Line3) => muestras(s).some((p) => caras.cerca(p).some((t) => t.closestPointToPoint(p, q).distanceTo(p) <= APOYO));
  const sueltas = new Set<THREE.Line3>(), firmes: THREE.Line3[] = [];
  for (const { s, tierra } of segs) if (tierra || apoyada(s)) firmes.push(s); else sueltas.add(s);
  // what holds a stroke may itself be held by another: go on until nothing new is held
  const aire = new Rejilla<THREE.Line3>(0.5);
  for (const s of sueltas) aire.pon(new THREE.Box3().setFromPoints([s.start, s.end]).expandByScalar(UNION), s);
  while (firmes.length && sueltas.size) {
    const f = firmes.pop()!;
    for (const p of muestras(f)) for (const s of aire.cerca(p)) {
      if (sueltas.has(s) && tocan(f, s)) { sueltas.delete(s); firmes.push(s); }
    }
  }
  return segs.filter(({ s }) => sueltas.has(s)).map(({ s, color }) => ({ a: s.start.toArray().map((v) => +v.toFixed(2)), b: s.end.toArray().map((v) => +v.toFixed(2)), color }));
}

/** Whether two segments come within UNION of each other. */
function tocan(f: THREE.Line3, g: THREE.Line3) {
  const u = f.delta(new THREE.Vector3()), v = g.delta(new THREE.Vector3()), w = f.start.clone().sub(g.start), c = (x: number) => Math.min(1, Math.max(0, x));
  const a = u.dot(u), b = u.dot(v), e = v.dot(v), d = u.dot(w), h = v.dot(w), D = a * e - b * b;
  let s = D > 1e-9 ? c((b * h - e * d) / D) : 0;
  const t = e > 0 ? c((b * s + h) / e) : 0;
  s = a > 0 ? c((b * t - d) / a) : 0;
  return f.at(s, new THREE.Vector3()).distanceTo(g.at(t, new THREE.Vector3())) <= UNION;
}
