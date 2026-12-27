/**
 * What grows around a place (#463): grass, shrubs and trees of its zone, scattered by a seed over the ground nothing else
 * uses. Illustrative: only the plants a scene draws itself have a source, and those win, since nothing is planted on or
 * beside them. The grass bends a little in the wind; for who asked for less motion it stands still.
 */
import * as THREE from 'three';
import type { Contexto } from './motor-escena';
import { inside, rng as azar, type Punto } from './geo';
import { piezas } from './piezas';

export interface Ambiente {
  zona: 'valle' | 'costa' | 'cordillera' | 'estepa';
  /** Metres around the origin that are planted. */
  radio?: number;
  /** How many trees at most (0 for none). Left out: what suits the zone. */
  arboles?: number;
  /** In a town: a smaller patch, no shrubs and few trees. */
  pueblo?: boolean;
  /** Around a cemetery: outside its wall, all the way round. */
  alrededor?: boolean;
  /** The middle of what is planted, when it is not the origin. */
  centro?: [number, number];
  /** For a scene that lays its own ground: its height, or null where nothing grows (sea, cliff), and the meshes of that ground, which are not in the way. */
  altura?: (x: number, z: number) => number | null;
  suelos?: unknown[];
}

const ZONAS = {
  valle: { pasto: [0xc9cc9c, 0xb4bf8d, 0xd9d2a6], tierra: 0xdadfb9, mata: [0x8f9c78, 0xa3a981], matas: 90, arboles: 16 },
  costa: { pasto: [0xdbd1a6, 0xcdc497, 0xbfbf98], tierra: 0xe4dcba, mata: [0x9aa388, 0xaeae8d], matas: 170, arboles: 0 },
  estepa: { pasto: [0xdbd1a6, 0xcdc497, 0xbfbf98], tierra: 0xe4dcba, mata: [0x9aa388, 0xaeae8d], matas: 220, arboles: 0 },
  cordillera: { pasto: [0xbac791, 0xa3b67f, 0xccd09c], tierra: 0xcfddb2, mata: [0x7f946b, 0x97a57a], matas: 110, arboles: 22 },
} as const;

/** Squares of `paso` metres, marked where something stands or lies. Pure, so it can be tested. */
export class Mascara {
  readonly n: number; private readonly usada: Uint8Array;
  constructor(readonly radio: number, readonly paso = 0.5) { this.n = Math.ceil((2 * radio) / paso); this.usada = new Uint8Array(this.n * this.n); }
  private i(v: number) { return Math.floor((v + this.radio) / this.paso); }
  marcar(x: number, z: number, margen = 0): void {
    for (let a = this.i(x - margen); a <= this.i(x + margen); a++) for (let b = this.i(z - margen); b <= this.i(z + margen); b++) if (a >= 0 && b >= 0 && a < this.n && b < this.n) this.usada[a * this.n + b] = 1;
  }
  tramo(x0: number, z0: number, x1: number, z1: number, margen = 0): void {
    const k = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / this.paso));
    for (let j = 0; j <= k; j++) this.marcar(x0 + ((x1 - x0) * j) / k, z0 + ((z1 - z0) * j) / k, margen);
  }
  /** A triangle seen from above: its inside and its edges. */
  triangulo(a: [number, number], b: [number, number], c: [number, number], margen = 0): void {
    this.tramo(...a, ...b, margen); this.tramo(...b, ...c, margen); this.tramo(...c, ...a, margen);
    const lim = (v: number) => Math.max(-this.radio, Math.min(this.radio, v)), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6) return;
    for (let x = lim(Math.min(a[0], b[0], c[0])); x <= lim(Math.max(a[0], b[0], c[0])); x += this.paso) for (let z = lim(Math.min(a[1], b[1], c[1])); z <= lim(Math.max(a[1], b[1], c[1])); z += this.paso) {
      const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / D, v = ((b[0] - a[0]) * (z - a[1]) - (x - a[0]) * (b[1] - a[1])) / D;
      if (u >= 0 && v >= 0 && u + v <= 1) this.marcar(x, z);
    }
  }
  libre(x: number, z: number, margen = 0): boolean {
    for (let a = this.i(x - margen); a <= this.i(x + margen); a++) for (let b = this.i(z - margen); b <= this.i(z + margen); b++) if (a < 0 || b < 0 || a >= this.n || b >= this.n || this.usada[a * this.n + b]) return false;
    return true;
  }
}

/** Everything the scene has built so far, seen from above. */
function ocupado(c: Contexto, radio: number, [cx, cz]: [number, number], suelos: unknown[], altura?: Ambiente['altura']): Mascara {
  const m = new Mascara(radio), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const C = new THREE.Vector3(cx, 0, cz);
  c.world.updateMatrixWorld(true);
  // a road drawn as two edges is a road all the way across
  for (const { pts, w } of c.sendas) for (let i = 0; i + 1 < pts.length; i++) m.tramo(pts[i][0] - cx, pts[i][1] - cz, pts[i + 1][0] - cx, pts[i + 1][1] - cz, w / 2 + 0.3);
  // what lies buried under the scene's own ground (a shore drawn on beneath the hill) is not in the way either
  const hundido = () => { const y = altura?.((v[0].x + v[1].x + v[2].x) / 3 + cx, (v[0].z + v[1].z + v[2].z) / 3 + cz); return y != null && Math.max(v[0].y, v[1].y, v[2].y) < y - 0.6; };
  c.world.traverseVisible((o) => { // a surface nobody sees, there to be touched, is not in the way
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (o === c.papel || suelos.includes(o) || !geo?.attributes.position || (o as THREE.Sprite).isSprite || ((o as THREE.Mesh).material as THREE.Material).transparent || !((o as THREE.Mesh).material as THREE.Material).visible) return;
    const p = geo.attributes.position, ix = geo.index, k = ix ? ix.count : p.count, en = (i: number, w: THREE.Vector3) => w.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld).sub(C);
    if ((o as THREE.Mesh).isMesh) for (let i = 0; i + 2 < k; i += 3) { v.forEach((w, j) => en(i + j, w)); if (hundido()) continue; m.triangulo([v[0].x, v[0].z], [v[1].x, v[1].z], [v[2].x, v[2].z], 0.4); }
    else if ((o as THREE.Line).isLine) { const s = (o as THREE.LineSegments).isLineSegments ? 2 : 1; for (let i = 0; i + 1 < k; i += s) { en(i, v[0]); en(i + 1, v[1]); m.tramo(v[0].x, v[0].z, v[1].x, v[1].z, 0.4); } }
  });
  return m;
}

/** A tuft: blades that lean out from the middle, darker at the foot. */
function mechon(tonos: readonly number[], n: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], r = azar(n + 5), c = tonos.map((t) => new THREE.Color(t));
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = 0.04 + r() * 0.09, h = 0.12 + r() * 0.24, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.012 + r() * 0.01, k = c[Math.floor(r() * c.length)], o = k.clone().multiplyScalar(0.82);
    for (const [px, py, pz, q] of [[x - w * Math.sin(a), 0, z + w * Math.cos(a), o], [x + w * Math.sin(a), 0, z - w * Math.cos(a), o], [x * 2.6, h, z * 2.6, k]] as [number, number, number, THREE.Color][]) { pos.push(px, py, pz); col.push(q.r, q.g, q.b); }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('tinte', new THREE.Float32BufferAttribute(col, 3));
}

export interface Entorno {
  /** The grass and shrubs, once the ground is laid: `h` gives its height. They go in the scene, not in the world: they cast no shadow. */
  sembrar: (h?: (x: number, z: number) => number) => void;
  mover: (t: number) => void;
}

/**
 * Plants the trees now (before the ground is laid under the place) and the rest with `sembrar`. `mira` is the opening view,
 * from where to where, and the wide one: nothing tall grows between a visitor and what they came to see. Nothing at all grows
 * inside `tumbas`, a cemetery's outline.
 */
export function entorno(c: Contexto, a: Ambiente, miras: { target: { x: number; z: number }; pos: { x: number; z: number } }[] = [], tumbas?: Punto[]): Entorno {
  const z0 = ZONAS[a.zona], caja = tumbas && a.alrededor ? [0, 1].map((k) => [Math.min(...tumbas.map((p) => p[k])), Math.max(...tumbas.map((p) => p[k]))]) : null;
  const R = a.radio ?? (caja ? Math.hypot(caja[0][1] - caja[0][0], caja[1][1] - caja[1][0]) / 2 + 30 : a.pueblo ? 34 : 75), [cx, cz] = a.centro ?? (caja ? [(caja[0][0] + caja[0][1]) / 2, (caja[1][0] + caja[1][1]) / 2] : [0, 0]), mira = miras[0], m = ocupado(c, R, [cx, cz], a.suelos ?? [], a.altura), r = azar(31), tiempo = { value: 0 }, P = piezas(c);
  if (tumbas) for (let x = -R; x < R; x += m.paso) for (let z = -R; z < R; z += m.paso) if (inside([x + cx, z + cz], tumbas)) m.marcar(x, z, 1);
  const aLaVista = (x: number, z: number, margen: number, de = miras) => de.some(({ pos: p, target: q }) => {
    const dx = q.x - p.x, dz = q.z - p.z, u = Math.max(-0.1, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - p.x - dx * u, z - p.z - dz * u) < margen + 5 * u;
  });
  /** A free point, in the scene's own metres. */
  const sitio = (margen: number, cerca: number, vista = 0): [number, number] | null => {
    for (let k = 0; k < 14; k++) {
      const d = R * 0.97 * r() ** cerca, w = r() * 6.28, x = d * Math.cos(w), z = d * Math.sin(w);
      if (m.libre(x, z, margen) && a.altura?.(x + cx, z + cz) !== null && !(vista && aLaVista(x + cx, z + cz, vista))) return [x + cx, z + cz];
    }
    return null;
  };
  // trees stand back, so that none hides the place from its three views
  for (let i = 0, n = a.arboles ?? (a.pueblo ? 5 : a.alrededor ? 34 : z0.arboles); i < n; i++) {
    const w = r() * 6.28, d = R * ((a.alrededor ? 0.45 : 0.6) + (a.alrededor ? 0.51 : 0.36) * r()), x = d * Math.cos(w), z = d * Math.sin(w); if (!m.libre(x, z, 2.5) || aLaVista(x + cx, z + cz, 6)) continue;
    const y = a.altura?.(x + cx, z + cz) ?? 0;
    if (a.zona === 'cordillera') { const k = 7 + r() * 6; if (r() < 0.7) P.poner(c.world, P.pino(i), x + cx, y, z + cz, r() * 6, k); else P.poner(c.world, P.copa(i), x + cx, y, z + cz, r() * 6, 0.9 + r() * 0.4); }
    else if (r() < 0.6) for (let j = 0; j < 5; j++) { const px = x + j * 2.4 * Math.cos(w + 1.57), pz = z + j * 2.4 * Math.sin(w + 1.57); if (m.libre(px, pz, 1.2)) { P.poner(c.world, P.alamo(i + j), px + cx, y, pz + cz, r() * 6, 10 + r() * 4); m.marcar(px, pz, 1.2); } }
    else P.poner(c.world, P.sauce(i), x + cx, y, z + cz, r() * 6, 0.8 + r() * 0.3);
    m.marcar(x, z, 2);
  }
  return {
    mover: (t) => { tiempo.value = t; },
    sembrar: (h0) => {
      const alzado = Boolean(a.altura || h0); // over real ground, whose triangles are not these
      const h = (x: number, z: number) => a.altura?.(x, z) ?? h0?.(x, z) ?? 0;
      /* a wash of colour under the grass, in soft-edged patches, bare where something stands or a road runs */
      const n = Math.min(170, Math.round(R * 1.6)), g = new THREE.PlaneGeometry(2 * R, 2 * R, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, hay = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = a.altura ? a.altura(x + cx, z + cz) : h0?.(x + cx, z + cz) ?? 0; hay[i] = y !== null && m.libre(x * 0.995, z * 0.995) ? Math.min(1, (1 - Math.hypot(x, z) / R) * 3.5) : 0; const alrededor = h0 && !a.altura ? Math.max(...[[2, 0], [-2, 0], [0, 2], [0, -2]].map(([u, w]) => h0(x + cx + u, z + cz + w))) : -Infinity; p.setXYZ(i, x + cx, Math.max(y ?? 0, alrededor) + (alzado ? 0.14 : 0.012), z + cz); }
      g.setAttribute('hay', new THREE.BufferAttribute(hay, 1));
      const lavado = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { tierra: { value: new THREE.Color(z0.tierra) } },
        vertexShader: 'attribute float hay; varying float k; varying vec2 q; void main(){ k = hay; q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 tierra; varying float k; varying vec2 q; void main(){ float v = sin(q.x * 0.11 + 1.3 * sin(q.y * 0.07)) + sin(q.y * 0.13 + 1.7 * sin(q.x * 0.05 + 2.0)) + 0.5 * sin((q.x + q.y) * 0.31); gl_FragColor = vec4(tierra, max(0.0, k) * (0.45 + 0.4 * smoothstep(-0.5, 0.1, v)));\n#include <colorspace_fragment>\n}' }));
      lavado.renderOrder = -1; c.scene.add(lavado);

      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), poner = (malla: THREE.InstancedMesh, lista: [number, number, number][]) => {
        lista.forEach(([x, z, k], i) => malla.setMatrixAt(i, M.compose(new THREE.Vector3(x, h(x, z), z), q.setFromAxisAngle(Y, r() * 6.28), new THREE.Vector3(k, k * (0.85 + r() * 0.4), k))));
        malla.count = lista.length; malla.frustumCulled = false; c.scene.add(malla);
      };
      const hierba = new THREE.ShaderMaterial({ uniforms: { t: tiempo }, side: THREE.DoubleSide,
        vertexShader: 'attribute vec3 tinte; varying vec3 k; uniform float t; void main(){ k = tinte; vec4 p = instanceMatrix * vec4(position, 1.0); float v = position.y * position.y * 1.6; p.x += v * (sin(t * 1.3 + p.x * 0.21 + p.z * 0.13) + 0.4 * sin(t * 3.1 + p.x)); p.z += v * 0.4 * sin(t * 1.1 + p.z * 0.3); gl_Position = projectionMatrix * modelViewMatrix * p; }',
        fragmentShader: 'varying vec3 k; void main(){ gl_FragColor = vec4(k, 1.0);\n#include <colorspace_fragment>\n}' });
      const cortita = mira && Math.hypot(mira.pos.x - mira.target.x, mira.pos.z - mira.target.z) < 10; // a small thing seen from close by: no blade across it
      const total = Math.round(Math.min(9000, R * R * 1.7));
      for (let v = 0; v < 3; v++) { const l: [number, number, number][] = []; for (let i = 0; i < total / 3; i++) { const s = sitio(0.15, 0.72); if (s && !(mira && Math.hypot(s[0] - mira.pos.x, s[1] - mira.pos.z) < 4) && !(cortita && aLaVista(...s, -3.6, [mira]))) l.push([...s, 0.7 + r() * 0.8]); } poner(new THREE.InstancedMesh(mechon(z0.pasto, v), hierba, l.length || 1), l); }
      z0.mata.forEach((color, v) => { const l: [number, number, number][] = []; for (let i = 0; i < (a.pueblo ? 0 : z0.matas / 2); i++) { const s = sitio(0.9, 0.5, 4); if (s) l.push([...s, 0.35 + r() * 0.5]); }
        const b = new THREE.IcosahedronGeometry(1, 1), s = b.attributes.position, w = azar(v + 3), corre = new Map<string, number>(); for (let i = 0; i < s.count; i++) { const id = [s.getX(i), s.getY(i), s.getZ(i)].map((e) => e.toFixed(3)).join(); if (!corre.has(id)) corre.set(id, 0.8 + w() * 0.4); const k = corre.get(id)!; s.setXYZ(i, s.getX(i) * k, Math.max(0, 0.35 + s.getY(i) * 0.62 * k), s.getZ(i) * k); } b.computeVertexNormals();
        poner(new THREE.InstancedMesh(b, new THREE.MeshLambertMaterial({ color, flatShading: true }), l.length || 1), l); });
    },
  };
}
