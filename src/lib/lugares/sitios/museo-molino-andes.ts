/**
 * Museo Regional · Molino Andes, Trevelin: the old flour mill that gave the town its name.
 * Local frame: x = East, z = South, the origin at the museum (OpenStreetMap node 11593674656). Every
 * building is its OpenStreetMap outline raised to its mapped number of storeys (`building:levels`, about
 * 3.3 m a storey); the window grid, the cornice, the painted name band and the dragon on its pedestal are
 * drawn from photos (approximate). No cemetery.
 */
import * as THREE from 'three';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { desdeArriba, sur } from '../geo';
import terreno from '../terrenos/museo-molino-andes.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: EN): [number, number] => [e, -n];
const PISO = 3.3;

export default function construir(c: Contexto): Sitio {
  const { V, world, softLine, inkLine, wallMat, roofMat, baseMat, outlined, polyline, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Trevelin', 'Trevelin')}», y en inglés, «${A('https://en.wikipedia.org/wiki/Trevelin', 'Trevelin')}» (CC BY-SA 4.0), resumidos`,
    `edificios, pisos, calle y escultura: ${A('https://www.openstreetmap.org/node/11593674656', 'OpenStreetMap')} (ODbL); fecha del museo: ${A('https://www.wikidata.org/wiki/Q84511176', 'Wikidata')}`,
  ]);

  const extruir = (en: EN[], alto: number, g: THREE.Object3D, linea: THREE.LineBasicMaterial, mat: THREE.Material = wallMat) => {
    const sh = new THREE.Shape(en.map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    const o = outlined(new THREE.ExtrudeGeometry(sh, { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2), mat, linea);
    g.add(o); return o;
  };
  // windows along one wall edge (a → b, in E/N, walking the outline clockwise on the map), `pisos` rows, one every `cada` metres
  const ventanas = (g: THREE.Object3D, linea: THREE.LineBasicMaterial, a: EN, b: EN, pisos: number, cada = 3.2) => {
    const [ax, az] = L(a), [bx, bz] = L(b), len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(len / cada) - 1);
    const ux = (bx - ax) / len, uz = (bz - az) / len, nx = uz, nz = -ux; // the outward normal for edges taken clockwise on the map
    const ang = Math.atan2(-uz, ux);
    for (let p = 0; p < pisos; p++) for (let k = 0; k < n; k++) {
      const t = (k + 1) / (n + 1), w = outlined(new THREE.BoxGeometry(1.1, 1.6, 0.12), roofMat, linea);
      w.position.set(ax + (bx - ax) * t + nx * 0.06, p * PISO + 1.0 + 0.8, az + (bz - az) * t + nz * 0.06); w.rotation.y = ang;
      g.add(w);
    }
  };

  /* ---------- the mill: a four-storey brick block, a two-storey wing, single-storey sheds ---------- */
  const molino = new THREE.Group(), linea = c.linea();
  world.add(molino);
  const MAIN: EN[] = [[1.3, 5.1], [2.2, -0.6], [6.0, -22.8], [21.6, -20.2], [16.9, 7.7]]; // OSM way 1247075390, 4 storeys
  const HM = 4 * PISO + 0.6;
  extruir(MAIN, HM, molino, linea);
  extruir([[6.0, -22.8], [1.8, -23.5], [3.9, -35.8], [10.1, -34.8], [15.6, -33.9], [23.7, -32.5], [21.6, -20.2]], 2 * PISO + 0.4, molino, linea); // 2 storeys
  extruir([[10.1, -34.8], [10.6, -37.7], [6.5, -38.4], [8.2, -48.5], [20.9, -46.4], [19.1, -35.8], [16.0, -36.3], [15.6, -33.9]], PISO + 0.6, molino, linea); // 1 storey
  extruir([[1.3, 5.1], [-5.6, 3.9], [-4.7, -1.8], [2.2, -0.6]], PISO + 0.6, molino, linea); // 1 storey: the entrance
  // a low roof behind the corbelled brick cornice (photos)
  {
    const sh = new THREE.Shape(MAIN.map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    const cornisa = outlined(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(1.02, 1, 1.02), baseMat, linea);
    const [cx, cz] = L([11.6, -6.2]); cornisa.position.set(cx * -0.02, HM - 0.5, cz * -0.02); molino.add(cornisa);
    const techo = outlined(new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(0.92, 1, 0.92), roofMat, linea);
    techo.position.set(cx * 0.08, HM, cz * 0.08); molino.add(techo);
  }
  ventanas(molino, linea, [6.0, -22.8], [2.2, -0.6], 4); // west front, over the lawn
  ventanas(molino, linea, [16.9, 7.7], [21.6, -20.2], 4); // east side
  ventanas(molino, linea, [21.6, -20.2], [6.0, -22.8], 4); // south end
  ventanas(molino, linea, [1.3, 5.1], [16.9, 7.7], 3); // north end, above the entrance block
  { // the painted name band under the top storey on the west front
    const [ax, az] = L([6.0, -22.8]), [bx, bz] = L([2.2, -0.6]), len = Math.hypot(bx - ax, bz - az);
    const f = outlined(new THREE.BoxGeometry(len * 0.8, 0.7, 0.1), new THREE.MeshLambertMaterial({ color: 0xf4efe2 }), linea);
    f.position.set((ax + bx) / 2 - 0.08, 3 * PISO + 0.35, (az + bz) / 2); f.rotation.y = Math.atan2(-(bz - az), bx - ax); molino.add(f);
  }

  /* ---------- the red dragon on its pedestal (OSM artwork «Dragón Rojo»), simplified ---------- */
  const dragon = new THREE.Group(), lineaD = c.linea();
  world.add(dragon);
  {
    const [x, z] = L([-3.7, -12.6]), rojo = new THREE.MeshLambertMaterial({ color: 0x9c3b2e });
    dragon.position.set(x, 0, z);
    const d = (geo: THREE.BufferGeometry, mat: THREE.Material) => dragon.add(outlined(geo, mat, lineaD));
    d(new THREE.CylinderGeometry(0.35, 0.45, 2.4, 8).translate(0, 1.2, 0), baseMat);
    d(new THREE.BoxGeometry(1.6, 0.12, 1.0).translate(0, 2.46, 0), baseMat);
    d(new THREE.BoxGeometry(1.4, 0.5, 0.45).translate(0, 2.95, 0), rojo); // body
    d(new THREE.BoxGeometry(0.3, 0.9, 0.3).translate(0.75, 3.45, 0).rotateZ(-0.2), rojo); // neck
    d(new THREE.ConeGeometry(0.5, 1.2, 3).rotateX(Math.PI / 2).translate(-0.1, 3.6, 0.5), rojo); // wings
    d(new THREE.ConeGeometry(0.5, 1.2, 3).rotateX(-Math.PI / 2).translate(-0.1, 3.6, -0.5), rojo);
    d(new THREE.ConeGeometry(0.12, 1.3, 6).rotateZ(Math.PI / 2).translate(-1.3, 2.95, 0), rojo); // tail
  }

  /* ---------- around it ---------- */
  const escuela: EN[] = [[12.0, 26.5], [18.9, 38.4], [3.5, 47.1], [-3.9, 34.2], [5.7, 28.6], [9.7, 7.9], [22.7, 9.7], [21.7, 15.1], [19.3, 14.7], [16.8, 27.4]];
  const vecinos = new THREE.Group(); world.add(vecinos);
  extruir(escuela, PISO, vecinos, softLine); // Escuela Municipal El Molino (OSM, 1 storey)
  { const [x, z] = L([9, 32]); const r = rotulo('Escuela Municipal El Molino', x, z, 1.6, true); r.position.y = PISO + 2; }
  senda(([[-23.4, 69.2], [-22.2, 65.6], [-21.1, 55.6], [-20.1, -87.1], [-22.4, -91.0], [-44.4, -113.8]] as EN[]).map(L), 9, inkLine);
  { const [x, z] = L([-26, -40]); const r = rotulo('calle Molino Viejo', x, z, 2.2, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  for (const h of [
    [[-32.7, -4.9], [-50.5, -5.0], [-50.4, 4.6], [-41.1, 4.5], [-41.1, 2.7], [-34.7, 2.7], [-34.7, 0.0], [-32.6, 0]],
    [[-30.6, 20.0], [-30.6, 10.7], [-39.4, 10.6], [-39.4, 20.0]],
    [[-43.2, 35.7], [-43.2, 44.2], [-30.8, 44.3], [-30.7, 35.8]],
    [[-30.1, -57.8], [-46.0, -57.8], [-46.0, -47.8], [-42.1, -47.8], [-42.1, -42.3], [-36.8, -42.2], [-36.7, -47.8], [-30.2, -47.8]],
    [[-30.3, -32.8], [-30.2, -42.2], [-42.1, -42.3], [-42.2, -32.9]],
  ] as EN[][]) world.add(polyline(h.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true)); // neighbouring buildings across the street (OSM outlines)
  for (const [e, n] of [[-12, 4], [-13, -28], [30, -5], [32, -30]] as EN[]) { const [x, z] = L([e, n]); arbol(x, z, 9); } // trees, illustrative

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'molino', tipo: 'edificio', nombre: 'Molino Andes', linea, hits: mallas(molino), vuelo: { target: V(5, 7, 10), pos: V(-38, 14, 22) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Molino Andes</h1>
  <dl class="datos"><dt>Molino</dt><dd>de la Compañía Andes, de John Daniel Evans</dd><dt>Cerró</dt><dd>1953</dd><dt>Museo desde</dt><dd>1971</dd>
  <dt>Pisos</dt><dd>4 en el cuerpo principal (OpenStreetMap)</dd></dl>
  <h2>Historia</h2>
  <p>John Daniel Evans inauguró el molino harinero de la Compañía Andes para moler el trigo de las buenas cosechas del valle 16 de Octubre. Fue el más grande e importante de la zona y le dio nombre al pueblo: Trevelin, en galés «pueblo del molino». La Wikipedia en español lo fecha en 1918; la inglesa fecha en 1891 el primer molino de Evans, «Los Andes».</p>
  <p>Tras la muerte de Evans, en 1943, la molienda decayó hasta que el molino cerró en 1953. El edificio fue refaccionado y en 1971 se inauguró allí el Museo Regional, que cuenta la historia del pueblo, ligada a la inmigración galesa y al trigo, con recursos multimedia e interactivos.</p>
  <p class="ph">Las plantas y la cantidad de pisos vienen de OpenStreetMap; ventanas, cornisa y franja del nombre se dibujaron a partir de fotos (aproximadas).</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'dragon', tipo: 'monumento', nombre: 'Dragón Rojo', linea: lineaD, hits: mallas(dragon), vuelo: { target: V(-3.7, 3, 12.6), pos: V(-14, 5, 18) },
    ficha: () => `<div class="kicker">Escultura</div><h1>Dragón Rojo</h1>
  <p>OpenStreetMap registra frente al molino una escultura, «Dragón Rojo». El dragón rojo es el emblema de la ${A('https://es.wikipedia.org/wiki/Bandera_de_Gales', 'bandera de Gales')}.</p>
  <p class="ph">Dibujada de forma simplificada a partir de fotos.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá el molino o el dragón.',
    vistas: {
      frente: { nombre: 'Frente', target: V(6, 7, 9), pos: V(-42, 12, 24) },
      costado: { nombre: 'Costado', target: V(10, 6, 5), pos: V(48, 22, 40) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 190, sur()) },
    },
    relieve: { datos: terreno, eje: 0, lado: 1000 },
    vistaInicial: 'frente',
    intro: { target: V(5, 6, 5), pos: V(-55, 40, 70) },
    limites: { x: [-120, 100], z: [-90, 130] }, distancia: [6, 300], enfoque: { d: 30, h: 16 },
    inicio: () => `<div class="kicker">Lugar · Trevelin, Chubut</div><h1>Museo Regional (Molino Andes)</h1>
  <p>El viejo molino harinero de la Compañía Andes, de John Daniel Evans, que le dio nombre a Trevelin («pueblo del molino»). Cerró en 1953 y desde 1971 es el Museo Regional, a pasos de la plaza Coronel Fontana.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el molino o el dragón. Las plantas de los edificios y su cantidad de pisos, la calle y la escultura vienen de OpenStreetMap; las ventanas, la cornisa y la franja con el nombre, de fotos. Los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
