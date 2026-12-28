/**
 * A right whale's tail that rises now and then out of a place's sea: one at a time, far from the shore, only where the
 * camera is looking. Illustrative, and drawn 1.5 times larger than life so that it reads from far away, as the birds are.
 *
 * The whale is the southern right whale (ballena franca austral), the whale of the Golfo Nuevo: it comes into the gulf
 * from June to December, so a July landing, as the Mimosa's in 1865, fell in its season. Its tail is all black, smooth on
 * its trailing edge, with a deep notch in the middle and no white underneath (a humpback's is white below and ragged: easy
 * to get wrong). Its blow is a V, two puffs about 5 m high, and comes first one time in three.
 */
import * as THREE from 'three';
import { rng as azar } from './geo';

/** Seconds: before the first whale, between whales, from the back breaking the water to the tail gone, the footprint's fade, a blow's lead. */
export const PRIMERA_BALLENA = 25;
export const ESPERA_BALLENA: [number, number] = [90, 240];
export const DURA = 6.5;
export const HUELLA = 8;
export const SOPLO_ANTES = 2;
/** Metres a whale keeps from the shore and from the ship and her boats; how often a blow comes first; the tail's span; how much larger it is drawn. */
export const LEJOS_ORILLA = 30;
export const LEJOS_BARCO = 120;
export const SOPLO = 1 / 3;
export const ANCHO_COLA = 5;
export const GRANDE = 1.5;

/** A place's water: wet or not, metres to the shore, its level, points to keep away from, and the x and z range to look in. */
export interface AguaDeBallenas {
  moja: (x: number, z: number) => boolean;
  orilla: (x: number, z: number) => number;
  y: number;
  evitar?: () => [number, number][];
  caja: [[number, number], [number, number]];
}

/**
 * A spot where a whale may surface: wet, far from the shore and from what `evitar` names, and seen. `null` if none turns up.
 * `muestra`, when given, proposes the candidates (points under the camera's frame); otherwise they come from `caja`.
 */
export function elegirLugar(r: () => number, agua: AguaDeBallenas, seVe: (x: number, z: number) => boolean, intentos = 60, muestra?: () => [number, number] | null): [number, number] | null {
  const [[x0, x1], [z0, z1]] = agua.caja, lejos = agua.evitar?.() ?? [];
  for (let i = 0; i < intentos; i++) {
    const m = muestra ? muestra() : [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)];
    if (!m) continue;
    const [x, z] = m;
    if (!agua.moja(x, z) || agua.orilla(x, z) < LEJOS_ORILLA) continue;
    if (lejos.some(([a, b]) => Math.hypot(x - a, z - b) < LEJOS_BARCO)) continue;
    if (seVe(x, z)) return [x, z];
  }
  return null;
}

/** Seen from above (Planta, or a camera turned overhead), a tail reads as a blot: no whale then. */
export function puedeSalir(adelante: { y: number }): boolean {
  return adelante.y >= -0.85;
}

const suave = (a: number, b: number, u: number) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The tail at u (0 to 1 over DURA): how high the tail stock stands over the water (m), its pitch (rad), how far the tail is lifted (0–1). */
export function pose(u: number): { alza: number; giro: number; cola: number } {
  return {
    alza: -3 + 7 * suave(0, 0.42, u) - 10 * suave(0.62, 1, u),
    giro: -0.5 * (1 - suave(0, 0.42, u)) + 0.4 * suave(0.62, 1, u),
    cola: suave(0.18, 0.42, u),
  };
}

const NEGRO = 0x2d3436;

/** The tail, its span along x and standing up along y from its root at the origin, at true size (GRANDE is applied by the group). */
function cola(): THREE.Group {
  const g = new THREE.Group(), negro = new THREE.MeshBasicMaterial({ color: NEGRO, side: THREE.DoubleSide }), k = ANCHO_COLA / 62;
  const tallo = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 2.4, 10).translate(0, -1.2, 0), negro); tallo.scale.z = 0.7; g.add(tallo);
  // the outline of the drawing in the proposal: a smooth trailing edge with a deep notch, the flukes curving back to their tips
  const s = new THREE.Shape(), P = (x: number, y: number) => new THREE.Vector2(x * k, (19 - y) * k);
  const c = (a: number[], b: number[], d: number[]) => s.bezierCurveTo(P(a[0], a[1]).x, P(a[0], a[1]).y, P(b[0], b[1]).x, P(b[0], b[1]).y, P(d[0], d[1]).x, P(d[0], d[1]).y);
  s.moveTo(P(0, 19).x, P(0, 19).y);
  c([-6, 28], [-20, 34], [-31, 29]); c([-26, 27], [-18, 24], [-11, 21]); c([-6, 19], [-2, 15], [-1, 12]);
  s.lineTo(P(1, 12).x, P(1, 12).y);
  c([2, 15], [6, 19], [11, 21]); c([18, 24], [26, 27], [31, 29]); c([20, 34], [6, 28], [0, 19]);
  const aleta = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 10 }).translate(0, -1.2 * k, -0.07), negro);
  aleta.rotation.x = Math.PI; aleta.position.y = 0; g.add(aleta); // drawn upside down in the SVG: the notch goes up, the root down
  g.userData.aleta = aleta;
  return g;
}

export interface Ballenas { grupo: THREE.Group; mover: (t: number, camara: THREE.Camera) => void }

/** One whale at a time on a place's water. `t` is seconds since the view opened. Pieces are built once and only shown or hidden. */
export function ballenas({ agua, semilla = 1 }: { agua: AguaDeBallenas; semilla?: number }): Ballenas {
  const r = azar(semilla * 131 + 17), entre = ([a, b]: [number, number]) => a + r() * (b - a);
  const grupo = new THREE.Group(); grupo.visible = false; grupo.scale.setScalar(GRANDE);
  const tail = cola(); grupo.add(tail);
  const lomo = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.55, 3), new THREE.MeshBasicMaterial({ color: NEGRO })); grupo.add(lomo);
  const huella = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2).scale(6, 1, 3), new THREE.MeshBasicMaterial({ color: 0xeef3f2, transparent: true, depthWrite: false })); huella.position.y = 0.06; grupo.add(huella);
  const blanco = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), soplo = new THREE.Group();
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.7, 5 / GRANDE, 10, 1, true).translate(0, 2.5 / GRANDE, 0), blanco); c.rotation.z = s * 0.35; c.position.x = s * 0.25; soplo.add(c); }
  grupo.add(soplo);
  for (const o of grupo.children) o.frustumCulled = false;

  let sigue = PRIMERA_BALLENA + r() * 10, salida: { t0: number; tb: number; fin: number; sopla: boolean } | null = null;
  const v = new THREE.Vector3(), adelante = new THREE.Vector3();
  const seVe = (camara: THREE.Camera) => (x: number, z: number) => {
    v.set(x, agua.y, z).project(camara);
    return Math.abs(v.x) < 0.85 && Math.abs(v.y) < 0.85 && v.z < 1 && v.z > -1;
  };
  // a random point of the frame, from a little above its middle down, carried along the camera's ray to the water
  const rayo = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -agua.y), pt = new THREE.Vector2(), hit = new THREE.Vector3();
  const enCuadro = (camara: THREE.Camera) => (): [number, number] | null => {
    pt.set(r() * 1.4 - 0.7, r() * 1.1 - 0.8); rayo.setFromCamera(pt, camara);
    return rayo.ray.intersectPlane(plano, hit) ? [hit.x, hit.z] : null;
  };
  return {
    grupo,
    mover: (t, camara) => {
      if (!salida) {
        if (t < sigue) return;
        camara.getWorldDirection(adelante);
        const p = puedeSalir(adelante) ? elegirLugar(r, agua, seVe(camara), 60, enCuadro(camara)) : null;
        if (!p) { sigue = t + 5; return; } // looked away or nowhere to surface: try again a little later
        const sopla = r() < SOPLO, tb = t + (sopla ? SOPLO_ANTES : 0);
        salida = { t0: t, tb, fin: tb + DURA + HUELLA, sopla };
        // the tail shows its broad side to whoever looks (within about 20°): edge on, it would be a stick
        grupo.position.set(p[0], agua.y, p[1]); grupo.rotation.y = Math.atan2(camara.position.x - p[0], camara.position.z - p[1]) + (r() - 0.5) * 0.7; grupo.visible = true;
      }
      if (t >= salida.fin) { grupo.visible = false; salida = null; sigue = t + entre(ESPERA_BALLENA); return; }
      // the blow, if any, rises and fades over 1.5 s before the back breaks the water
      const b = (t - salida.t0) / 1.5; soplo.visible = salida.sopla && b < 1; blanco.opacity = 0.85 * (1 - b) * Math.min(1, b * 4);
      const u = Math.min(1, Math.max(0, (t - salida.tb) / DURA)), { alza, giro, cola: alzada } = pose(u);
      tail.visible = t >= salida.tb && u < 1; tail.position.y = alza / GRANDE; tail.rotation.x = giro; (tail.userData.aleta as THREE.Mesh).rotation.x = Math.PI + (1 - alzada) * 1.2;
      lomo.visible = t >= salida.tb && u < 0.3; lomo.position.y = (-0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, u / 0.3))) / GRANDE; lomo.position.z = -3.2; // the back, ahead of the tail on the far side, before it dives
      const h = (t - salida.tb - DURA * 0.8) / HUELLA; huella.visible = h > -0.2 && h < 1; (huella.material as THREE.MeshBasicMaterial).opacity = 0.75 * Math.min(1, (h + 0.2) * 5) * (1 - Math.max(0, h));
    },
  };
}
