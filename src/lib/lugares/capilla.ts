/**
 * A plain single-nave chapel, the shape most chapels of the valley share: walls on a low plinth and an
 * iron roof whose two ends are each either a gable (`'hastial'`) or a hip (`'faldon'`, a sloped end, the
 * «techo a tres o cuatro aguas»). The nave runs along local x, from x0 = −largo/2 to x1 = largo/2;
 * doors, windows, porches and bellcotes are added by each place with the engine's `opening` and `place`.
 */
import * as THREE from 'three';
import type { Contexto } from './motor-escena';

export type Extremo = 'hastial' | 'faldon';

export interface Nave {
  largo: number;
  ancho: number;
  alero: number;
  /** Ridge height; defaults to the engine's usual roof pitch. */
  cumbrera?: number;
  /** The −x end and the +x end. */
  extremos?: [Extremo, Extremo];
  /** Plinth height (0 for none). */
  zocalo?: number;
  /** Roof overhang. */
  vuelo?: number;
  /** Materials for the walls, the roof and the plinth; the engine's plain ones by default. */
  muro?: THREE.Material;
  techo?: THREE.Material;
  zocaloMat?: THREE.Material;
}

export function nave(c: Contexto, grupo: THREE.Group, linea: THREE.LineBasicMaterial, n: Nave) {
  const { V, outlined, SL } = c;
  const wallMat = n.muro ?? c.wallMat, roofMat = n.techo ?? c.roofMat, baseMat = n.zocaloMat ?? c.baseMat;
  const { largo: L, ancho: W, alero } = n;
  const cumbrera = n.cumbrera ?? alero + (SL * W) / 2;
  const [e0, e1] = n.extremos ?? ['hastial', 'hastial'];
  const o = n.vuelo ?? 0.3, x0 = -L / 2, x1 = L / 2;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const m = outlined(geo, mat, linea); grupo.add(m); return m; };

  // walls, and a gable triangle at each gabled end, its slopes 2 cm under the roof's plane: in it, wall and iron flicker
  add(new THREE.BoxGeometry(L, alero, W).translate(0, alero / 2, 0), wallMat);
  for (const [extremo, x, s] of [[e0, x0, -1], [e1, x1, 1]] as [Extremo, number, number][]) {
    if (extremo !== 'hastial') continue;
    const baja = 0.02, m = (W / 2) * (1 - baja / (cumbrera - alero)), tri = new THREE.Shape([new THREE.Vector2(-m, alero), new THREE.Vector2(m, alero), new THREE.Vector2(0, cumbrera - baja)]);
    add(new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1).rotateY(Math.PI / 2).translate(x - s * 0.1, 0, 0), wallMat);
  }
  if (n.zocalo) add(new THREE.BoxGeometry(L + 0.06, n.zocalo, W + 0.06).translate(0, n.zocalo / 2, 0), baseMat);

  // the roof: two long slopes, plus a sloped triangle at each hipped end
  const xa = x0 - o, xb = x1 + o, za = -W / 2 - o, zb = W / 2 + o, ye = alero - o * ((cumbrera - alero) / (W / 2));
  const r0 = e0 === 'faldon' ? x0 + W / 2 : xa, r1 = e1 === 'faldon' ? x1 - W / 2 : xb;
  const A = V(xa, ye, za), B = V(xb, ye, za), C = V(xb, ye, zb), D = V(xa, ye, zb), R0 = V(r0, cumbrera, 0), R1 = V(r1, cumbrera, 0);
  const tris: THREE.Vector3[] = [A, R0, B, B, R0, R1, D, C, R0, C, R1, R0];
  if (e0 === 'faldon') tris.push(A, D, R0);
  if (e1 === 'faldon') tris.push(B, R1, C);
  const g = new THREE.BufferGeometry().setFromPoints(tris);
  g.computeVertexNormals();
  add(g, new THREE.MeshLambertMaterial({ color: (roofMat as THREE.MeshLambertMaterial).color, side: THREE.DoubleSide }));
  return { x0, x1, cumbrera };
}
