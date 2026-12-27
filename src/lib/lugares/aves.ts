/**
 * Native birds that cross a 3D view now and then (#463): one flock at a time, on a curved path, 20 to 60 seconds apart.
 * Illustrative, and drawn a little larger than life so that they read as birds.
 *
 * Which species flies where follows the GBIF records of each zone (counted on 2026-12-27, gbif.org): lower valley of the
 * Chubut: lapwing 1354, kelp gull 1324, flamingo 763, ibis 208, upland goose 105, burrowing parrot 81; coast of the Golfo
 * Nuevo: kelp gull 3186, giant petrel 1037, flamingo 633, parrot 519, black-browed albatross 124; Trevelin and Esquel:
 * lapwing 2134, ibis 1771, upland goose 1301, condor 465. Inland steppe
 * around the Valle de los Mártires: ibis 35, lapwing 33, parrot 13, upland goose 12, black-chested buzzard-eagle 11. The
 * condor has no record in the valley on the coast or in that steppe: it
 * only flies in the mountains.
 */
import * as THREE from 'three';
import { rng as azar } from './geo';

export type Zona = 'valle' | 'costa' | 'cordillera' | 'estepa' | 'altamar';

interface Especie {
  /** Wingspan and speed (m, m/s), wing beats a second, and how much it glides between them (0–1). */
  ancho: number; vel: number; aleteo: number; planea: number;
  /** How many fly together, how far apart, and whether in a V. */
  grupo: [number, number]; aparte: number; enV?: boolean;
  /** Metres above the ground. */
  alto: [number, number];
  /** Colours: body, wing, wing tip. Neck and legs, as parts of the wingspan, for the long ones. */
  cuerpo: number; ala: number; punta: number; cuello?: number; patas?: number;
  /** Turns in wide circles instead of crossing. */
  ronda?: boolean;
}

export const ESPECIES: Record<string, Especie> = {
  'gaviota cocinera': { ancho: 1.3, vel: 7, aleteo: 1.5, planea: 0.6, grupo: [1, 4], aparte: 4, alto: [7, 16], cuerpo: 0xe6e4dc, ala: 0x4c5357, punta: 0x2b3033 },
  'petrel gigante': { ancho: 2, vel: 10, aleteo: 0.8, planea: 0.9, grupo: [1, 2], aparte: 14, alto: [3, 9], cuerpo: 0x7b6f64, ala: 0x685d53, punta: 0x4d463f },
  'albatros de ceja negra': { ancho: 2.3, vel: 11, aleteo: 0.5, planea: 0.96, grupo: [1, 2], aparte: 18, alto: [3, 12], cuerpo: 0xe6e4dc, ala: 0x3d4345, punta: 0x2b3033 },
  'flamenco austral': { ancho: 1.4, vel: 10, aleteo: 2.3, planea: 0.05, grupo: [5, 11], aparte: 1.9, enV: true, alto: [18, 30], cuerpo: 0xf0b3a5, ala: 0xe58c80, punta: 0x33302f, cuello: 0.42, patas: 0.4 },
  'cauquén común': { ancho: 1.3, vel: 11, aleteo: 2.8, planea: 0, grupo: [4, 9], aparte: 2.2, enV: true, alto: [14, 24], cuerpo: 0xefeae0, ala: 0xd9d2c4, punta: 0x3b3935, cuello: 0.14 },
  'bandurria austral': { ancho: 1.25, vel: 8, aleteo: 2.4, planea: 0.25, grupo: [2, 5], aparte: 2.4, alto: [10, 20], cuerpo: 0xd9b27a, ala: 0x9b9c99, punta: 0x33302f, cuello: 0.2 },
  tero: { ancho: 0.85, vel: 8, aleteo: 2.6, planea: 0.1, grupo: [2, 3], aparte: 2, alto: [5, 11], cuerpo: 0x8f8b80, ala: 0xf2efe6, punta: 0x2b3033 },
  'loro barranquero': { ancho: 0.62, vel: 11, aleteo: 4.2, planea: 0.05, grupo: [7, 14], aparte: 1.3, alto: [9, 17], cuerpo: 0x9a9455, ala: 0x68805a, punta: 0x4b6d86, patas: 0.34 },
  'águila mora': { ancho: 1.8, vel: 8, aleteo: 0.6, planea: 0.95, grupo: [1, 2], aparte: 9, alto: [22, 36], cuerpo: 0xdad6cb, ala: 0x6d7378, punta: 0x33373a, ronda: true },
  cóndor: { ancho: 3, vel: 9, aleteo: 0.3, planea: 1, grupo: [1, 2], aparte: 16, alto: [34, 55], cuerpo: 0x2f3032, ala: 0x37393b, punta: 0x1f2122, ronda: true },
};

export const POR_ZONA: Record<Zona, (keyof typeof ESPECIES)[]> = {
  valle: ['gaviota cocinera', 'tero', 'bandurria austral', 'flamenco austral', 'cauquén común', 'loro barranquero'],
  costa: ['gaviota cocinera', 'gaviota cocinera', 'petrel gigante', 'flamenco austral', 'loro barranquero'],
  cordillera: ['cóndor', 'bandurria austral', 'cauquén común', 'tero'],
  estepa: ['águila mora', 'bandurria austral', 'tero', 'loro barranquero', 'cauquén común'],
  altamar: ['albatros de ceja negra', 'petrel gigante', 'gaviota cocinera'],
};

/** Seconds from one passage to the next, and how long before the first. */
export const ESPERA: [number, number] = [20, 60];
export const PRIMERA: [number, number] = [4, 9];
const GRANDE = 1.45;

const VERTICE = `attribute vec3 tinte; attribute vec4 ave; uniform float t, aleteo, planea; varying vec3 c;
  void main(){ c = tinte; float s = abs(position.z) * 2.0, d = min(s, 0.5), f = max(0.0, s - 0.5), w = t * aleteo * 6.2832 + ave.w * 2.0;
    float bate = mix(1.0, smoothstep(0.55, 0.95, sin(t * 0.55 + ave.w)), planea), a = 0.13 + 0.62 * bate * sin(w), b = -0.1 + 0.5 * bate * sin(w - 1.0);
    vec3 p = vec3(position.x - f * 0.12, position.y + 0.5 * (d * sin(a) + f * sin(a + b)), sign(position.z) * 0.5 * (d * cos(a) + f * cos(a + b)));
    if (s < 0.001) p.y -= 0.05 * bate * sin(w);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p * ANCHO + ave.xyz + 0.25 * vec3(sin(t * 0.7 + ave.w), sin(t * 0.9 + ave.w * 1.7), cos(t * 0.6 + ave.w)), 1.0); }`;

function bandada(e: Especie, r: () => number): THREE.Mesh {
  const pos: number[] = [], tinte: number[] = [], ave: number[] = [], [cu, al, pu] = [e.cuerpo, e.ala, e.punta].map((h) => new THREE.Color(h));
  const n = e.grupo[0] + Math.floor(r() * (e.grupo[1] - e.grupo[0] + 1));
  for (let k = 0; k < n; k++) {
    const lado = k % 2 ? 1 : -1, fila = Math.ceil(k / 2), a = e.aparte;
    const donde = e.enV ? [-fila * a * 1.1, 0.3 * r(), lado * fila * a] : [(r() - 0.5) * a * n * 0.9, (r() - 0.5) * a, (r() - 0.5) * a * n * 0.7];
    const datos = [...donde, r() * 6.28];
    const tri = (A: number[], B: number[], C: number[], col: THREE.Color) => { for (const p of [A, B, C]) { pos.push(...p); tinte.push(col.r, col.g, col.b); ave.push(...datos); } };
    // body: a spindle; then neck, tail or legs
    const N = [0.2, 0.01, 0], T = [-0.22, 0, 0], anillo = [[0.02, 0.055, 0], [0.02, 0, 0.0004], [0.02, -0.055, 0], [0.02, 0, -0.0004]];
    const ancho = 0.05, aro = anillo.map(([x, y], i) => [x, y, i === 1 ? ancho : i === 3 ? -ancho : 0]);
    // the body's sides are kept off the wing hinge by drawing them as part of the middle (|z| tiny): flatten them in y instead
    for (let i = 0; i < 4; i++) { const A = aro[i], B = aro[(i + 1) % 4], q = (p: number[]) => [p[0], p[1], p[2] * 0.02]; tri(N, q(A), q(B), cu); tri(T, q(B), q(A), cu); }
    if (e.cuello) { const L = e.cuello; tri([0.16, 0.03, 0], [0.16 + L, 0.03, 0], [0.16, -0.012, 0], cu); tri([0.16 + L * 0.86, 0.045, 0], [0.16 + L + 0.09, 0.0, 0], [0.16 + L * 0.86, 0.0, 0], pu); }
    if (e.patas) tri([-0.18, 0.012, 0], [-0.18 - e.patas, 0.0, 0], [-0.18, -0.02, 0], cu);
    tri([-0.16, 0.0, 0], [-0.32, 0.03, 0], [-0.32, -0.02, 0], e.patas ? al : cu);
    for (const s of [-1, 1]) {
      const R0 = [0.12, 0.02, 0.0006 * s], R1 = [-0.1, 0.02, 0.0006 * s], M0 = [0.15, 0.02, 0.25 * s], M1 = [-0.07, 0.02, 0.25 * s], P0 = [0.08, 0.02, 0.4 * s], P1 = [-0.06, 0.02, 0.38 * s], Z = [-0.02, 0.02, 0.5 * s];
      tri(R0, M0, R1, al); tri(M0, M1, R1, al); tri(M0, P0, M1, al); tri(P0, P1, M1, pu); tri(P0, Z, P1, pu);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('tinte', new THREE.Float32BufferAttribute(tinte, 3)).setAttribute('ave', new THREE.Float32BufferAttribute(ave, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, aleteo: { value: e.aleteo }, planea: { value: e.planea } }, defines: { ANCHO: (e.ancho * GRANDE).toFixed(3) }, vertexShader: VERTICE, fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}', side: THREE.DoubleSide }));
  m.frustumCulled = false;
  return m;
}

export interface Aves { grupo: THREE.Group; mover: (t: number) => void }

/** Birds of a zone around a point; `radio` is how far away they come into being and leave. `t` is seconds since the view opened. */
export function aves({ zona, centro = [0, 0, 0], radio = 130, semilla = 1 }: { zona: Zona; centro?: [number, number, number]; radio?: number; semilla?: number }): Aves {
  const grupo = new THREE.Group(), r = azar(semilla * 97 + 13), entre = ([a, b]: [number, number]) => a + r() * (b - a), lista = POR_ZONA[zona];
  let sigue = entre(PRIMERA), anterior = '', paso: { m: THREE.Mesh; t0: number; dura: number; en: (u: number, p: THREE.Vector3) => void } | null = null;
  const p = new THREE.Vector3(), q = new THREE.Vector3(), C = new THREE.Vector3(...centro);
  const soltar = (t: number) => {
    let nombre = lista[Math.floor(r() * lista.length)]; if (nombre === anterior) nombre = lista[(lista.indexOf(nombre) + 1) % lista.length]; anterior = nombre;
    const e = ESPECIES[nombre], m = bandada(e, r), y = entre(e.alto), a = r() * 6.28, gira = r() < 0.5 ? 1 : -1; grupo.add(m); m.userData.especie = nombre;
    if (e.ronda) { // soars: two and a half turns, drifting across
      const R = radio * 0.3, dura = (2.5 * 2 * Math.PI * R) / e.vel, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(radio);
      paso = { m, t0: t, dura, en: (u, o) => { const w = a + gira * u * 5 * Math.PI; o.copy(d).multiplyScalar(0.9 - 1.8 * u).add(C); o.x += R * Math.cos(w); o.z += R * Math.sin(w); o.y += y + 6 * Math.sin(u * 3.1); } };
      return;
    }
    const b = a + Math.PI + (r() - 0.5) * 1.3, A = new THREE.Vector3(radio * Math.cos(a), y, radio * Math.sin(a)), B = new THREE.Vector3(radio * Math.cos(b), y + (r() - 0.4) * 6, radio * Math.sin(b));
    const K = A.clone().add(B).multiplyScalar(0.5).add(new THREE.Vector3((r() - 0.5) * radio * 0.8, 0, (r() - 0.5) * radio * 0.8));
    paso = { m, t0: t, dura: (A.distanceTo(K) + K.distanceTo(B)) / e.vel, en: (u, o) => { const v = 1 - u; o.set(0, 0, 0).addScaledVector(A, v * v).addScaledVector(K, 2 * u * v).addScaledVector(B, u * u).add(C); } };
  };
  return {
    grupo,
    mover: (t) => {
      if (!paso) { if (t >= sigue) soltar(t); return; }
      const u = (t - paso.t0) / paso.dura;
      if (u >= 1 || u < 0) { grupo.remove(paso.m); paso.m.geometry.dispose(); (paso.m.material as THREE.Material).dispose(); paso = null; sigue = t + entre(ESPERA); return; }
      paso.en(u, p); paso.en(Math.min(1, u + 0.004), q); q.sub(p);
      paso.m.position.copy(p); paso.m.rotation.set(0, Math.atan2(-q.z, q.x), Math.atan2(q.y, Math.hypot(q.x, q.z)), 'YXZ');
      (paso.m.material as THREE.ShaderMaterial).uniforms.t.value = t;
    },
  };
}
