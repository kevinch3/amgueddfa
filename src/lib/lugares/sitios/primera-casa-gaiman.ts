/**
 * Primera Casa · Gaiman: the stone house of 1874, at the foot of the hill.
 * Local frame: x = the house's long axis (ENE, 17° from East), z = towards SSE (its front), the origin at
 * its centre, y = 0 at its floor. Footprint from OpenStreetMap (way 1080827243, about 12.6 × 6.9 m);
 * neighbours, streets and the steps up the hill from OSM. Walls, roof, chimneys and openings from photos.
 * The house stands below today's ground: a sunk cobbled walk runs along its front, a ramp comes down to it
 * from the east, and the lawn is held back by a low wall (photos; approximate).
 * Ground: the scene makes its own finer grid from the 15 m heights (`nivel`): the house and its walk at 0,
 * the lawn round them a little higher and rising to the west, the real slope of the hill beyond. The house
 * and the park are built at their own heights and handed to the ground as fixed. Neighbouring buildings
 * are footprints on the ground only, so that the house keeps the eye.
 */
import * as THREE from 'three';
import { marco, aEN, desdeArriba, sur, alturaEn } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/primera-casa-gaiman.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const suaviza = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, outlined, polyline, ext, house, chevron, opening, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(17, [-1.88, 3.77]), aGrilla = aEN(17, [-1.88, 3.77]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Gaiman', 'Gaiman')}» (CC BY-SA 4.0), resumido`,
    `planta, calles, escalera de la loma y uso como museo: ${A('https://www.openstreetmap.org/way/1080827243', 'OpenStreetMap')} (ODbL)`,
  ]);
  const C = { L: 12.6, W: 6.9, eave: 2.2, ridge: 3.45 };
  const x0 = -C.L / 2, x1 = C.L / 2, P = 0.5, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);

  /* ---------- the ground ---------- */
  const LW = (x: number) => 0.35 + 0.6 * suaviza((8 - x) / 16); // the lawn: a step above the floor at the east end, almost a metre at the west
  const PX0 = -6.9, PX1 = 7.6, PZ0 = C.W / 2, PZ1 = 7.3; // the sunk walk in front
  const ZONA = { x0: -27, x1: 30, z0: -13, z1: 16.5 }, SUBE = 2.5; // the plot, and what the coarse heights are lifted by so that the street meets it
  const [e0, n0] = aGrilla([0, 0]), real0 = alturaEn(terreno, e0, n0);
  const nivel = (x: number, z: number, e: number, n: number) => {
    if (x > PX0 - 3.2 && x < PX1 + 3.2 && z > -C.W / 2 - 3.2 && z < PZ1 + 3.2) return 0; // the house and its walk, a little wider: the slope up to the lawn falls under the lawn drawn here
    const d = Math.hypot(Math.max(ZONA.x0 - x, 0, x - ZONA.x1), Math.max(ZONA.z0 - z, 0, z - ZONA.z1)), base = LW(x);
    return base + (alturaEn(terreno, e, n) - real0 + SUBE - base) * suaviza(d / 14);
  };
  const nivelEn = (x: number, z: number) => { const [e, n] = aGrilla([x, z]); return nivel(x, z, e, n); };
  const GL = 900, GP = 3, sintetico = { lado: GL, paso: GP, alturas: Array.from({ length: GL / GP + 1 }, (_, j) => Array.from({ length: GL / GP + 1 }, (_, i) => { const e = -GL / 2 + i * GP, n = GL / 2 - j * GP, [x, z] = L([e, n]); return nivel(x, z, e, n); })) };

  /* ---------- the stone house: one storey, a low tin roof between stone gables ---------- */
  const casa = new THREE.Group(), linea = c.linea();
  world.add(casa);
  const piedra = new THREE.MeshLambertMaterial({ color: 0xd9c8ae }), chapa = new THREE.MeshLambertMaterial({ color: 0xc5ccd0 }), madera = new THREE.MeshLambertMaterial({ color: 0xc08d5e });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = piedra, g: THREE.Group = casa, ln = linea) => { const o = outlined(geo, mat, ln); g.add(o); return o; };
  add(alongX(ext(house(C.W, C.eave, C.ridge), C.L - 2 * P)).translate(x0 + P, 0, 0)); // rough sandstone walls
  for (const x of [x0, x1 - P]) add(alongX(ext(house(C.W + 0.1, C.eave + 0.15, C.ridge + 0.35), P)).translate(x, 0, 0)); // stone gables, rising above the roof
  add(alongX(ext(chevron(C.W, C.eave, C.ridge, 0.25), C.L - 2 * P)).translate(x0 + P, 0.03, 0), chapa); // corrugated iron
  for (let x = x0 + P + 0.4; x < x1 - P; x += 0.4) for (const s of [-1, 1]) casa.add(polyline([V(x, C.eave + 0.3, s * (C.W / 2 + 0.2)), V(x, C.ridge + 0.3, 0)], softLine)); // its ribs
  add(new THREE.BoxGeometry(0.9, 0.9, 0.75).translate(0.9, C.ridge + 0.45, 0)); // a stone chimney on the ridge
  add(new THREE.BoxGeometry(0.5, 1.5, 0.8).translate(x1 - 0.25, C.ridge + 0.75, 0)); // a taller one on the east gable
  add(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 6).translate(x0 + 1.0, C.ridge + 0.3, 0.9), baseMat); // a stove pipe at the west end
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const frente = { axis: 'z', at: C.W / 2, sign: 1 } as const, fondo = { axis: 'z', at: -C.W / 2, sign: -1 } as const;
    // the front, west to east: a small window, two doors, a window, a wide window; a timber lintel over each
    for (const [u, w, h, y, door] of [[-5.0, 0.7, 1.0, 0.85, false], [-3.4, 0.9, 1.9, 0.05, true], [-1.3, 0.9, 1.9, 0.05, true], [0.7, 0.8, 1.0, 0.85, false], [3.9, 1.4, 1.3, 0.6, false]] as [number, number, number, number, boolean][]) {
      place(casa, ab({ w, h, kind: 'rect', door }), frente, u, y);
      add(new THREE.BoxGeometry(w + 0.5, 0.13, 0.08).translate(u, y + h + 0.08, C.W / 2 + 0.03), madera);
      if (!door) casa.add(polyline([V(u - w / 2, y + h / 2, C.W / 2 + 0.02), V(u + w / 2, y + h / 2, C.W / 2 + 0.02)], linea));
    }
    place(casa, ab({ w: 0.6, h: 0.9, kind: 'rect' }), fondo, 0, 0.9);
    // the courses of the stonework, hinted
    let q = 5; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const libre = (u: number, y: number) => !([[-5.0, 0.7, 0.85, 1.85], [-3.4, 0.9, 0, 1.95], [-1.3, 0.9, 0, 1.95], [0.7, 0.8, 0.85, 1.85], [3.9, 1.4, 0.6, 1.9]] as number[][]).some(([cx, w, ya, yb]) => Math.abs(u - cx) < w / 2 + 0.35 && y > ya - 0.2 && y < yb + 0.3);
    for (let k = 0; k < 170; k++) {
      const u = x0 + 0.2 + al() * (C.L - 0.6), y = 0.15 + al() * (C.eave - 0.3), w = 0.25 + al() * 0.45;
      if (libre(u, y) && libre(u + w, y)) casa.add(polyline([V(u, y, C.W / 2 + 0.012), V(u + w, y, C.W / 2 + 0.012)], softLine));
    }
    for (const [x, sx] of [[x0 - 0.012, -1], [x1 + 0.012, 1]]) for (let k = 0; k < 70; k++) {
      const z = (al() - 0.5) * (C.W - 0.5), y = 0.15 + al() * 2.9, w = 0.25 + al() * 0.45;
      if (y < C.eave + (C.ridge - C.eave) * (1 - Math.abs(z) / (C.W / 2)) - 0.1 && Math.abs(z + w) < C.W / 2) casa.add(polyline([V(x, y, z), V(x, y, z + w)], softLine));
      void sx;
    }
  }

  /* ---------- the park: the sunk walk and its ramp, the lawn, the fence, lamps and signs (photos; approximate) ---------- */
  const parque = new THREE.Group(), lineaP = c.linea(); world.add(parque);
  const cespedM = new THREE.MeshBasicMaterial({ color: 0xdde6d0 }), hormigon = new THREE.MeshBasicMaterial({ color: 0xe9e5dc }), adoquin = new THREE.MeshBasicMaterial({ color: 0xd8d0c5 });
  const muroM = new THREE.MeshLambertMaterial({ color: 0xcfc9c0 }), negro = new THREE.MeshLambertMaterial({ color: 0x3a3f42 }), palo = new THREE.MeshLambertMaterial({ color: 0xa5775a });
  const paño = (xa: number, xb: number, za: number, zb: number, mat: THREE.Material, y: (x: number) => number = LW, dy = 0.03) => { // a patch of ground that follows a level along x
    const g = new THREE.PlaneGeometry(xb - xa, zb - za, Math.max(1, Math.ceil((xb - xa) / 1.5)), 1).rotateX(-Math.PI / 2).translate((xa + xb) / 2, 0, (za + zb) / 2), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) q.setY(i, y(q.getX(i)) + dy);
    parque.add(new THREE.Mesh(g, mat));
  };
  // the lawn, round the house and its walk
  paño(-24, 3.5, -11.5, -PZ0, cespedM); paño(3.5, 23.5, -4.8, -PZ0, cespedM);
  paño(-24, x0, -PZ0, PZ0, cespedM); paño(-24, PX0, PZ0, PZ1, cespedM);
  paño(x1, 23.5, -PZ0, PZ0, cespedM); paño(PX1, 23.5, PZ0, 5.5, cespedM); paño(12, 23.5, 5.5, 11, cespedM);
  paño(-24, 8.5, PZ1, 11, cespedM);
  paño(8.5, 12, 5.5, 11, hormigon); paño(-24, 27, 11, 14, hormigon); // the way in from the street, and the paved walk beside the lawn
  for (const [xa, za, xb, zb] of [[-24, 11, 27, 11], [8.5, 5.5, 8.5, 11], [12, 5.5, 12, 11], [-24, PZ1 + 0.2, 8.5, PZ1 + 0.2]]) parque.add(polyline(Array.from({ length: 13 }, (_, i) => { const x = xa + ((xb - xa) * i) / 12; return V(x, LW(x) + 0.05, za + ((zb - za) * i) / 12); }), softLine));
  // the sunk walk: cobbles by the wall, a kerb, and the ramp that comes down from the east
  const rampa = (x: number) => LW(8.5) * suaviza((x + 3) / 11.5);
  paño(PX0, PX1, PZ0, 5.6, adoquin, () => 0, 0.02); paño(PX0, 8.5, 5.8, 7.2, hormigon, rampa, 0.02);
  for (let x = PX0; x < 8.49; x += 1.1) { // the wall that holds the lawn back, lower towards the east as the ramp climbs
    const xb = Math.min(8.5, x + 1.1), top = LW((x + xb) / 2) + 0.12;
    add(new THREE.BoxGeometry(xb - x, top, 0.22).translate((x + xb) / 2, top / 2, PZ1), muroM, parque, lineaP);
    if (x > -3 && xb <= PX1) { const k = rampa((x + xb) / 2) + 0.16; add(new THREE.BoxGeometry(xb - x, k, 0.2).translate((x + xb) / 2, k / 2, 5.7), muroM, parque, lineaP); }
  }
  { const t = LW(PX0) + 0.12; add(new THREE.BoxGeometry(0.22, t, PZ1 - PZ0 + 0.1).translate(PX0, t / 2, (PZ0 + PZ1) / 2), muroM, parque, lineaP); add(new THREE.BoxGeometry(0.04, 0.42, 0.85).translate(PX0 + 0.13, 0.52, 4.7), negro, parque, lineaP); } // the end wall at the west, with its plaque
  { const t = LW(PX1) + 0.12; add(new THREE.BoxGeometry(0.22, t, 5.8 - PZ0).translate(PX1, t / 2, (PZ0 + 5.8) / 2), muroM, parque, lineaP); }
  for (let z = -4.2; z < 10.4; z += 2.4) { // the timber fence along the street: posts, two rails, a cross in each bay
    const x = 23.5, y = LW(x), zb = Math.min(10.4, z + 2.4);
    add(new THREE.BoxGeometry(0.14, 1.05, 0.14).translate(x, y + 0.52, z), palo, parque, lineaP);
    for (const h of [0.3, 0.95]) parque.add(polyline([V(x, y + h, z), V(x, y + h, zb)], lineaP));
    parque.add(polyline([V(x, y + 0.3, z), V(x, y + 0.95, zb)], softLine)); parque.add(polyline([V(x, y + 0.95, z), V(x, y + 0.3, zb)], softLine));
    if (zb >= 10.4) add(new THREE.BoxGeometry(0.14, 1.05, 0.14).translate(x, y + 0.52, zb), palo, parque, lineaP);
  }
  for (const [x, z] of [[20.5, 9.2], [9.9, 3.9], [-3.5, 9.6], [-13, 12.4]]) { // black lamp posts with a lantern
    const y = LW(x);
    add(new THREE.CylinderGeometry(0.05, 0.09, 3.0, 6).translate(x, y + 1.5, z), negro, parque, lineaP);
    add(new THREE.CylinderGeometry(0.2, 0.12, 0.42, 6).translate(x, y + 3.2, z), wallMat, parque, lineaP); add(new THREE.ConeGeometry(0.24, 0.2, 6).translate(x, y + 3.5, z), negro, parque, lineaP);
  }
  { // by the pavement: the blue name sign, a notice board, a meter pillar
    const y = LW(25);
    add(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 5).translate(24.8, y + 1.3, 9.6), new THREE.MeshLambertMaterial({ color: 0x2f4d8f }), parque, lineaP);
    add(new THREE.BoxGeometry(0.05, 1.05, 0.8).translate(24.8, y + 2.1, 9.6), new THREE.MeshLambertMaterial({ color: 0x2f4d8f }), parque, lineaP);
    for (const dz of [-0.85, 0.85]) add(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 5).translate(24.6, y + 1.0, 1.4 + dz), new THREE.MeshLambertMaterial({ color: 0x4d8a63 }), parque, lineaP);
    add(new THREE.BoxGeometry(0.05, 1.0, 1.6).translate(24.6, y + 1.35, 1.4), wallMat, parque, lineaP);
    add(new THREE.BoxGeometry(0.35, 2.0, 0.35).translate(24.7, y + 1.0, -3.4), muroM, parque, lineaP);
  }
  { // a tree by the west end of the walk
    const x = -10.6, z = 9.2, y = LW(x);
    add(new THREE.CylinderGeometry(0.14, 0.2, 2.4, 6).translate(x, y + 1.2, z), wallMat, parque, softLine);
    add(new THREE.SphereGeometry(2.3, 10, 7).scale(1, 0.85, 1).translate(x, y + 4.0, z), new THREE.MeshLambertMaterial({ color: 0xc9d4bf }), parque, softLine);
  }

  /* ---------- the hill behind: scrub and sandstone blocks on the real slope (illustrative) ---------- */
  const monte = new THREE.Group(); world.add(monte); // set on the slope here, at the height of the ground under each
  {
    let q = 23; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const mata = [new THREE.MeshLambertMaterial({ color: 0xb9c6a6 }), new THREE.MeshLambertMaterial({ color: 0xa9b896 })], roca = new THREE.MeshLambertMaterial({ color: 0xdccfb9 });
    for (let k = 0; k < 520; k++) {
      const x = -95 + al() * 170, z = -14 - al() * 115, r = 0.5 + al() * 0.75, tipo = al();
      const y = nivelEn(x, z);
      if (y < 3.2 || (x > 1 && x < 25 && z > -21)) continue; // on the slope only, and clear of the building behind
      monte.add(tipo < 0.22 ? outlined(new THREE.DodecahedronGeometry(r * 1.2, 0).scale(1, 0.7, 1).translate(x, y + r * 0.5, z), roca, softLine) : outlined(new THREE.SphereGeometry(r, 6, 4).scale(1, 0.65, 1).translate(x, y + r * 0.45, z), mata[k % 2], softLine));
    }
  }

  /* ---------- around it ---------- */
  const huella = (en: EN[]) => world.add(polyline(en.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  for (const h of [
    [[-4.3, -1.0], [-6.4, 5.6], [5.7, 9.3], [7.8, 2.7]], // the house itself, as mapped
    [[1.2, 15.5], [-0.1, 20.5], [8.6, 22.7], [7.6, 26.4], [16.9, 28.9], [18.3, 23.7], [15.8, 23.1], [17.9, 15.2], [11.6, 13.5], [10.4, 17.9]],
    [[-25.4, 30.1], [-26.4, 36.2], [-14.9, 38.0], [-13.9, 31.4], [-17.9, 30.8], [-17.7, 29.4], [-23.2, 28.6], [-23.5, 30.4]],
    [[17.5, -29.8], [14.5, -17.2], [11.7, -17.9], [10.7, -13.6], [9.3, -7.7], [16.9, -5.9], [18.9, -14.3], [25.5, -12.8], [28.5, -25.6], [27.7, -27.4]],
    [[10.7, -13.6], [1.9, -15.7], [2.8, -19.5], [4.7, -27.5], [7.9, -26.7], [9.1, -31.6], [17.5, -29.8], [14.5, -17.2], [11.7, -17.9]],
    [[2.8, -19.5], [-3.2, -20.9], [-4.8, -14.5], [-8.9, -15.4], [-7.2, -22.3], [-4.6, -32.8], [-1.5, -32.0], [-1.2, -33.3], [5.9, -31.7], [4.7, -27.5]],
    [[57.6, -19.1], [52.6, -20.3], [50.6, -19.0], [49.0, -12.4], [53.6, -11.2], [55.6, -10.8]],
    [[41.6, 17.5], [39.4, 26.0], [58.4, 31.0], [60.7, 22.5]],
  ] as EN[][]) huella(h); // neighbouring buildings (OSM footprints)
  senda(([[-13.9, 31.4], [-4.8, 26.8], [25.5, 33.0]] as EN[]).map(L), 1.4); // steps up the slope (OSM)
  const calles: [string, EN[], EN][] = [
    ['avenida Eugenio Tello', [[60, -31.5], [43.8, -36.0], [33.8, -38.5], [-72.2, -67.7]], [-10, -55]],
    ['calle John Caerenig Evans', [[49.3, 91.4], [33.5, 76.7], [24.6, 46.8], [25.5, 33.0], [32.7, 5.2], [40.9, -25.3], [43.8, -36.0], [50, -60]], [34, 0]],
  ];
  for (const [nombre, en, [eE, eN]] of calles) {
    senda(en.map(L), 8, inkLine);
    const [x, z] = L([eE, eN]); const r = rotulo(nombre, x, z, 1.6, true); r.position.y = 0.3; r.material.opacity = 0.7;
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'casa', tipo: 'edificio', nombre: 'Primera Casa', linea, hits: mallas(casa), vuelo: { target: V(0, 1.5, 1), pos: V(13, 4.5, 20) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Primera Casa</h1>
  <dl class="datos"><dt>Construcción</dt><dd>1874</dd><dt>Constructor</dt><dd>David D. Roberts</dd>
  <dt>También llamada</dt><dd>Casa de Piedra</dd><dt>Hoy</dt><dd>museo</dd>
  <dt>Planta</dt><dd>unos 12,6 × 6,9 m (OpenStreetMap)</dd></dl>
  <h2>La casa</h2>
  <p>Una sola planta de muros de piedra arenisca apenas labrada, con techo de chapa a dos aguas de poca pendiente; los hastiales de piedra asoman sobre el techo, con una chimenea de piedra en la cumbrera y otra, más alta, sobre el hastial del este. Las dos puertas y las tres ventanas del frente tienen dintel de madera.</p>
  <p>La casa quedó más baja que el terreno de hoy: del lado del oeste el césped llega casi a la altura de las ventanas.</p>
  <p class="ph">Alturas, techo, chimeneas y aberturas estimados a partir de fotos.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  objeto({
    id: 'parque', tipo: 'sector', nombre: 'El parque y la entrada', linea: lineaP, hits: mallas(parque), vuelo: { target: V(3, 0.8, 6), pos: V(20, 6, 22) },
    ficha: () => `<div class="kicker">Parque</div><h1>El parque y la entrada</h1>
  <p>La casa está rodeada de césped, con una cerca de madera de cruces sobre la vereda de la calle John Caerenig Evans, faroles negros y los carteles con su nombre.</p>
  <p>Se entra desde la calle por una vereda de hormigón. Como la casa quedó más baja que el terreno, una rampa baja desde el este a un paseo de adoquines que corre pegado al frente; un murete contiene el césped, y en el muro del fondo, al oeste, hay una placa.</p>
  <p>Detrás sube la loma, con una escalera que la trepa.</p>
  <p class="ph">Todo esto se dibujó a partir de fotos: medidas y lugares aproximados.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la casa o el parque.',
    vistas: {
      frente: { nombre: 'Frente', target: V(0, 1.6, 0), pos: V(11, 3.6, 22) },
      calle: { nombre: 'Desde la calle', target: V(0, 2, 0), pos: V(34, 4, 23) },
      entrada: { nombre: 'La entrada', target: V(1, 0.6, 5), pos: V(15, 4.5, 11) },
      loma: { nombre: 'La loma', target: V(-5, 6, -30), pos: V(26, 16, 52) },
      planta: { nombre: 'Planta', ...desdeArriba([4, -4], 120, sur(17)) },
    },
    relieve: { datos: sintetico, eje: 17, d: [-1.88, 3.77], lado: 600, curvas: 2, fijos: [casa, parque, monte] },
    vistaInicial: 'frente',
    intro: { target: V(0, 2, 0), pos: V(30, 12, 40) },
    limites: { x: [-60, 60], z: [-60, 70], y: [0, 12] }, distancia: [8, 220], enfoque: { d: 15, h: 12 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Primera Casa</h1>
  <p>La primera casa de Gaiman, conocida como «Casa de Piedra», la construyó David D. Roberts en 1874. Hoy es un museo, a media cuadra de la plaza, al pie de la loma, que sube justo detrás.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la casa o el parque. La planta, las casas vecinas, las calles y la escalera de la loma vienen de OpenStreetMap; la loma, de datos abiertos de relieve, con una curva de nivel cada dos metros. El parque y la entrada se dibujaron a partir de fotos (aproximados); los edificios vecinos van solo como contorno en el suelo, para no distraer de la casa. Las matas y las piedras de la loma son ilustrativas.</p>
  ${FUENTE}`,
  };
}
