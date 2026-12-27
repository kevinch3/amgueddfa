/**
 * Museo Regional · Molino Andes, Trevelin: the old flour mill that gave the town its name.
 * Local frame: x = East, z = South, the origin at the museum (OpenStreetMap node 11593674656). Every
 * building is its OpenStreetMap outline. No cemetery.
 *
 * Proportion check. No open photo of the building was found (the Commons picture «El Molino de Trevelin
 * Chubut» shows the Nant Fach mill), so the look was read from street-level pictures that are not open and
 * are not reproduced. Yardstick: the west front, 22.5 m long in OpenStreetMap, and the porch door (about
 * 2.1 m). Coarse, ±1 m on heights:
 *
 *   main block    four rows of windows, five to a row on the west front · about 11.5 m to the corbelled
 *                 cornice (2.8 m a storey: the earlier drawing used 3.3 m a storey and reached 13.8 m, with
 *                 six windows to a row) · a painted cream band with the firm's name under the top row
 *   south wing    two storeys, about 5.2 m to the eave, under a red iron roof that rises to the east
 *   also          a timber porch at the north end of the west front · dark window frames · a pale plinth
 *   north end     the new part: a glass body the full height of the mill, a narrow white tower beside it with
 *                 a glazed strip, and a low glazed front. OpenStreetMap does not outline it: placed by eye
 *                 against the mill's north wall, a little lower than the cornice
 *
 * Not measured: the other three sides (drawn with the same rows), the roofs' pitch, the sheds behind. The
 * lawn, the benches and the trees are illustrative. The dragon is a stand-in on its mapped point.
 */
import * as THREE from 'three';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { piezas, Taller } from '../piezas';
import { desdeArriba, sur } from '../geo';
import terreno from '../terrenos/museo-molino-andes.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: EN): [number, number] => [e, -n];
const PISO = 2.8;

export default function construir(c: Contexto): Sitio {
  const { V, world, softLine, inkLine, wallMat, baseMat, outlined, polyline, senda, rotulo, mallas, objeto, FUENTES } = c;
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
  const P = piezas(c), ladrillo = P.lam(0xd9a892), crema = P.lam(0xf1ead8), rojo = P.lam(0xd58f84), marco = P.lam(0x8c7b6e);
  /** A mill window: dark frame, six panes, a pale sill. Faces +z, sill at y = 0. */
  const ventana = P.una('molino-ventana', (t: Taller) => {
    t.solido(new THREE.BoxGeometry(1.0, 1.45, 0.06).translate(0, 0.725, 0.03), marco, inkLine);
    t.solido(new THREE.PlaneGeometry(0.84, 1.29).translate(0, 0.725, 0.065), P.M.vidrio);
    t.solido(new THREE.BoxGeometry(1.2, 0.08, 0.16).translate(0, -0.04, 0.08), crema, inkLine);
    t.trazo([V(0, 0.08, 0.07), V(0, 1.37, 0.07)], softLine);
    for (const y of [0.51, 0.94]) t.trazo([V(-0.42, y, 0.07), V(0.42, y, 0.07)], softLine);
  });
  // `n` windows to a row along one wall edge (a → b, in E/N, walking the outline clockwise on the map), `pisos` rows
  const ventanas = (g: THREE.Object3D, linea: THREE.LineBasicMaterial, a: EN, b: EN, pisos: number, n: number, desde = 0) => {
    const [ax, az] = L(a), [bx, bz] = L(b), len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len, uz = (bz - az) / len, nx = uz, nz = -ux; // the outward normal for edges taken clockwise on the map
    for (let p = desde; p < pisos; p++) for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      P.poner(g, ventana, ax + (bx - ax) * t + nx * 0.02, p * PISO + 0.95, az + (bz - az) * t + nz * 0.02, Math.atan2(nx, nz), 1, linea);
    }
  };

  /* ---------- the mill: a four-storey brick block, a two-storey wing, single-storey sheds ---------- */
  const molino = new THREE.Group(), linea = c.linea();
  world.add(molino);
  const MAIN: EN[] = [[1.3, 5.1], [2.2, -0.6], [6.0, -22.8], [21.6, -20.2], [16.9, 7.7]]; // OSM way 1247075390, 4 storeys
  const HM = 4 * PISO + 0.3;
  extruir(MAIN, HM, molino, linea, ladrillo);
  extruir(MAIN, 0.7, molino, linea, crema).scale.set(1.004, 1, 1.004); // the pale plinth
  const ALA: EN[] = [[6.0, -22.8], [1.8, -23.5], [3.9, -35.8], [10.1, -34.8], [15.6, -33.9], [23.7, -32.5], [21.6, -20.2]];
  extruir(ALA, 2 * PISO - 0.4, molino, linea, ladrillo); // the south wing, 2 storeys
  extruir(ALA, 1.9, molino, linea, crema).scale.set(1.003, 1, 1.003); // rendered below
  { // its red iron roof, rising to the east
    const alto = (e: number) => 2 * PISO - 0.4 + 0.1 + ((e - 1.8) / (23.7 - 1.8)) * 2.2, pts = ALA.map(L), tri = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []), v: number[] = [];
    for (const f of tri) for (const k of f) v.push(pts[k][0], alto(ALA[k][0]), pts[k][1]);
    ALA.forEach((a, k) => { const b = ALA[(k + 1) % ALA.length], [ax, az] = L(a), [bx, bz] = L(b), y0 = 2 * PISO - 0.4; v.push(ax, y0, az, bx, y0, bz, bx, alto(b[0]), bz, ax, y0, az, bx, alto(b[0]), bz, ax, alto(a[0]), az); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    molino.add(outlined(g, new THREE.MeshLambertMaterial({ color: 0xd58f84, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), linea, 20));
  }
  extruir([[10.1, -34.8], [10.6, -37.7], [6.5, -38.4], [8.2, -48.5], [20.9, -46.4], [19.1, -35.8], [16.0, -36.3], [15.6, -33.9]], PISO + 0.6, molino, linea, crema); // 1 storey
  extruir([[1.3, 5.1], [-5.6, 3.9], [-4.7, -1.8], [2.2, -0.6]], PISO + 0.6, molino, linea, crema); // 1 storey: the low front
  { const [ax, az] = L([-5.6, 3.9]), [bx, bz] = L([-4.7, -1.8]); const v = outlined(new THREE.BoxGeometry(0.08, 2.1, Math.hypot(bx - ax, bz - az) * 0.86), new THREE.MeshLambertMaterial({ color: 0xbfd3dc }), linea); v.position.set((ax + bx) / 2 - 0.05, 1.45, (az + bz) / 2); v.rotation.y = Math.atan2(bx - ax, bz - az); molino.add(v); } // its glazed street side
  { // the corbelled brick cornice and the low roof behind it
    const sh = new THREE.Shape(MAIN.map(L).map(([x, z]) => new THREE.Vector2(x, -z))), [cx, cz] = L([11.6, -6.2]);
    for (const [k, y, d] of [[1.012, HM - 0.75, 0.2], [1.025, HM - 0.5, 0.5]] as const) {
      const cornisa = outlined(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(k, 1, k), ladrillo, linea);
      cornisa.position.set(cx * (1 - k), y, cz * (1 - k)); molino.add(cornisa);
    }
    const techo = outlined(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(0.94, 1, 0.94), P.lam(P.PAL.chapa), linea);
    techo.position.set(cx * 0.06, HM, cz * 0.06); molino.add(techo);
  }
  ventanas(molino, linea, [6.0, -22.8], [2.2, -0.6], 4, 5); // west front, over the lawn: five to a row
  ventanas(molino, linea, [16.9, 7.7], [21.6, -20.2], 4, 6); // east side
  ventanas(molino, linea, [21.6, -20.2], [6.0, -22.8], 4, 3, 2); // south end, above the wing
  ventanas(molino, linea, [1.3, 5.1], [16.9, 7.7], 4, 3, 1); // north end, above the entrance block
  ventanas(molino, linea, [1.8, -23.5], [6.0, -22.8], 1, 1); ventanas(molino, linea, [3.9, -35.8], [1.8, -23.5], 2, 3); // the wing's street side
  { // the painted band with the firm's name, under the top row on the west front
    const [ax, az] = L([6.0, -22.8]), [bx, bz] = L([2.2, -0.6]), len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(-(bz - az), bx - ax);
    const f = outlined(new THREE.BoxGeometry(len * 0.86, 0.75, 0.08), crema, linea);
    f.position.set((ax + bx) / 2 - 0.06, 3 * PISO + 0.3, (az + bz) / 2); f.rotation.y = ang; molino.add(f);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 40;
    const g = cv.getContext('2d')!; g.fillStyle = '#f1ead8'; g.fillRect(0, 0, 1024, 40); g.fillStyle = '#8f8a7d'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M O L I N O   A N D E S   Y   C I A', 512, 21);
    const ux = (bx - ax) / len, uz = (bz - az) / len, letras = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.84, 0.66), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
    letras.position.set((ax + bx) / 2 + uz * 0.11, 3 * PISO + 0.3, (az + bz) / 2 - ux * 0.11); letras.rotation.y = Math.atan2(uz, -ux); molino.add(letras);
  }
  { // the new part at the north end: a glass body, a white tower, a low glazed front (placed by eye)
    const vidrio = new THREE.MeshLambertMaterial({ color: 0xbfd3dc, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), blanco = P.M.blanco, HV = HM - 0.9;
    const [ax, az] = L([1.3, 5.1]), [bx, bz] = L([16.9, 7.7]), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, nx = uz, nz = -ux; // along the mill's north wall, and out from it
    const cuerpo = (desde: number, hasta: number, fondo: number, alto: number, mat: THREE.Material) => {
      const o = outlined(new THREE.BoxGeometry(hasta - desde, alto, fondo).translate((desde + hasta) / 2, alto / 2, -fondo / 2), mat, linea);
      o.position.set(ax, 0, az); o.rotation.y = Math.atan2(-uz, ux); molino.add(o); return o;
    };
    cuerpo(0.2, 5.4, 3.2, HV, vidrio); // the glass body against the brick
    cuerpo(0.2, 4.6, 4.6, HV + 0.4, blanco).position.set(ax + nx * 3.2, 0, az + nz * 3.2); // the white tower beyond it
    // the curtain wall's bars on the glass body's street side, and the tower's glazed strip
    const cara = (d: number, y: number) => V(ax + ux * 0.2 + nx * d - ux * 0.02, y, az + uz * 0.2 + nz * d - uz * 0.02);
    for (let y = 1.4; y < HV; y += 1.4) molino.add(polyline([cara(0, y), cara(3.2, y)], softLine));
    for (const d of [1.07, 2.13]) molino.add(polyline([cara(d, 0), cara(d, HV)], softLine));
    const franja = outlined(new THREE.BoxGeometry(0.06, HV - 2.2, 0.9), vidrio, linea); franja.position.copy(cara(5.5, (HV - 2.2) / 2 + 2.2)); franja.rotation.y = Math.atan2(-uz, ux); molino.add(franja);
    for (let y = 3.2; y < HV; y += 1.2) molino.add(polyline([cara(5.05, y).add(V(-ux * 0.05, 0, -uz * 0.05)), cara(5.95, y).add(V(-ux * 0.05, 0, -uz * 0.05))], softLine));
  }
  { // the timber porch at the north end of the west front
    const porche = new THREE.Group(); porche.position.set(0.6, 0, 2.6); molino.add(porche);
    P.techo(porche, linea, { x0: -1.6, x1: 1.6, ancho: 3.4, alero: 2.5, cumbrera: 3.4, vuelo: 0.25, tipo: 'teja' });
    for (const z of [-1.5, 1.5]) porche.add(outlined(new THREE.BoxGeometry(0.16, 2.5, 0.16).translate(-1.5, 1.25, z), P.M.madera, linea));
    P.poner(molino, P.puerta({ w: 1.5, h: 2.2, arco: 'recto' }), 2.6, 0.05, 2.6, -Math.PI / 2, 1, linea);
  }

  /* ---------- the red dragon on its pedestal (OSM artwork «Dragón Rojo»), simplified ---------- */
  const dragon = new THREE.Group(), lineaD = c.linea();
  world.add(dragon);
  {
    const [x, z] = L([-3.7, -12.6]), rojo = new THREE.MeshLambertMaterial({ color: 0x9a6a55 }); // rusted iron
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
  { // the lawn before the west front, two benches, trees: illustrative
    const sh = new THREE.Shape(([[1.0, -1.5], [-13.5, -1.5], [-13.5, -27], [4.6, -24]] as EN[]).map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xdfe6cf })); m.position.y = 0.02; world.add(m);
    for (const [e, n] of [[-1.5, -7], [-1.2, -17]] as EN[]) { const [x, z] = L([e, n]); P.poner(world, P.banco(), x, 0, z, -Math.PI / 2); }
    for (const [k, [e, n, h]] of ([[-11, -30, 7], [-12, 6, 6], [30, -5, 8], [32, -30, 7]] as [number, number, number][]).entries()) { const [x, z] = L([e, n]); P.poner(world, P.copa(k), x, 0, z, k, h / 6); }
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'molino', tipo: 'edificio', nombre: 'Molino Andes', linea, hits: mallas(molino), vuelo: { target: V(5, 7, 10), pos: V(-38, 14, 22) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Molino Andes</h1>
  <dl class="datos"><dt>Molino</dt><dd>de la Compañía Andes, de John Daniel Evans</dd><dt>Cerró</dt><dd>1953</dd><dt>Museo desde</dt><dd>1971</dd>
  <dt>Pisos</dt><dd>4 en el cuerpo principal (OpenStreetMap), de ladrillo a la vista, con cornisa y una franja pintada con el nombre de la firma</dd>
  <dt>Cuerpo nuevo</dt><dd>en el extremo norte, un cuerpo de vidrio de toda la altura y una torre blanca, junto al ladrillo del molino</dd></dl>
  <h2>Historia</h2>
  <p>John Daniel Evans inauguró el molino harinero de la Compañía Andes para moler el trigo de las buenas cosechas del valle 16 de Octubre. Fue el más grande e importante de la zona y le dio nombre al pueblo: Trevelin, en galés «pueblo del molino». La Wikipedia en español lo fecha en 1918; la inglesa fecha en 1891 el primer molino de Evans, «Los Andes».</p>
  <p>Tras la muerte de Evans, en 1943, la molienda decayó hasta que el molino cerró en 1953. El edificio fue refaccionado y en 1971 se inauguró allí el Museo Regional, que cuenta la historia del pueblo, ligada a la inmigración galesa y al trigo, con recursos multimedia e interactivos.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'dragon', tipo: 'monumento', nombre: 'Dragón Rojo', linea: lineaD, hits: mallas(dragon), vuelo: { target: V(-3.7, 3, 12.6), pos: V(-14, 5, 18) },
    ficha: () => `<div class="kicker">Escultura</div><h1>Dragón Rojo</h1>
  <p>OpenStreetMap registra frente al molino una escultura, «Dragón Rojo». El dragón rojo es el emblema de la ${A('https://es.wikipedia.org/wiki/Bandera_de_Gales', 'bandera de Gales')}.</p>
  ${FUENTE}`,
  });

  return {
    ambiente: { zona: 'cordillera' },
    toca: 'Tocá el molino o el dragón.',
    vistas: {
      frente: { target: V(6, 7, 9), pos: V(-42, 12, 24) },
      planta: desdeArriba([0, 0], 190, sur()),
    },
    relieve: { datos: terreno, eje: 0, lado: 1000 },
    intro: { target: V(5, 6, 5), pos: V(-55, 40, 70) },
    limites: { x: [-120, 100], z: [-90, 130] }, distancia: [6, 300], enfoque: { d: 30, h: 16 },
    inicio: () => `<div class="kicker">Lugar · Trevelin, Chubut</div><h1>Museo Regional (Molino Andes)</h1>
  <p>El viejo molino harinero de la Compañía Andes, de John Daniel Evans, que le dio nombre a Trevelin («pueblo del molino»). Cerró en 1953 y desde 1971 es el Museo Regional, a pasos de la plaza Coronel Fontana.</p>
  ${FUENTE}`,
  };
}
