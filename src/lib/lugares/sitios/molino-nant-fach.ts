/**
 * Molino Harinero Nant Fach · near Trevelin (km 56 of ruta 259): a museum in a reproduction of the area's old
 * flour mills. Local frame: x = East, z = South, the origin at the museum (OpenStreetMap node 4079321498).
 * OpenStreetMap has no outline for the mill: its size, which way it faces, the log walls, steep roof,
 * half-timbered gable and the waterwheel with its flume are drawn from photos (approximate). The access
 * road, paths and neighbouring outlines come from OpenStreetMap. No cemetery.
 */
import * as THREE from 'three';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { desdeArriba, sur } from '../geo';
import terreno from '../terrenos/molino-nant-fach.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: EN): [number, number] => [e, -n];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, ext, house, chevron, opening, place, senda, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Molino_Harinero_Nant_Fach', 'Molino Harinero Nant Fach')}», y en inglés, «${A('https://en.wikipedia.org/wiki/Trevelin', 'Trevelin')}» (CC BY-SA 4.0), resumidos`,
    `ubicación, camino y senderos: ${A('https://www.openstreetmap.org/node/4079321498', 'OpenStreetMap')} (ODbL)`,
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
  ]);

  /* ---------- the mill: log walls on a raised base, a steep roof, a front cross-gable ---------- */
  const molino = new THREE.Group(), linea = c.linea();
  world.add(molino);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat, g: THREE.Object3D = molino) => { const o = outlined(geo, mat, linea); g.add(o); return o; };
  const M = { L: 12, W: 8, base: 1.0, eave: 3.2, ridge: 7.4 }; // sizes approximate (photos)
  const x0 = -M.L / 2, x1 = M.L / 2, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
  add(new THREE.BoxGeometry(M.L, M.base, M.W).translate(0, M.base / 2, 0), baseMat); // stone and post base
  add(alongX(ext(house(M.W, M.eave, M.ridge), M.L)).translate(x0, M.base, 0));
  add(alongX(ext(chevron(M.W, M.eave, M.ridge, 0.45), M.L + 0.8)).translate(x0 - 0.4, M.base + 0.03, 0), roofMat);
  for (let y = M.base + 0.3; y < M.base + M.eave; y += 0.3) for (const s of [-1, 1]) molino.add(polyline([V(x0, y, s * (M.W / 2 + 0.01)), V(x1, y, s * (M.W / 2 + 0.01))], softLine)); // the logs
  // the cross-gable on the front, with its half-timbered gable
  const G = { x: -1.6, W: 5, d: 1.4, eave: 3.2, ridge: 6.6 };
  add(ext(house(G.W, G.eave, G.ridge), G.d).translate(G.x, M.base, M.W / 2));
  add(ext(chevron(G.W, G.eave, G.ridge, 0.35), G.d + 0.4).translate(G.x, M.base + 0.03, M.W / 2 + 0.05), roofMat);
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
    for (const u of [-4.6, 2.4, 4.4]) place(molino, ab({ w: 0.8, h: 0.9, kind: 'rect' }), frente, u, M.base + 1.2);
    // steps up to the door
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(1.6, 0.25, 0.35).translate(G.x, M.base - 0.25 * k - 0.12, M.W / 2 + G.d + 0.18 + 0.35 * k), baseMat);
  }
  // the waterwheel at the east end and the wooden flume that feeds it from above
  const rueda = new THREE.Group(), giro = new THREE.Group();
  rueda.position.set(x1 + 0.9, 2.6, 0.6); rueda.rotation.y = Math.PI / 2; rueda.add(giro); molino.add(rueda);
  {
    const R = 2.4;
    add(new THREE.TorusGeometry(R, 0.1, 6, 36), baseMat, giro);
    add(new THREE.TorusGeometry(R - 0.45, 0.07, 6, 32), baseMat, giro);
    for (let i = 0; i < 6; i++) { const s = add(new THREE.BoxGeometry(2 * R, 0.12, 0.12), baseMat, giro); s.rotation.z = (i / 6) * Math.PI; }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI, p = add(new THREE.BoxGeometry(0.5, 0.08, 0.7), wallMat, giro); p.position.set(Math.cos(a) * (R - 0.22), Math.sin(a) * (R - 0.22), 0); p.rotation.z = a; } // paddles
    add(new THREE.BoxGeometry(0.6, 0.35, 9).translate(x1 + 0.9, 5.35, -3.9), baseMat); // flume
    for (const z of [-7.5, -3.6]) add(new THREE.BoxGeometry(0.2, 5.2, 0.2).translate(x1 + 0.9, 2.6, z), baseMat); // its posts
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
    id: 'molino', tipo: 'edificio', nombre: 'Molino Nant Fach', linea, hits: mallas(molino), vuelo: { target: V(0, 3, 2), pos: V(18, 7, 22) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Molino Nant Fach</h1>
  <dl class="datos"><dt>Constructor</dt><dd>Mervyn Evans</dd><dt>Es</dt><dd>reproducción de los viejos molinos harineros de la zona</dd><dt>Hoy</dt><dd>museo</dd></dl>
  <p>Mervyn Evans, bisnieto del colono Thomas Dalar Evans (que se estableció en la región en 1894), construyó esta reproducción de los molinos harineros que funcionaron en la zona desde fines del siglo XIX hasta mediados del XX. Según Wikipedia en inglés, reproduce el molino «Los Andes» de John Daniel Evans.</p>
  <p>El museo guarda objetos de la vida diaria de los primeros galeses: utensilios, ropa, escritos.</p>
  <p class="ph">El mapa abierto no tiene la planta del molino: tamaño, orientación, muros, techo y rueda se dibujaron a partir de fotos (ubicación aproximada).</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá el molino.',
    vistas: {
      frente: { nombre: 'Frente', target: V(0, 3.2, 1), pos: V(16, 6, 24) },
      rueda: { nombre: 'La rueda', target: V(x1 + 0.9, 2.6, 0.6), pos: V(x1 + 12, 4, 8) },
      planta: { nombre: 'Planta', ...desdeArriba([10, -10], 160, sur()) },
    },
    relieve: { datos: terreno, eje: 0, lado: 1200 },
    vistaInicial: 'frente',
    intro: { target: V(0, 3, 0), pos: V(35, 22, 45) },
    limites: { x: [-120, 160], z: [-240, 120] }, distancia: [6, 300], enfoque: { d: 22, h: 10 },
    animar: () => { giro.rotation.z -= 0.008; },
    inicio: () => `<div class="kicker">Lugar · cerca de Trevelin, Chubut</div><h1>Molino Harinero Nant Fach</h1>
  <p>Un museo en el km 56 de la ruta 259, a 22 km de Trevelin, dentro de una reproducción de los viejos molinos harineros de la zona, construida por Mervyn Evans. Trevelin —en galés Trefelin, «pueblo del molino»— toma su nombre del molino harinero de John Daniel Evans, el de la Compañía Andes (la Wikipedia en inglés fecha en 1891 su primer molino; la española, en 1918 el de la Compañía Andes). La molienda decayó desde 1949, cuando el gobierno nacional declaró que la región no era apta para el trigo y las tierras pasaron a la cría de ganado.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el molino. La ubicación, el camino de acceso y los senderos vienen de OpenStreetMap; la forma del molino y su rueda, de fotos (ubicación aproximada). Los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
