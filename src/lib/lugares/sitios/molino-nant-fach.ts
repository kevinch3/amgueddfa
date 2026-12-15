/**
 * Molino Harinero Nant Fach · near Trevelin (km 56 of ruta 259): a museum in a reproduction of the area's old
 * flour mills. Local frame: x = East, z = South, the origin at the museum (OpenStreetMap node 4079321498).
 * OpenStreetMap has no outline for the mill: its size, which way it faces, the log walls, steep roof,
 * half-timbered gable, the green roof and the waterwheel under its own gable, fed by a flume from the east,
 * are drawn from a Commons photo (approximate). The millrace, the tailrace and the lupins are illustrative. The access
 * road, paths and neighbouring outlines come from OpenStreetMap. No cemetery.
 */
import * as THREE from 'three';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { desdeArriba, sur } from '../geo';
import { detalles } from '../detalle';
import terreno from '../terrenos/molino-nant-fach.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: EN): [number, number] => [e, -n];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, ext, house, chevron, opening, place, senda, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Molino_Harinero_Nant_Fach', 'Molino Harinero Nant Fach')}», y en inglés, «${A('https://en.wikipedia.org/wiki/Trevelin', 'Trevelin')}» (CC BY-SA 4.0), resumidos`,
    `ubicación, camino y senderos: ${A('https://www.openstreetmap.org/node/4079321498', 'OpenStreetMap')} (ODbL)`,
    `forma del molino, la rueda y la canaleta: ${A('https://commons.wikimedia.org/wiki/File:Molino_NantFach.jpg', 'foto de Celesteylighuen en Wikimedia Commons')} (CC BY-SA 3.0)`,
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
  ]);

  /* ---------- the mill: log walls on a raised base, a steep roof, a front cross-gable ---------- */
  const molino = new THREE.Group(), linea = c.linea();
  world.add(molino);
  const verde = new THREE.MeshLambertMaterial({ color: 0xa3c0a4 }), tronco = new THREE.MeshLambertMaterial({ color: 0xd2b48c }), agua = new THREE.MeshBasicMaterial({ color: 0xbfd6dc, side: THREE.DoubleSide });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat, g: THREE.Object3D = molino) => { const o = outlined(geo, mat, linea); g.add(o); return o; };
  const M = { L: 12, W: 8, base: 1.0, eave: 3.2, ridge: 7.4 }; // sizes approximate (photos)
  const x0 = -M.L / 2, x1 = M.L / 2, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
  add(new THREE.BoxGeometry(M.L, M.base, M.W).translate(0, M.base / 2, 0), baseMat); // stone and post base
  add(alongX(ext(house(M.W, M.eave, M.ridge), M.L)).translate(x0, M.base, 0), tronco);
  add(alongX(ext(chevron(M.W, M.eave, M.ridge, 0.45), M.L + 0.8)).translate(x0 - 0.4, M.base + 0.03, 0), verde);
  for (let y = M.base + 0.3; y < M.base + M.eave; y += 0.3) for (const s of [-1, 1]) molino.add(polyline([V(x0, y, s * (M.W / 2 + 0.01)), V(x1, y, s * (M.W / 2 + 0.01))], softLine)); // the logs
  for (let y = M.base + 0.15; y < M.base + M.eave; y += 0.3) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // their ends, crossed at the corners
    add(new THREE.BoxGeometry(0.45, 0.24, 0.24).translate(sx * (M.L / 2 + 0.2), y, sz * (M.W / 2 - 0.15)), tronco);
    add(new THREE.BoxGeometry(0.24, 0.24, 0.45).translate(sx * (M.L / 2 - 0.15), y + 0.15, sz * (M.W / 2 + 0.2)), tronco);
  }
  for (const sx of [-1, 1]) for (const [dz, yv] of [[-1.5, 5.6], [0, 6.6], [1.5, 5.6]]) place(molino, opening({ w: 0.7, h: 0.8, kind: 'rect' }, linea), { axis: 'x', at: sx * M.L / 2, sign: sx as 1 | -1 }, dz * sx, yv - (dz ? 1.6 : 1.4)); // gable-end windows
  // the cross-gable on the front, with its half-timbered gable
  const G = { x: -1.6, W: 5, d: 1.4, eave: 3.2, ridge: 6.6 };
  add(ext(house(G.W, G.eave, G.ridge), G.d).translate(G.x, M.base, M.W / 2), tronco);
  { const s = new THREE.Shape(); s.moveTo(-G.W / 2, G.eave); s.lineTo(G.W / 2, G.eave); s.lineTo(0, G.ridge); s.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), wallMat); m.position.set(G.x, M.base, M.W / 2 + G.d + 0.012); molino.add(m); } // the white infill of the half-timbered gable
  add(ext(chevron(G.W, G.eave, G.ridge, 0.35), G.d + 0.4).translate(G.x, M.base + 0.03, M.W / 2 + 0.05), verde);
  {
    const zf = M.W / 2 + G.d + 0.02, yb = M.base + G.eave, yt = M.base + G.ridge, hw = G.W / 2;
    const tramo = (pts: [number, number][]) => molino.add(polyline(pts.map(([x, y]) => V(G.x + x, y, zf)), inkLine));
    tramo([[-hw, yb], [hw, yb]]);
    for (const x of [-1.2, 0, 1.2]) tramo([[x, yb], [x, yb + (hw - Math.abs(x)) * ((yt - yb) / hw)]]);
    tramo([[-1.2, yb], [0, yt - 0.6]]); tramo([[1.2, yb], [0, yt - 0.6]]);
  }
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const frenteG = { axis: 'z', at: M.W / 2 + G.d, sign: 1 } as const, frente = { axis: 'z', at: M.W / 2, sign: 1 } as const;
    place(molino, ab({ w: 1.0, h: 2.0, kind: 'rect', door: true }), frenteG, G.x, M.base + 0.05);
    place(molino, ab({ w: 0.8, h: 0.9, kind: 'rect' }), frenteG, G.x, M.base + G.eave + 0.4);
    for (const u of [-4.6]) place(molino, ab({ w: 0.8, h: 0.9, kind: 'rect' }), frente, u, M.base + 1.2);
    // steps up to the door
    for (let k = 0; k < 4; k++) { const top = M.base - 0.25 * k, pie = -0.5; add(new THREE.BoxGeometry(1.6, top - pie, 0.35).translate(G.x, (top + pie) / 2, M.W / 2 + G.d + 0.18 + 0.35 * k), baseMat); } // solid down into the ground, so no step hangs in the air
  }
  { // a rail by the steps and along the front
    const z = M.W / 2 + 0.9, xa = x0 + 0.3, xb = G.x - G.W / 2 - 0.2;
    molino.add(polyline([V(xa, M.base + 0.9, z), V(xb, M.base + 0.9, z)], linea)); molino.add(polyline([V(xa, M.base + 0.45, z), V(xb, M.base + 0.45, z)], softLine));
    for (let x = xa; x <= xb + 0.01; x += (xb - xa) / 3) molino.add(polyline([V(x, 0, z), V(x, M.base + 0.9, z)], linea));
    add(new THREE.BoxGeometry(xb - xa, 0.1, 0.9).translate((xa + xb) / 2, M.base - 0.05, M.W / 2 + 0.45), baseMat);
  }
  // the waterwheel on the front, east of the door, under its own gable; the wooden flume feeds it from the east
  const RX = x1 - 2.35, RZ = M.W / 2 + 1.3, RY = 2.75, R = 2.4;
  const rueda = new THREE.Group(), giro = new THREE.Group(), lineaR = c.linea(), fluyen: (() => void)[] = [];
  const addR = (geo: THREE.BufferGeometry, mat: THREE.Material, g: THREE.Object3D = rueda) => { const o = outlined(geo, mat, lineaR); g.add(o); return o; };
  giro.position.set(RX, RY, RZ); rueda.add(giro); world.add(rueda);
  {
    for (const dz of [-0.36, 0.36]) { // two rims, their arms
      addR(new THREE.TorusGeometry(R, 0.09, 6, 40).translate(0, 0, dz), baseMat, giro);
      addR(new THREE.TorusGeometry(R - 0.5, 0.06, 6, 36).translate(0, 0, dz), baseMat, giro);
      for (let i = 0; i < 4; i++) { const s = addR(new THREE.BoxGeometry(2 * R, 0.12, 0.08).translate(0, 0, dz), baseMat, giro); s.rotation.z = (i / 4) * Math.PI; }
    }
    for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * Math.PI, p = addR(new THREE.BoxGeometry(0.5, 0.06, 0.72), wallMat, giro); p.position.set(Math.cos(a) * (R - 0.25), Math.sin(a) * (R - 0.25), 0); p.rotation.z = a + 0.5; } // the buckets, tilted to hold the water
    addR(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 8).rotateX(Math.PI / 2).translate(0, 0, -0.5), baseMat, giro); // the axle, into the mill
    for (const dz of [-0.36, 0.36]) addR(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10).rotateX(Math.PI / 2).translate(0, 0, dz), baseMat, giro);
    // its shelter: a small gable on posts, with timbers and a valance
    const S = { x: RX, W: 5.3, d: 2.9, eave: 4.6, ridge: 6.5 }, zf = M.W / 2 + S.d;
    addR(ext(chevron(S.W, S.eave, S.ridge, 0.3), S.d + 0.3).translate(S.x, M.base + 0.03, M.W / 2), verde);
    for (const sx of [-1, 1]) addR(new THREE.BoxGeometry(0.2, M.base + S.eave, 0.2).translate(S.x + sx * (S.W / 2 - 0.15), (M.base + S.eave) / 2, zf - 0.15), tronco);
    const yb = M.base + S.eave, yt = M.base + S.ridge, hw = S.W / 2, tr = (pts: [number, number][], mat = lineaR) => rueda.add(polyline(pts.map(([x, y]) => V(S.x + x, y, zf)), mat));
    tr([[-hw, yb], [hw, yb]]); tr([[0, yb], [0, yt]]); tr([[-hw * 0.55, yb], [0, yt - 0.7]]); tr([[hw * 0.55, yb], [0, yt - 0.7]]);
    const fleco: [number, number][] = []; for (let i = 0, x = -hw; x <= hw; i++, x = -hw + i * 0.2) fleco.push([x, yb - 0.08 - 0.2 * Math.abs(Math.sin((i * Math.PI) / 3))]);
    tr(fleco, softLine);
    // the flume: a wooden trough on trestles, coming from the east, and the water that falls on the wheel
    const yc = RY + R + 0.45, xa = RX + 0.5, xb = x1 + 15;
    addR(new THREE.BoxGeometry(xb - xa, 0.08, 0.7).translate((xa + xb) / 2, yc - 0.2, RZ), tronco);
    for (const dz of [-0.35, 0.35]) addR(new THREE.BoxGeometry(xb - xa, 0.4, 0.06).translate((xa + xb) / 2, yc, RZ + dz), tronco);
    const corriente = new THREE.Mesh(new THREE.BoxGeometry(xb - xa - 0.1, 0.04, 0.6).translate((xa + xb) / 2, yc + 0.05, RZ), agua); rueda.add(corriente);
    for (let x = x1 + 2.5; x <= xb; x += 4) { // trestles
      for (const dz of [-0.55, 0.55]) rueda.add(polyline([V(x, 0, RZ + dz * 1.8), V(x, yc - 0.2, RZ + dz * 0.6)], lineaR));
      rueda.add(polyline([V(x, yc - 0.25, RZ - 0.5), V(x, yc - 0.25, RZ + 0.5)], lineaR)); rueda.add(polyline([V(x, yc * 0.5, RZ - 0.75), V(x, yc * 0.5, RZ + 0.75)], softLine));
    }
    const caida = new THREE.BufferGeometry().setFromPoints([V(xa, yc, RZ - 0.3), V(xa, yc, RZ + 0.3), V(xa - 0.5, RY + R - 0.3, RZ + 0.3), V(xa, yc, RZ - 0.3), V(xa - 0.5, RY + R - 0.3, RZ + 0.3), V(xa - 0.5, RY + R - 0.3, RZ - 0.3)]);
    rueda.add(new THREE.Mesh(caida, agua));
  }
  { // the tailrace under the wheel, running off downhill, and the millrace arriving from the east (both illustrative)
    const cauce = (pts: [number, number][]) => { for (const d of [-0.5, 0.5]) world.add(polyline(pts.map(([x, z]) => V(x + d * 0.3, 0.05, z + d)), new THREE.LineBasicMaterial({ color: 0x7fa3ad }))); };
    cauce([[RX, RZ], [RX - 2, RZ + 5], [RX - 8, RZ + 11], [RX - 18, RZ + 16], [RX - 32, RZ + 19], [RX - 50, RZ + 26]]);
    cauce([[x1 + 15, RZ], [x1 + 24, RZ - 2], [x1 + 36, RZ - 8], [x1 + 52, RZ - 12], [x1 + 70, RZ - 20]]);
    const DT = detalles(c), azul = { color: 0x7fa3ad, fuerza: 0.55, paso: 5 };
    fluyen.push(DT.corriente(world, [[x1 + 70, RZ - 20], [x1 + 52, RZ - 12], [x1 + 36, RZ - 8], [x1 + 24, RZ - 2], [x1 + 15, RZ]], 0.7, azul)); // towards the flume
    fluyen.push(DT.corriente(world, [[RX, RZ], [RX - 2, RZ + 5], [RX - 8, RZ + 11], [RX - 18, RZ + 16], [RX - 32, RZ + 19], [RX - 50, RZ + 26]], 0.7, azul)); // and away downhill
    fluyen.push(DT.corriente(rueda, [[x1 + 15, RZ], [RX + 0.5, RZ]], 0.4, { y: RY + R + 0.56, paso: 3, largo: 0.5 })); // along the flume
  }
  { // lupins in front, purple in summer (illustrative)
    const lila = new THREE.LineBasicMaterial({ color: 0x8d7bb5 });
    let q = 7;
    const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let k = 0; k < 170; k++) {
      const x = -22 + al() * 40, z = M.W / 2 + 5 + al() * 16, h = 0.5 + al() * 0.5;
      if (Math.abs(x - G.x) < 1.6 || (x > RX - 6 && x < RX + 1 && z < RZ + 9)) continue; // keep the way to the door and the tailrace clear
      world.add(polyline([V(x, 0, z), V(x, h, z)], lila)); world.add(polyline([V(x - 0.12, h * 0.55, z), V(x + 0.12, h * 0.75, z)], lila)); // one small line each, so each stands on its own ground
    }
  }

  /* ---------- around it ---------- */
  senda(([[83.7, 231.0], [78.2, 188.9], [74.4, 173.2], [44.2, 111.5], [33.5, 91.5], [23.3, 72.6], [3.3, 52.7], [-2.7, 38.6], [-3.2, 25.4], [5.5, 6.4], [14.6, -10.4]] as EN[]).map(L), 4); // access road (OSM)
  senda(([[14.6, -10.4], [28.4, -23.2], [49.9, -33.6], [73.0, -37.0], [94.7, -43.1]] as EN[]).map(L), 1.4); // path (OSM)
  senda(([[33.5, 91.5], [13.3, 89.4], [-0.4, 74.9], [-9.3, 65.9], [-22.8, 54.0]] as EN[]).map(L), 1.4);
  for (const h of [
    [[46.7, -46.2], [37.1, -45.8], [37.4, -40.1], [47.0, -40.6]],
    [[77.1, 75.7], [91.2, 71.9], [86.6, 55.1], [72.5, 58.9]],
  ] as EN[][]) world.add(polyline(h.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true)); // neighbouring buildings (OSM outlines)
  for (const [x, z, a] of [[-14, -10, 18], [-9, -16, 15], [16, -14, 17], [-18, 6, 14], [22, 4, 16], [-4, -22, 19]] as [number, number, number][]) arbol(x, z, a); // the tall conifers around it, illustrative

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'rueda', tipo: 'monumento', nombre: 'La rueda y la canaleta', linea: lineaR, hits: mallas(rueda), vuelo: { target: V(RX, RY, RZ), pos: V(RX + 5, 4.5, RZ + 13) },
    ficha: () => `<div class="kicker">Máquina</div><h1>La rueda y la canaleta</h1>
  <p>La rueda hidráulica está en el frente, bajo su propio techito a dos aguas. El agua le llega por arriba, por una canaleta de madera sobre caballetes que viene desde el este; el peso del agua en los cangilones la hace girar, y su eje entra al molino para mover las piedras.</p>
  <p class="ph">Rueda, techito y canaleta se dibujaron a partir de una foto: medidas aproximadas. El canal que trae el agua y el desagüe son ilustrativos: el mapa abierto no los tiene.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'molino', tipo: 'edificio', nombre: 'Molino Nant Fach', linea, hits: mallas(molino), vuelo: { target: V(0, 3, 2), pos: V(18, 7, 22) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Molino Nant Fach</h1>
  <dl class="datos"><dt>Constructor</dt><dd>Mervyn Evans</dd><dt>Es</dt><dd>reproducción de los viejos molinos harineros de la zona</dd><dt>Hoy</dt><dd>museo</dd></dl>
  <p>Mervyn Evans, bisnieto del colono Thomas Dalar Evans (que se estableció en la región en 1894), construyó esta reproducción de los molinos harineros que funcionaron en la zona desde fines del siglo XIX hasta mediados del XX. Según Wikipedia en inglés, reproduce el molino «Los Andes» de John Daniel Evans.</p>
  <p>El museo guarda objetos de la vida diaria de los primeros galeses: utensilios, ropa, escritos.</p>
  <p>Es una casa de troncos sobre una base elevada, con techo verde de chapa y, sobre la puerta, un hastial de entramado de madera a la vista.</p>
  <p class="ph">El mapa abierto no tiene la planta del molino: tamaño, orientación, muros, techo y rueda se dibujaron a partir de una foto (ubicación aproximada).</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá el molino o la rueda.',
    vistas: {
      frente: { nombre: 'Frente', target: V(0.5, 3.4, 2), pos: V(-7, 6, 30) },
      rueda: { nombre: 'La rueda', target: V(RX, RY, RZ), pos: V(RX + 6, 4.5, RZ + 14) },
      planta: { nombre: 'Planta', ...desdeArriba([10, -10], 160, sur()) },
    },
    relieve: { datos: terreno, eje: 0, lado: 1200 },
    vistaInicial: 'frente',
    intro: { target: V(0, 3, 0), pos: V(35, 22, 45) },
    limites: { x: [-120, 160], z: [-240, 120] }, distancia: [6, 300], enfoque: { d: 22, h: 10 },
    animar: () => { giro.rotation.z -= 0.0025; for (const f of fluyen) f(); },
    inicio: () => `<div class="kicker">Lugar · cerca de Trevelin, Chubut</div><h1>Molino Harinero Nant Fach</h1>
  <p>Un museo en el km 56 de la ruta 259, a 22 km de Trevelin, dentro de una reproducción de los viejos molinos harineros de la zona, construida por Mervyn Evans. Trevelin —en galés Trefelin, «pueblo del molino»— toma su nombre del molino harinero de John Daniel Evans, el de la Compañía Andes (la Wikipedia en inglés fecha en 1891 su primer molino; la española, en 1918 el de la Compañía Andes). La molienda decayó desde 1949, cuando el gobierno nacional declaró que la región no era apta para el trigo y las tierras pasaron a la cría de ganado.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el molino o la rueda. La ubicación, el camino de acceso y los senderos vienen de OpenStreetMap; la forma del molino y su rueda, de una foto de Wikimedia Commons (ubicación aproximada). Los árboles, los lupinos y el curso del agua son ilustrativos.</p>
  ${FUENTE}`,
  };
}
