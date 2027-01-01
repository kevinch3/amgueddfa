/**
 * Moving water for the 3D views (#463): a disc that swells (olas.ts), drawn as the rest is, in flat pale tints with ink
 * strokes, and, for a ship under way, the foam of its bow and its wake. All of it moves in the vertex shader: one call a
 * frame costs a few numbers. A visitor who asked for less motion gets one still moment of it.
 */
import * as THREE from 'three';
import { ALTA_MAR, giro, numero, type Ola } from './olas';

export interface OpcionesMar {
  olas?: Ola[];
  radio?: number;
  /** Tints of trough, middle and crest, of the strokes, and of the horizon it fades into. */
  tintas?: [number, number, number];
  trazo?: number;
  cielo?: number;
  /** How fast the scene's ship moves towards +x, metres a second: the water runs the other way. */
  avance?: number;
  /** Water that is not a disc (a bay): its own flat shape, already in place, and where a point is wet. The swell is then only drawn, not raised. */
  forma?: {
    geo: THREE.BufferGeometry; y: number; moja: (x: number, z: number) => boolean; centro: [number, number];
    /** The waterline (x, z): a band of foam is drawn along it, on the wet side, that comes and goes over about 7 s. */
    orilla?: [number, number][];
  };
  /** The hull that parts the water: draws its foam and wake. */
  casco?: { eslora: number; manga: number };
}

export interface Mar { grupo: THREE.Group; mover: (t: number) => void; tema: (oscuro: boolean) => void }

let semilla = 11;

/**
 * A bay's water as a grid of `lado`-metre cells, so that the swell can raise it: every cell with a wet corner or a wet
 * middle is kept (each corner tested once). Cells that spill onto the land stay under the shore's own layers (the water stays below them). A grid
 * costs a few milliseconds; cutting the bay's own triangles finer cost about a hundred.
 */
export function mallaDeBahia(geo: THREE.BufferGeometry, lado: number, moja: (x: number, z: number) => boolean): THREE.BufferGeometry {
  geo.computeBoundingBox(); const { min, max } = geo.boundingBox!;
  const ni = Math.ceil((max.x - min.x) / lado), nj = Math.ceil((max.z - min.z) / lado), pos: number[] = [], ix: number[] = [], id = new Map<number, number>();
  const vertice = (i: number, j: number) => { const k = j * (ni + 1) + i; let v = id.get(k); if (v === undefined) { v = pos.length / 3; id.set(k, v); pos.push(min.x + i * lado, 0, min.z + j * lado); } return v; };
  const esquina = new Uint8Array((ni + 1) * (nj + 1)); // each corner is tested once: 1 dry, 2 wet
  const mojada = (i: number, j: number) => { const k = j * (ni + 1) + i; if (!esquina[k]) esquina[k] = moja(min.x + i * lado, min.z + j * lado) ? 2 : 1; return esquina[k] === 2; };
  for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
    if (!(mojada(i, j) || mojada(i + 1, j) || mojada(i, j + 1) || mojada(i + 1, j + 1) || moja(min.x + (i + 0.5) * lado, min.z + (j + 0.5) * lado))) continue;
    const a = vertice(i, j), b = vertice(i + 1, j), c = vertice(i, j + 1), d = vertice(i + 1, j + 1);
    ix.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  return g;
}
const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

export function mar({ olas = ALTA_MAR, radio = 420, tintas = [0x97b8ba, 0xa9c6c6, 0xc3d9d6], trazo = 0x7aa0a3, cielo = 0xe9eee9, avance = 0, casco, forma }: OpcionesMar = {}): Mar {
  semilla = 11;
  const grupo = new THREE.Group(), tiempo = { value: 0 };
  // the same sum as alturaDelAgua: the ship and the water must agree
  const OLA = `uniform float t; float ola(vec2 p){ float h = 0.0; ${olas.map((o) => `h += ${(o.alto / 2).toFixed(4)} * sin(${numero(o).toFixed(5)} * dot(p, vec2(${o.hacia[0].toFixed(3)}, ${o.hacia[1].toFixed(3)})) - ${giro(o).toFixed(5)} * t);`).join(' ')} return h; }
    float lejos(vec2 p){ return smoothstep(${(radio * 0.3).toFixed(1)}, ${(radio * 0.96).toFixed(1)}, length(p)); }`;
  const tope = olas.reduce((s, o) => s + o.alto / 2, 0) || 1;
  const cieloUni = { value: new THREE.Color(cielo) };
  const pintura = (extra: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string, o: THREE.ShaderMaterialParameters = {}) =>
    new THREE.ShaderMaterial({ uniforms: { t: tiempo, cielo: cieloUni, ...extra }, vertexShader: OLA + vertexShader, fragmentShader: OLA + fragmentShader, ...o });
  const poner = <O extends THREE.Object3D>(o: O) => { o.frustumCulled = false; grupo.add(o); return o; };

  /* ---- the surface: rings that are close together near the middle ---- */
  const anillos = 74, gajos = 112, pos: number[] = [0, 0, 0], ix: number[] = [];
  for (let i = 1; i <= anillos; i++) for (let j = 0; j < gajos; j++) { const r = radio * (i / anillos) ** 1.9, a = (j / gajos) * 2 * Math.PI; pos.push(r * Math.cos(a), 0, r * Math.sin(a)); }
  const id = (i: number, j: number) => (i ? 1 + (i - 1) * gajos + (j % gajos) : 0);
  for (let j = 0; j < gajos; j++) ix.push(0, id(1, j + 1), id(1, j));
  for (let i = 1; i < anillos; i++) for (let j = 0; j < gajos; j++) ix.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j));
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix);
  const [hondo, medio, cresta] = tintas.map((c) => ({ value: new THREE.Color(c) }));
  poner(new THREE.Mesh(forma ? mallaDeBahia(forma.geo, 12, forma.moja) : geo, pintura({ hondo, medio, cresta },
    `varying float k; varying vec2 q; void main(){ vec3 p = position; q = p.xz; k = ${forma ? '0.0' : 'lejos(p.xz)'}; p.y += ${forma ? `${forma.y.toFixed(3)} + ola(p.xz)` : 'ola(p.xz) * (1.0 - k)'}; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    // four flat tints with a soft edge, like washes of ink
    `uniform vec3 hondo, medio, cresta, cielo; varying float k; varying vec2 q; void main(){ float cerca = clamp(1.6 - length(fwidth(q)) * ${(11 / Math.min(...olas.map((o) => o.largo))).toFixed(3)}, 0.0, 1.0), v = clamp(cerca * ola(q${forma ? ' + 2.6 * sin(q.yx * 0.17 + 1.3) + 5.0 * sin(q.yx * 0.043)' : ''}) / ${tope.toFixed(3)} * 0.5 + 0.5, 0.0, 1.0) * 4.0, e = floor(v) + smoothstep(0.75, 1.0, fract(v)); v = e / 4.0;
      vec3 c = v < 0.5 ? mix(hondo, medio, v * 2.0) : mix(medio, cresta, v * 2.0 - 1.0); gl_FragColor = vec4(mix(c, cielo, k * 0.85), 1.0);\n#include <colorspace_fragment>
    }`, forma ? {} : { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));

  /* ---- ink strokes that ride the swell and drift astern ---- */
  const R = Math.min(radio * 0.55, 170), [ox, oz] = forma?.centro ?? [0, 0], c0: number[] = [], d0: number[] = [], cuantos = 900;
  for (let i = 0; i < cuantos; i++) {
    const x = (azar() * 2 - 1) * R, z = (azar() * 2 - 1) * R * (0.25 + 0.75 * azar()), w = 0.5 + azar() * 1.7, q = 0.1 + azar() * 0.16;
    if (forma && !(forma.moja(ox + x - w, oz + z) && forma.moja(ox + x + w, oz + z))) continue;
    for (const [dx, dz] of [[-w, 0], [0, q], [0, q], [w, 0]]) { c0.push(ox + x, 0, oz + z); d0.push(dx, dz); }
  }
  // in a bay the strokes sway a little to and fro, each on its own beat
  const correr = !avance ? (forma ? 'position.x + 1.2 * sin(0.25 * t + position.z * 0.05 + position.x * 0.031)' : 'position.x') : `mod(position.x - ${avance.toFixed(3)} * t + ${R.toFixed(1)}, ${(2 * R).toFixed(1)}) - ${R.toFixed(1)}`;
  const gt = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(c0, 3)).setAttribute('d', new THREE.Float32BufferAttribute(d0, 2));
  const trazoUni = { value: new THREE.Color(trazo) };
  poner(new THREE.LineSegments(gt, pintura({ tinta: trazoUni },
    `attribute vec2 d; varying float a; void main(){ vec2 c = vec2(${correr}, position.z), p = c + d; a = 1.0 - smoothstep(${(R * 0.55).toFixed(1)}, ${R.toFixed(1)}, length(c - vec2(${ox.toFixed(1)}, ${oz.toFixed(1)}))); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, ${forma ? `${(forma.y + 0.02).toFixed(3)} + ola(p)` : 'ola(p) * (1.0 - lejos(p)) + 0.04'}, p.y, 1.0); }`,
    'uniform vec3 tinta; varying float a; void main(){ gl_FragColor = vec4(tinta, a * 0.9);\n#include <colorspace_fragment>\n }', { transparent: true, depthWrite: false })));

  /* ---- a bay's foam: a band along the waterline, on the wet side, that comes and goes ---- */
  if (forma?.orilla && forma.orilla.length > 1) {
    const o = forma.orilla, pos: number[] = [], borde: number[] = [], ix: number[] = [];
    let s = 0;
    for (let i = 0; i < o.length; i++) {
      const [ax, az] = o[Math.max(0, i - 1)], [bx, bz] = o[Math.min(o.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1;
      let nx = -(bz - az) / l, nz = (bx - ax) / l; const [x, z] = o[i];
      if (!forma.moja(x + nx * 3, z + nz * 3)) { nx = -nx; nz = -nz; } // the band lies on the water
      if (i) s += Math.hypot(x - o[i - 1][0], z - o[i - 1][1]);
      pos.push(x + nx * 0.4, s, z + nz * 0.4, x + nx * 2.4, s, z + nz * 2.4); borde.push(1, 0);
      if (i) { const b = 2 * i; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); }
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('borde', new THREE.Float32BufferAttribute(borde, 1)); g.setIndex(ix);
    // y carries the distance along the shore, so that the foam swells in a slow run along it; the outer edge fades
    poner(new THREE.Mesh(g, pintura({},
      `attribute float borde; varying float a; void main(){ a = (0.35 + 0.65 * (0.5 + 0.5 * sin(0.9 * t - position.y * 0.035))) * 0.95 * borde; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, ${(forma.y + 0.1).toFixed(3)}, position.z, 1.0); }`,
      'varying float a; void main(){ gl_FragColor = vec4(vec3(0.97, 0.985, 0.98), a);\n#include <colorspace_fragment>\n }', { transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  }

  /* ---- foam: patches born along the hull that spread, shrink and are left behind ---- */
  if (casco && avance > 0) {
    const { eslora: L, manga: B } = casco, largo = L * 2.3, H = (L / 2).toFixed(2), blanco = 'varying float a; void main(){ gl_FragColor = vec4(vec3(0.93, 0.965, 0.95), a); ' + '\n#include <colorspace_fragment>\n }';
    // half the hull's beam at the waterline, from stern (u = 0) to stem (u = 1)
    const MANGA = `float manga(float x){ float u = clamp((x + ${H}) / ${L.toFixed(2)}, 0.0, 1.0); return ${(B / 2).toFixed(2)} * pow(1.0 - pow(max(0.0, u - 0.5) / 0.5, 2.2), 0.8) * (0.55 + 0.45 * min(1.0, u * 3.5)); }`;
    const p0: number[] = [], e0: number[] = [], f: number[] = [], m = 900, lados = 9;
    // each patch: where on its path it starts (0–1), which side and how far out it goes, its size, and whether it is of the bow or of the stern
    for (let i = 0; i < m; i++) {
      const s = azar(), lado = i % 2 ? 1 : -1, abre = azar() ** 1.4, talla = 0.14 + 0.3 * azar() ** 2, popa = i % 5 > 2 ? 1 : 0, g = azar() * 6.28;
      const v = Array.from({ length: lados }, (_, k) => { const a = (k / lados) * 2 * Math.PI, r = 0.7 + 0.45 * azar(); return [Math.cos(a) * r * 2.3, Math.sin(a) * r * 0.7]; });
      for (let k = 1; k < lados - 1; k++) for (const q of [v[0], v[k + 1], v[k]]) { p0.push(q[0], 0, q[1]); e0.push(s, lado * abre, talla, popa); f.push(g); }
    }
    const ge = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p0, 3)).setAttribute('e', new THREE.Float32BufferAttribute(e0, 4)).setAttribute('g', new THREE.Float32BufferAttribute(f, 1));
    poner(new THREE.Mesh(ge, pintura({},
      `${MANGA} attribute vec4 e; attribute float g; varying float a; void main(){
        float s = fract(e.x + t * ${(avance / largo).toFixed(5)}), x0 = mix(${(L * 0.49).toFixed(2)}, ${(-L * 0.47).toFixed(2)}, e.w), x = x0 - s * ${largo.toFixed(2)}, dejado = x0 - x, lado = e.y < 0.0 ? -1.0 : 1.0, r = abs(e.y);
        float z = e.w > 0.5 ? e.y * (${(B * 0.3).toFixed(2)} + dejado * 0.035) : lado * (max(manga(x), ${(B * 0.3).toFixed(2)}) + 0.12 + r * 0.7 + dejado * (0.012 + 0.11 * r));
        a = pow(1.0 - s, 1.6) * smoothstep(0.0, 0.02, s) * 0.92; float k = e.z * (0.7 + s * 2.2) * (0.85 + 0.15 * sin(t * 1.3 + g)); vec2 p = vec2(x, z) + position.xz * k;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, ola(p) + 0.05, p.y, 1.0); }`, blanco, { transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    // the white water that hugs the hull, widest where the stem throws it aside
    const q0: number[] = [], qi: number[] = [], pasos = 90;
    for (const lado of [-1, 1]) for (let k = 0; k <= pasos; k++) { q0.push(k / pasos, lado, 0, k / pasos, lado, 1); const b = q0.length / 3 - 2; if (k < pasos) qi.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    const gq = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(q0, 3)); gq.setIndex(qi);
    poner(new THREE.Mesh(gq, pintura({},
      `${MANGA} varying float a; void main(){ float x = mix(${(-L * 0.5).toFixed(2)}, ${(L * 0.497).toFixed(2)}, position.x), u = position.x;
        float ancho = 0.16 + 0.1 * sin(x * 1.7 + t * 2.1) + 0.07 * sin(x * 4.3 + t * 3.7) + 0.75 * smoothstep(0.72, 0.93, u) * (1.0 - smoothstep(0.96, 1.0, u)), z = position.y * (manga(x) - 0.25 + position.z * (0.3 + ancho)); a = 0.9;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(x, ola(vec2(x, z)) + 0.07, z, 1.0); }`, blanco, { transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  }
  const diaTintas = tintas.map((c) => new THREE.Color(c)), diaTrazo = new THREE.Color(trazo), diaCielo = new THREE.Color(cielo);
  const nocheTintas = [0x0c1a27, 0x162b3b, 0x223d50].map((c) => new THREE.Color(c)), nocheTrazo = new THREE.Color(0x3a5a70), nocheCielo = new THREE.Color(0x162034);
  return {
    grupo,
    mover: (t) => { tiempo.value = t; },
    tema: (oscuro) => {
      const ts = oscuro ? nocheTintas : diaTintas;
      hondo.value.copy(ts[0]); medio.value.copy(ts[1]); cresta.value.copy(ts[2]);
      trazoUni.value.copy(oscuro ? nocheTrazo : diaTrazo);
      cieloUni.value.copy(oscuro ? nocheCielo : diaCielo);
    },
  };
}
