/**
 * The Mimosa at anchor off Punta Cuevas, her boats rowing to the beach and back, and a line on the water that gives the
 * distance. Where she anchored and where the boats came ashore are not known (#475): the place passes both in, and shows
 * none of this until they are. The boats are illustrative: how many there were, and how long a trip took, are not known
 * either. They row 90 s a crossing, many times faster than life, and the ship's panel says so.
 *
 * Coordinates are the scene's: x east, z south, y up, in metres.
 */
import * as THREE from 'three';
import { construirMimosa, type Mimosa } from '../barcos/mimosa';
import { fundir } from './fundir';

type XZ = [number, number];

/** Seconds a boat takes from the ship to the beach; how far the ship swings on her cable (rad) and how slowly (s). */
export const CRUCE = 90;
const VAIVEN = 0.07, PERIODO = 40;
/** The wind, and so the bow, from the south-west (x east, z south). */
const VIENTO: XZ = [-Math.SQRT1_2, Math.SQRT1_2];

/** A boat's point at u (0 at the ship, 1 at the landing), on a curve that bends to one side (`lado` = 1 or −1) of the straight way. */
export function pasoDelBote(u: number, a: XZ, b: XZ, lado: number): XZ {
  const dx = b[0] - a[0], dz = b[1] - a[1], k = 0.18 * lado;
  const c: XZ = [(a[0] + b[0]) / 2 - dz * k, (a[1] + b[1]) / 2 + dx * k], v = 1 - u;
  return [v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]];
}

/** A ship's boat, about 7 m, four rowers and their oars, bow towards +x. */
function bote(): THREE.Group {
  const g = new THREE.Group(), madera = new THREE.MeshLambertMaterial({ color: 0xb49e84 }), gente = new THREE.MeshLambertMaterial({ color: 0x5c6467 });
  const s = new THREE.Shape([new THREE.Vector2(-3.4, -0.6), new THREE.Vector2(2.6, -0.8), new THREE.Vector2(3.6, 0), new THREE.Vector2(2.6, 0.8), new THREE.Vector2(-3.4, 0.6)]);
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.15, 0), madera));
  const remos = new THREE.Group(); remos.name = 'remos'; g.add(remos);
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.9, 6), gente); p.position.set(-2 + i * 1.2, 0.85, 0); g.add(p);
    for (const lado of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 3.2).translate(0, 0, lado * 1.6), madera); r.position.set(-2 + i * 1.2, 0.5, 0); remos.add(r); }
  }
  return g;
}

export interface Fondeo {
  grupo: THREE.Group;
  mover: (t: number) => void;
  distancia: number;
  etiqueta: string;
  barco: Mimosa;
  /** Where the whale must not surface: the ship and the two boats. */
  evitar: () => XZ[];
  /** The view from her deck: at the rail on the landing's side, 5 m over the water, looking at the beach. */
  cubierta: { target: THREE.Vector3; pos: THREE.Vector3 };
  /** The measuring line, so the place can hide it in Frente. */
  medida: THREE.Object3D;
}

export function fondeo({ fondeo: F, desembarco: D, y, quieto, lado = 1 }: { fondeo: XZ; desembarco: XZ; y: number; quieto: boolean; lado?: number }): Fondeo {
  const grupo = new THREE.Group(), barco = construirMimosa({ velas: 'aferradas', interior: false, palida: true });
  for (const g of [...Object.values(barco.G), barco.estribor, barco.boteEstribor]) fundir(g, { vivos: barco.banderas.map((b) => b.o) });
  const rumbo = Math.atan2(-VIENTO[1], VIENTO[0]); // the ship's +x (bow) turned to face the wind
  barco.ship.position.set(F[0], y, F[1]); barco.ship.rotation.y = rumbo; grupo.add(barco.ship);

  const distancia = Math.hypot(D[0] - F[0], D[1] - F[1]), hacia: XZ = [(D[0] - F[0]) / distancia, (D[1] - F[1]) / distancia];
  const costado: XZ = [F[0] + hacia[0] * 6, F[1] + hacia[1] * 6]; // the boats leave from her side facing the beach
  const botes = [bote(), bote()]; for (const b of botes) { b.visible = !quieto; grupo.add(b); } // still boats would read as a fact: with less motion, none
  const anillo = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.8, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  anillo.position.set(D[0], y + 0.12, D[1]); grupo.add(anillo);

  const medida = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(F[0], y + 0.4, F[1]), new THREE.Vector3(D[0], y + 0.4, D[1])]), new THREE.LineDashedMaterial({ color: 0x22282b, dashSize: 6, gapSize: 5, transparent: true, opacity: 0.7 }));
  medida.computeLineDistances(); grupo.add(medida);

  const poner = (b: THREE.Group, u: number, vuelta: boolean, t: number) => {
    const p = pasoDelBote(u, costado, D, lado), q = pasoDelBote(Math.min(1, u + 0.01), costado, D, lado);
    b.position.set(p[0], y, p[1]); b.rotation.y = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) + (vuelta ? Math.PI : 0);
    (b.getObjectByName('remos') as THREE.Group).rotation.y = 0.35 * Math.sin(t * 2.4); // the oars sweep in time
  };
  const mover = (t: number) => {
    if (quieto) return;
    barco.ship.rotation.y = rumbo + VAIVEN * Math.sin((2 * Math.PI * t) / PERIODO);
    const ida = (t / CRUCE) % 1, vuelta = 1 - ((t / CRUCE + 0.5) % 1);
    poner(botes[0], ida, false, t); poner(botes[1], vuelta, true, t);
    (anillo.material as THREE.MeshBasicMaterial).opacity = ida > 0.94 ? 0.9 * (1 - (ida - 0.94) / 0.06) : 0; // where the boat touches bottom
  };
  poner(botes[0], 0.3, false, 0); poner(botes[1], 0.7, true, 0);

  const cubierta = {
    pos: new THREE.Vector3(F[0] + hacia[0] * 3, y + 5, F[1] + hacia[1] * 3),
    target: new THREE.Vector3(D[0], y + 3, D[1]),
  };
  return {
    grupo, mover, distancia, barco, cubierta, medida,
    etiqueta: `≈ ${Math.round(distancia / 50) * 50} m · lugar aproximado`,
    evitar: () => [F, [botes[0].position.x, botes[0].position.z], [botes[1].position.x, botes[1].position.z]],
  };
}
