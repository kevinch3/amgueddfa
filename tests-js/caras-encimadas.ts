/**
 * Finds faces that fight for the same place. Two faces of different colours in one plane, looking the same way, are at
 * the same depth: the graphics card picks one or the other pixel by pixel, and the patch shows as a comb of stripes that
 * crawls when the view turns. It happens when a coping, a band or a lid ends exactly where the wall it covers ends.
 * Draw whatever covers a face a centimetre or two proud of it; what is reported here is less than
 * a millimetre.
 */
import * as THREE from 'three';

/** Faces nearer than this count as one plane, metres; overlaps smaller than this are let be, square metres. */
const PLANO = 0.001, AREA = 0.01;
/** What looks down from lower than this is a building's own underside: the view never goes under the ground. */
const BAJO = 0.3;

export interface Encimada { en: number[]; mira: number[]; colores: string[]; area: number }
type P2 = [number, number];
interface Cara { v: P2[]; d: number; aspecto: string; caja: [number, number, number, number] }

/** The whole numbers `v` rounds to at this scale, give or take `h`. */
const cerca = (v: number, escala: number, h: number) => [...new Set([v - h, v + h].map((x) => Math.round(x * escala) || 0))];
const cruz = (a: P2, b: P2, p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const area = (v: P2[]) => v.reduce((s, p, i) => { const q = v[(i + 1) % v.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** What two triangles (turned counter-clockwise) have in common. */
function comun(a: P2[], b: P2[]): P2[] {
  let out = a;
  for (let i = 0; i < 3 && out.length; i++) {
    const p = b[i], q = b[(i + 1) % 3], de = out; out = [];
    de.forEach((x, j) => {
      const y = de[(j + 1) % de.length], cx = cruz(p, q, x), cy = cruz(p, q, y);
      if (cx >= 0) out.push(x);
      if ((cx > 0 && cy < 0) || (cx < 0 && cy > 0)) { const t = cx / (cx - cy); out.push([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t]); }
    });
  }
  return out;
}

/** The overlaps under `raiz` that can be seen: one per plane and pair of colours, the largest first. */
export function carasEncimadas(raiz: THREE.Object3D): Encimada[] {
  raiz.updateMatrixWorld(true);
  const planos = new Map<string, { n: THREE.Vector3; caras: Cara[] }>(), todos: THREE.Triangle[] = [], n = new THREE.Vector3();
  const base = (m: THREE.Vector3) => { const u = Math.abs(m.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); u.addScaledVector(m, -u.dot(m)).normalize(); return [u, m.clone().cross(u)]; };
  raiz.traverseVisible((o) => {
    const malla = o as THREE.Mesh, mat = malla.material as THREE.MeshLambertMaterial;
    if (!malla.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mat) || !mat.visible) return;
    const p = malla.geometry.attributes.position, ix = malla.geometry.index, cuantos = ix?.count ?? p.count;
    // a material pushed back by another amount (polygonOffset) or a see-through one does not fight; a shader moves its own points
    const aspecto = [mat.type, mat.color?.getHexString(), mat.map?.uuid, mat.vertexColors].join(), pelea = !mat.transparent && mat.depthWrite && !(mat as unknown as THREE.ShaderMaterial).isShaderMaterial, corre = mat.polygonOffset ? `${mat.polygonOffsetFactor}/${mat.polygonOffsetUnits}` : '0';
    for (let i = 0; i + 2 < cuantos; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld)), t = new THREE.Triangle(a, b, c);
      if (t.getArea() < 1e-6) continue;
      todos.push(t);
      if (!pelea) continue;
      t.getNormal(n); if (o.matrixWorld.determinant() < 0) n.negate();
      for (const lado of mat.side === THREE.DoubleSide ? [1, -1] : mat.side === THREE.BackSide ? [-1] : [1]) {
        const m = n.clone().multiplyScalar(lado), d = m.dot(a); if (m.y < -0.9 && a.y < BAJO) continue;
        const [u, w] = base(m), v = [a, b, c].map((q) => [q.dot(u), q.dot(w)] as P2); if (area(v) < 0) v.reverse();
        const cara: Cara = { v, d, aspecto, caja: [Math.min(...v.map((q) => q[0])), Math.min(...v.map((q) => q[1])), Math.max(...v.map((q) => q[0])), Math.max(...v.map((q) => q[1]))] };
        // filed under every key it is near, so that two faces a hair apart always meet under one
        for (const kx of cerca(m.x, 500, 1e-4)) for (const ky of cerca(m.y, 500, 1e-4)) for (const kz of cerca(m.z, 500, 1e-4)) for (const kd of cerca(d, 100, PLANO)) {
          const clave = [kx, ky, kz, kd, corre].join(), l = planos.get(clave);
          if (l) l.caras.push(cara); else planos.set(clave, { n: m, caras: [cara] });
        }
      }
    }
  });

  const rayo = new THREE.Ray(), x = new THREE.Vector3();
  /** Whether anything outside sees the point: some way out of it is clear, or, with `recto`, the way straight out. */
  const seVe = (p: THREE.Vector3, m: THREE.Vector3, recto = false) => {
    const [u, w] = base(m);
    for (const alto of recto ? [1] : [1, 0.6, 0.25]) for (let k = 0; k < (alto === 1 ? 1 : 8); k++) {
      const r = Math.sqrt(1 - alto * alto), a = (k * Math.PI) / 4 + 0.2;
      rayo.direction.copy(m).multiplyScalar(alto).addScaledVector(u, r * Math.cos(a)).addScaledVector(w, r * Math.sin(a));
      rayo.origin.copy(p).addScaledVector(m, 0.003);
      if (!todos.some((t) => rayo.intersectTriangle(t.a, t.b, t.c, false, x))) return true;
    }
    return false;
  };

  const out: Encimada[] = [], vistos = new Map<Cara, Set<Cara>>();
  for (const { n: m, caras } of planos.values()) {
    if (new Set(caras.map((c) => c.aspecto)).size < 2) continue;
    caras.sort((a, b) => a.caja[0] - b.caja[0]);
    const pares = new Map<string, { area: number; sitios: { c: THREE.Vector3; otros: THREE.Vector3[]; area: number }[] }>(), [u, w] = base(m);
    caras.forEach((a, i) => {
      for (let j = i + 1; j < caras.length && caras[j].caja[0] < a.caja[2]; j++) {
        const b = caras[j];
        if (a.aspecto === b.aspecto || Math.abs(a.d - b.d) > PLANO || a.caja[1] >= b.caja[3] || b.caja[1] >= a.caja[3]) continue;
        const k = comun(a.v, b.v), s = k.length > 2 ? area(k) : 0;
        if (s < AREA / 10 || vistos.get(a)?.has(b) || vistos.get(b)?.has(a)) continue;
        const ya = vistos.get(a); if (ya) ya.add(b); else vistos.set(a, new Set([b]));
        const clave = [a.aspecto, b.aspecto].map((q) => q.split(',')[1] || 'dibujo').sort().join(), par = pares.get(clave) ?? { area: 0, sitios: [] }; pares.set(clave, par);
        const c = k.reduce((t, q) => [t[0] + q[0] / k.length, t[1] + q[1] / k.length], [0, 0]);
        const en = (x: number, y: number) => m.clone().multiplyScalar(a.d).addScaledVector(u, x).addScaledVector(w, y);
        // its corners and the middles of its sides too, a little inwards: a window may cover the centre of a wall
        const otros = k.flatMap((q, h) => { const r = k[(h + 1) % k.length]; return [q, [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]].map(([x, y]) => en(x + (c[0] - x) * 0.2, y + (c[1] - y) * 0.2)); });
        par.area += s; par.sitios.push({ area: s, c: en(c[0], c[1]), otros });
      }
    });
    for (const [colores, { area: s, sitios }] of pares) {
      if (s < AREA) continue;
      const visto = sitios.sort((a, b) => b.area - a.area).find((q) => seVe(q.c, m) || q.otros.some((p) => seVe(p, m, true)));
      if (visto) out.push({ en: visto.c.toArray().map((v) => +v.toFixed(2)), mira: m.toArray().map((v) => +v.toFixed(1) || 0), colores: colores.split(','), area: +s.toFixed(2) });
    }
  }
  return out.sort((a, b) => b.area - a.area);
}
