/**
 * Capilla Carmel, Dolavon: a former warehouse of the Bryn Gwyn flour mill, bought in 1925, on the bank of
 * the town's irrigation canal.
 * Local frame: x = along the canal (28.3° from East), z = 90° to its right; the origin at the approximate
 * position in our data (Mapa Interactivo Cultural, checked on aerial imagery). The building is the
 * article's 10 × 12 m, 6 m high, gable-roofed volume, its back to the canal and its front to the north-west.
 * Brickwork, pilasters, the gable panel, openings, the small annex, signs, pavements, railings and willows
 * are drawn from photos: approximate. Canal, streets, the street bridge and old railway from OpenStreetMap.
 */
import * as THREE from 'three';
import { marco, type Punto, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import { detalles } from '../detalle';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/capilla-carmel.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, outlined, polyline, ext, house, chevron, senda, rotulo, mallas, objeto, FUENTES } = c;
  const L = marco(28.3);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}», apartados de capillas y de norias (CC BY-SA 4.0), resumido`,
    `ubicación aproximada: Mapa Interactivo Cultural, cotejado con imagen aérea`,
    `canal, calles, puente y vía: ${A('https://www.openstreetmap.org/way/836260825', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the chapel: 10 m wide, 12 m deep, 6 m high (the article); brick, with its front to −z ---------- */
  const CX = 17, CZ = -11, W = 10, D = 12, AL = 4.2, CU = 6, P = 0.45, ZF = -D / 2, ZB = D / 2;
  const capilla = new THREE.Group(), linea = c.linea();
  capilla.position.set(CX, 0, CZ); world.add(capilla);
  const ladrillo = new THREE.MeshLambertMaterial({ color: 0xedcdb8 }), ladrilloB = new THREE.MeshLambertMaterial({ color: 0xe6c2ab }), crema = new THREE.MeshLambertMaterial({ color: 0xf2deae });
  const chapa = new THREE.MeshLambertMaterial({ color: 0xb3c0c3 }), puertaM = new THREE.MeshLambertMaterial({ color: 0xb5613a }), vidrio = new THREE.MeshLambertMaterial({ color: 0x77736d }), piedra = new THREE.MeshLambertMaterial({ color: 0xcdc6b8 });
  const marcoL = new THREE.LineBasicMaterial({ color: 0x5b3524 }), junta = new THREE.LineBasicMaterial({ color: 0xb98d76 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = ladrillo, g: THREE.Group = capilla, ln: THREE.LineBasicMaterial = linea) => { const o = outlined(geo, mat, ln); g.add(o); return o; };
  add(ext(house(W, AL, CU), D - 2 * P).translate(0, 0, ZF + P)); // the walls
  for (const z of [ZF, ZB - P]) add(ext(house(W + 0.1, AL + 0.15, CU + 0.3), P).translate(0, 0, z)); // the gable walls, rising above the roof
  add(ext(chevron(W, AL, CU, 0.2), D - 2 * P).translate(0, 0.03, ZF + P), chapa); // corrugated iron
  for (let z = ZF + P + 0.4; z < ZB - P; z += 0.4) for (const sx of [-1, 1]) capilla.add(polyline([V(sx * (W / 2 + 0.15), AL + 0.22, z), V(0, CU + 0.28, z)], softLine));
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.16, D - 2 * P).translate(sx * (W / 2 + 0.2), AL + 0.02, 0), puertaM); // the red fascia under the eaves
  add(new THREE.BoxGeometry(W + 0.5, 0.5, D + 0.5).translate(0, -0.05, 0), piedra); // the stone footing
  add(new THREE.BoxGeometry(W + 0.14, 1.0, D + 0.14).translate(0, 0.7, 0), ladrilloB); // the plinth band
  for (const z of [ZF - 0.06, ZB + 0.06]) add(new THREE.BoxGeometry(W + 0.2, 0.16, 0.12).translate(0, AL + 0.1, z), ladrilloB); // the cornice across each gable wall
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // corner pilasters with a stepped cap, above the eaves
    const x = sx * (W / 2 - 0.2), z = sz * (D / 2 - 0.2);
    add(new THREE.BoxGeometry(0.75, AL + 0.55, 0.75).translate(x, (AL + 0.55) / 2, z), ladrilloB);
    add(new THREE.BoxGeometry(0.92, 0.14, 0.92).translate(x, AL + 0.62, z), ladrilloB); add(new THREE.BoxGeometry(0.6, 0.22, 0.6).translate(x, AL + 0.8, z), ladrilloB);
  }
  for (const sx of [-1, 1]) for (const z of [2.0, -1.9, -4.1]) add(new THREE.BoxGeometry(0.14, AL - 1.2, 0.5).translate(sx * (W / 2 + 0.05), 1.2 + (AL - 1.2) / 2, z), ladrilloB); // pilasters along the sides
  for (const sx of [-1, 1]) capilla.add(polyline([V(sx * (W / 2 + 0.05), AL + 0.3, ZF - 0.02), V(0, CU + 0.45, ZF - 0.02)], linea)); // the moulded edge of the front gable
  // the cream panel in the front gable: a wide band with a narrower one over it
  add(new THREE.BoxGeometry(7.0, 0.5, 0.06).translate(0, AL + 0.43, ZF - 0.02), crema); add(new THREE.BoxGeometry(3.8, 0.55, 0.06).translate(0, AL + 0.95, ZF - 0.02), crema);
  // openings. `cara`: N = the front, E and O = the long sides; u runs along x on the front, along z on the sides
  type Cara = 'N' | 'E' | 'O';
  const pt = (k: Cara, u: number, y: number, o = 0.13) => (k === 'N' ? V(u, y, ZF - o) : V((k === 'E' ? 1 : -1) * (W / 2 + o), y, u));
  const tabla = (k: Cara, u: number, w: number, y0: number, h: number, mat: THREE.Material) => add(k === 'N' ? new THREE.BoxGeometry(w, h, 0.08).translate(u, y0 + h / 2, ZF - 0.07) : new THREE.BoxGeometry(0.08, h, w).translate((k === 'E' ? 1 : -1) * (W / 2 + 0.07), y0 + h / 2, u), mat, capilla, marcoL);
  const ventana = (k: Cara, u: number, w: number, y0: number, h: number, arco: boolean) => {
    tabla(k, u, w, y0, h, vidrio);
    if (arco) capilla.add(polyline(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return pt(k, u - w / 2 - 0.1 + (w + 0.2) * t, y0 + h + 0.08 + 0.22 * (1 - (2 * t - 1) ** 2)); }), marcoL)); // the low brick arch over it
    for (let i = 1; i < 4; i++) capilla.add(polyline([pt(k, u - w / 2 + (w * i) / 4, y0), pt(k, u - w / 2 + (w * i) / 4, y0 + h)], softLine)); // its iron grille
    for (let i = 1; i < 5; i++) capilla.add(polyline([pt(k, u - w / 2, y0 + (h * i) / 5), pt(k, u + w / 2, y0 + (h * i) / 5)], softLine));
  };
  const puerta = (k: Cara, u: number, w: number, h: number) => {
    tabla(k, u, w, 0.25, h, puertaM);
    for (let i = 1; i < 5; i++) capilla.add(polyline([pt(k, u - w / 2 + (w * i) / 5, 0.25), pt(k, u - w / 2 + (w * i) / 5, 0.25 + h)], marcoL)); // planks
    capilla.add(polyline([pt(k, u - w / 2 - 0.15, 0.25 + h + 0.1), pt(k, u + w / 2 + 0.15, 0.25 + h + 0.1)], marcoL)); // the lintel
    capilla.add(polyline([pt(k, u - w / 2 + 0.08, 1.25), pt(k, u - w / 2 + 0.2, 1.25)], inkLine)); // the latch
  };
  ventana('N', -2.9, 1.1, 1.35, 1.75, true); ventana('N', 2.9, 1.1, 1.35, 1.75, true); puerta('N', 0.3, 0.95, 2.1);
  add(new THREE.BoxGeometry(0.22, 0.14, 0.12).translate(0.3, 3.2, ZF - 0.08), wallMat); // the lamp over the door
  ventana('E', 4.0, 0.95, 1.5, 1.45, false); puerta('E', -3.0, 0.9, 2.0); ventana('O', 0.1, 0.95, 1.5, 1.45, false);
  { // the brick courses, hinted
    let q = 11; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const libreN = (u: number, y: number) => !([[-2.9, 1.1, 1.2, 3.5], [2.9, 1.1, 1.2, 3.5], [0.3, 0.95, 0, 2.6]] as number[][]).some(([cx, w, ya, yb]) => Math.abs(u - cx) < w / 2 + 0.3 && y > ya && y < yb);
    for (let k = 0; k < 150; k++) { const u = -W / 2 + 0.6 + al() * (W - 1.8), y = 0.3 + al() * (AL - 0.5), w = 0.3 + al() * 0.5; if (libreN(u, y) && libreN(u + w, y)) capilla.add(polyline([V(u, y, ZF - 0.09), V(u + w, y, ZF - 0.09)], junta)); }
    for (let k = 0; k < 130; k++) { const u = -W / 2 + 0.6 + al() * (W - 1.8), y = 0.3 + al() * (AL + 1.2), w = 0.3 + al() * 0.5; if (y < AL + (CU - AL) * (1 - Math.max(Math.abs(u), Math.abs(u + w)) / (W / 2)) - 0.1) capilla.add(polyline([V(u, y, ZB + 0.085), V(u + w, y, ZB + 0.085)], junta)); }
  }
  add(new THREE.BoxGeometry(3, 2.9, 3).translate(-8.2, 1.45, ZF + 2.4), ladrillo); // the small brick annex beside the front
  tabla('N', -8.2, 0.75, 0.1, 1.9, wallMat).position.z = 0.9 + 0.02; // its door (the annex front is 0.9 m behind the chapel's)

  /* ---------- the plot: pavements, lawn, signs and trees (photos; approximate) ---------- */
  const predio = new THREE.Group(), lineaP = c.linea(); predio.position.set(CX, 0, CZ); world.add(predio);
  const cespedM = new THREE.MeshBasicMaterial({ color: 0xdde6d0 }), hormigon = new THREE.MeshBasicMaterial({ color: 0xe9e5dc }), negro = new THREE.MeshLambertMaterial({ color: 0x3a3f42 });
  const paño = (xa: number, xb: number, za: number, zb: number, mat: THREE.Material, y: number) => predio.add(new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, zb - za, Math.ceil((xb - xa) / 2), Math.ceil((zb - za) / 2)).rotateX(-Math.PI / 2).translate((xa + xb) / 2, y, (za + zb) / 2), mat));
  paño(-12, 8.5, -11, 8.6, cespedM, 0.05);
  paño(-6, 6.6, -7.3, ZF, hormigon, 0.11); paño(-0.5, 1.1, -11, -7.3, hormigon, 0.11); paño(-12, 10.2, -13, -11, hormigon, 0.11); // along the front, the path to the door, the pavement
  paño(W / 2, 6.6, ZF, ZB, hormigon, 0.11); paño(8.5, 10.2, -11, 8.6, hormigon, 0.11); // along the east side, and the pavement of the street to the bridge
  for (const [xa, za, xb, zb] of [[-12, -11, 8.5, -11], [-12, -13, 10.2, -13], [8.5, -11, 8.5, 8.6], [10.2, -13, 10.2, 8.6], [-0.5, -11, -0.5, -7.3], [1.1, -11, 1.1, -7.3]]) predio.add(polyline([V(xa, 0.13, za), V(xb, 0.13, zb)], softLine));
  { // the blue name sign on two posts, and the meter pillar
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 176; const k = cv.getContext('2d')!;
    k.fillStyle = '#2f4d9f'; k.fillRect(0, 0, 512, 176); k.strokeStyle = '#fff'; k.lineWidth = 6; k.strokeRect(8, 8, 496, 160);
    k.fillStyle = '#fff'; k.textAlign = 'center'; k.font = '700 58px system-ui,sans-serif'; k.fillText('CAPILLA CARMEL', 256, 78); k.fillText('de DOLAVON', 256, 142);
    const cartel = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.58), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide }));
    cartel.position.set(-6.6, 2.1, -11.6); cartel.rotation.y = Math.PI; predio.add(cartel);
    for (const s of [-0.6, 0.6]) add(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 5).translate(-6.6 + s, 1.2, -11.56), wallMat, predio, lineaP);
    add(new THREE.BoxGeometry(0.55, 0.9, 0.4).translate(-4.4, 0.45, -11.5), ladrillo, predio, lineaP);
  }

  /* ---------- the canal by the chapel: concrete edges, green railings, the street bridge, willows (photos; approximate) ---------- */
  const orilla = new THREE.Group(); world.add(orilla);
  const fluye = detalles(c).corriente(orilla, [[-30, 1.3], [60, 1.3]], 2.2, { y: 0.11 }); // the canal runs east
  {
    const verde = new THREE.LineBasicMaterial({ color: 0x3f6b4f }), verdeM = new THREE.MeshLambertMaterial({ color: 0x3f6b4f }), ZC = 1.3, PX = 32.5; // the canal's line here, and where the street crosses it (OSM)
    const agua = new THREE.Mesh(new THREE.PlaneGeometry(90, 2.6, 45, 1).rotateX(-Math.PI / 2).translate(15, 0.06, ZC), new THREE.MeshBasicMaterial({ color: 0xc3d3d6 })); orilla.add(agua);
    for (const s of [-1, 1]) for (const [xa, xb] of [[-30, PX - 5], [PX + 5, 60]]) {
      add(new THREE.BoxGeometry(xb - xa, 0.3, 0.25).translate((xa + xb) / 2, 0.15, ZC + s * 1.45), piedra, orilla, softLine);
      const z = ZC + s * 2.7;
      for (let x = xa; x <= xb + 0.01; x += 2.5) add(new THREE.BoxGeometry(0.07, 1.0, 0.07).translate(x, 0.5, z), verdeM, orilla, verde);
      for (const h of [0.55, 1.0]) orilla.add(polyline([V(xa, h, z), V(xb, h, z)], verde));
    }
    add(new THREE.BoxGeometry(9, 0.3, 7).translate(PX, 0.18, ZC), piedra, orilla, softLine); // the bridge of calle Soberanía Argentina
    for (const s of [-1, 1]) { for (const h of [0.75, 1.2]) orilla.add(polyline([V(PX + s * 4.4, h, ZC - 3.4), V(PX + s * 4.4, h, ZC + 3.4)], verde)); for (const dz of [-3.4, 0, 3.4]) add(new THREE.BoxGeometry(0.07, 0.95, 0.07).translate(PX + s * 4.4, 0.75, ZC + dz), verdeM, orilla, verde); }
    const sauce = [new THREE.MeshLambertMaterial({ color: 0xcddba9 }), new THREE.MeshLambertMaterial({ color: 0xc1d29b })];
    ([[2, 6.8, 1], [12, 7, 1.1], [23, 6.6, 0.95], [-8, 6.9, 1], [3, -4.2, 0.9], [-7, -4.6, 1.05], [26.2, -5, 1.15], [44, -4.5, 1], [45, 6.8, 1]] as number[][]).forEach(([x, z, k], i) => { // willows, their trunks limewashed
      add(new THREE.CylinderGeometry(0.28 * k, 0.4 * k, 2.6 * k, 7).translate(x, 1.3 * k, z), wallMat, orilla, softLine);
      add(new THREE.SphereGeometry(2.8 * k, 9, 6).scale(1, 0.8, 1).translate(x, 5.0 * k, z), sauce[i % 2], orilla, softLine);
    });
  }

  /* ---------- around: the canal, streets and the old railway (OpenStreetMap) ---------- */
  { // the canal, 3 m wide (OpenStreetMap)
    const pts = ([[-43.2, -27.1], [-33.6, -19.3], [139.7, 73.5], [175, 92]] as Punto[]).map(L);
    senda(pts, 3, softLine);
    for (const s of [-1.5, 1.5]) world.add(polyline(pts.map(([x, z]) => V(x, 0.03, z + s)), linea));
  }
  { const [x, z] = L([60, 30]); const r = rotulo('canal de riego', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.75; }
  const calles: [string, Punto[], Punto | null][] = [
    ['Crucero General Belgrano', [[117.9, 95.0], [37.5, 61.8], [8.0, 41.1], [-84.2, -29.8]], [-30, 18]],
    ['Soberanía Argentina', [[-70.5, 119.8], [-6.1, 55.9], [19.6, 28.9], [35.8, 13.2], [43.3, 9.8]], null],
    ['Velero Mimosa', [[-59.1, -56.1], [-32.4, -30.1], [43.3, 9.8], [153.1, 59.6]], [90, 35]],
    ['Avenida San Martín', [[-151.1, 43.8], [-84.2, -29.8], [-59.1, -56.1]], [-120, 10]],
  ];
  for (const [nombre, en, et] of calles) {
    senda(en.map(L), 8, inkLine);
    if (et) { const [x, z] = L(et); const r = rotulo(nombre, x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  }
  world.add(polyline(([[22.2, 47.4], [121.0, 90.8]] as Punto[]).map(L).map(([x, z]) => V(x, 0.03, z)), softLine));
  { const [x, z] = L([80, 75]); const r = rotulo('antigua vía del Ferrocarril Central del Chubut', x, z, 2, true); r.position.y = 0.4; r.material.opacity = 0.6; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Carmel', linea, hits: mallas(capilla), vuelo: { target: V(CX, 2.6, CZ), pos: V(CX + 13, 5.5, CZ - 26) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Carmel</h1>
  <dl class="datos"><dt>Nombre</dt><dd>el monte Carmelo, en Israel; lo propuso Iorwerth Williams</dd><dt>Congregación</dt><dd>Unión de Iglesias Libres</dd>
  <dt>Edificio</dt><dd>comprado en septiembre de 1925 por 4.000 pesos; había sido depósito del molino harinero de Bryn Gwyn</dd>
  <dt>Medidas</dt><dd>10 m de ancho, 12 de fondo y 6 de alto, techo a dos aguas</dd></dl>
  <h2>El edificio</h2>
  <p>De ladrillo a la vista sobre un cimiento de piedra, con pilastras en las esquinas y a lo largo de los costados, y techo de chapa entre dos hastiales que asoman sobre él. El frente, de espaldas al canal, tiene una puerta de madera entre dos ventanas de arco rebajado con reja, y en el hastial un paño revocado en color crema. Al costado del este hay otra puerta y una ventana; el fondo, sobre el canal, es ciego. Junto al frente hay un pequeño anexo de ladrillo.</p>
  <h2>Historia</h2>
  <p>El artículo fecha la capilla el 14 de noviembre de 1920. Como no tenían local propio, alquilaron una casa en el pueblo hasta que, en septiembre de 1925, compraron el edificio actual, a orillas del canal de riego de Dolavon. El anexo de capillas la registra en 1925.</p>
  <p>Una noria instalada a lo ancho del canal por John J. Williams, con el consejo del ingeniero Edward Owen, daba luz eléctrica a algunas casas y a la capilla Carmel.</p>
  <p class="ph">Volumen con las medidas del artículo; fachadas, aberturas, anexo, carteles, veredas, barandas y sauces dibujados a partir de fotos. Todo es aproximado, también la ubicación.</p>
  ${FUENTE}`,
  });

  return {
    animar: fluye,
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(CX, 2.6, CZ - 3), pos: V(CX + 10, 4.5, CZ - 29) },
      costado: { nombre: 'Costado', target: V(CX, 2.4, CZ), pos: V(CX + 27, 5, CZ - 9) },
      canal: { nombre: 'Desde el canal', target: V(CX, 2.5, CZ), pos: V(CX + 1.5, 2.4, 15) },
      pueblo: { nombre: 'En el pueblo', target: V(CX, 0, 0), pos: V(-60, 60, 90) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 200, sur(28.3)) },
    },
    relieve: { datos: terreno, eje: 28.3, lado: 900 },
    vistaInicial: 'frente',
    intro: { target: V(CX, 3, CZ), pos: V(CX + 30, 22, CZ - 45) },
    limites: { x: [-150, 150], z: [-150, 150] }, distancia: [5, 320], enfoque: { d: 22, h: 7 },
    inicio: () => `<div class="kicker">Lugar · Dolavon, Chubut</div><h1>Capilla Carmel</h1>
  <p>La capilla de Dolavon a orillas del canal de riego: un antiguo depósito del molino de Bryn Gwyn, comprado por la congregación en 1925.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El volumen sigue las medidas de Wikipedia (10 × 12 m, 6 m de alto); las fachadas, las veredas, los carteles, las barandas del canal y los sauces se dibujaron a partir de fotos (aproximados). Ubicación aproximada; el canal, las calles, el puente y la antigua vía vienen de OpenStreetMap.</p>
  ${FUENTE}`,
  };
}
