/**
 * Molino harinero y norias · Dolavon.
 * Local frame: x = along calle Maipú towards the SE, z = towards the SW (the mill's side of the street),
 * the origin on the street's centreline in front of the mill. The mill's position, the streets and the
 * irrigation canal come from OpenStreetMap (the mill is only a point there: node 7891738673); the
 * footprint and height of the building are approximate (aerial imagery and photos). OpenStreetMap does
 * not map the norias: the wheel on the canal is illustrative. No cemetery.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/molino-norias-dolavon.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, outlined, polyline, opening, place, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(-45.7, [6.38, 8.89]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}» (CC BY-SA 4.0), resumido`,
    `ubicación del molino, calles y canal: ${A('https://www.openstreetmap.org/node/7891738673', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the mill: a brick block on calle Maipú ---------- */
  const molino = new THREE.Group(), linea = c.linea();
  world.add(molino);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat) => { const o = outlined(geo, mat, linea); molino.add(o); return o; };
  const M = { x0: -6, x1: 6, z0: 8, z1: 26, h: 8 }; // frontage about 12 m, depth and height approximate
  const W = M.x1 - M.x0, D = M.z1 - M.z0;
  add(new THREE.BoxGeometry(W, M.h, D).translate(0, M.h / 2, M.z0 + D / 2));
  add(new THREE.BoxGeometry(W + 0.4, 0.45, 0.5).translate(0, M.h - 0.4, M.z0 - 0.05), baseMat); // cornice
  add(new THREE.BoxGeometry(W + 0.1, 0.8, 0.2).translate(0, M.h + 0.4, M.z0 + 0.1)); // parapet hiding the roof
  add(new THREE.BoxGeometry(W + 0.1, 0.9, 0.25).translate(0, 0.45, M.z0 - 0.05), baseMat); // grey plinth
  for (const x of [M.x0 + 0.25, -2.2, 2.2, M.x1 - 0.25]) add(new THREE.BoxGeometry(0.5, M.h - 0.6, 0.25).translate(x, (M.h - 0.6) / 2, M.z0 - 0.1)); // brick pilasters
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const frente = { axis: 'z', at: M.z0 - 0.25, sign: -1 } as const; // the front faces the street (−z); u runs towards −x
    place(molino, ab({ w: 1.3, h: 2.8, kind: 'rect', door: true }), frente, 0, 0.3); // wooden door
    place(molino, ab({ w: 1.3, h: 0.6, kind: 'rect' }), frente, 0, 3.25); // glazed transom
    for (const u of [-4.1, 4.1]) place(molino, ab({ w: 1.1, h: 2.4, kind: 'round' }), frente, u, 1.0);
    for (const u of [-4.1, 0, 4.1]) place(molino, ab({ w: 1.0, h: 2.0, kind: 'round' }), frente, u, 4.7);
    for (const x of [-1.1, 1.1]) add(new THREE.BoxGeometry(0.3, 0.45, 0.3).translate(x, 3.1, M.z0 - 0.45), baseMat); // lanterns beside the door
  }

  /* ---------- streets, the canal and an illustrative noria ---------- */
  const calles: [string, EN[], [number, number]][] = [
    ['calle Maipú', [[104.8, -94.5], [-42.2, 55.9], [-60.3, 74.5]], [30, -3.5]],
    ['avenida Julio A. Roca', [[-42.2, 55.9], [-80.3, 16.0], [-127.6, -29.1]], [-58, 60]],
  ];
  for (const [nombre, en, [lx, lz]] of calles) {
    senda(en.map(L), 10, inkLine);
    const r = rotulo(nombre, lx, lz, 2, true); r.position.y = 0.3; r.material.opacity = 0.7;
  }
  for (const s of [-1, 1]) world.add(polyline([V(-60, 0.02, s * 8), V(140, 0.02, s * 8)].map((p) => p), softLine)); // the sidewalks' outer edges, approximate

  // the irrigation canal: OSM draws it here as one long straight stretch, so its course is coarse
  const canal: [number, number][] = [[-75.3, -60], [-85.4, 140]];
  {
    const [[ax, az], [bx, bz]] = canal, len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len * 1.6, nz = (bx - ax) / len * 1.6;
    const q = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
    const geo = new THREE.ShapeGeometry(new THREE.Shape(q.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
    const agua = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd6e2e4, depthWrite: false })); agua.position.y = 0.01; world.add(agua);
    for (const s of [-1, 1]) world.add(polyline([V(ax + s * nx, 0.03, az + s * nz), V(bx + s * nx, 0.03, bz + s * nz)], inkLine));
    const r = rotulo('canal de riego', -83, 100, 2, true); r.position.y = 0.3; r.material.opacity = 0.7;
  }
  const noria = new THREE.Group(), rueda = new THREE.Group(), lineaN = c.linea();
  world.add(noria);
  {
    const zc = 30, xc = -75.3 + ((zc + 60) / 200) * (-10.1), R = 2.2; // on the canal's line, illustrative place
    noria.position.set(xc, 0, zc);
    const addN = (geo: THREE.BufferGeometry, g: THREE.Object3D = noria, mat: THREE.Material = baseMat) => { const o = outlined(geo, mat, lineaN, 40); g.add(o); return o; };
    rueda.position.y = 1.5; rueda.rotation.y = Math.PI / 2; noria.add(rueda); // the wheel turns about an axle across the canal
    addN(new THREE.TorusGeometry(R, 0.08, 6, 32), rueda);
    addN(new THREE.TorusGeometry(R * 0.55, 0.06, 6, 24), rueda);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI; const sp = addN(new THREE.BoxGeometry(2 * R, 0.08, 0.08), rueda); sp.rotation.z = a; }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI; const b = addN(new THREE.BoxGeometry(0.25, 0.25, 0.35), rueda, wallMat); b.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); b.rotation.z = a; } // the little tins that lift the water
    for (const s of [-1, 1]) addN(new THREE.BoxGeometry(0.25, 1.9, 0.25).translate(s * 1.9, 0.95, 0)); // posts on both banks
    addN(new THREE.BoxGeometry(4.2, 0.12, 0.12).translate(0, 1.5, 0)); // the axle
    addN(new THREE.BoxGeometry(0.4, 0.25, 6).translate(2.6, 2.9, -2.2)); // the trough that takes the water to the plots
  }
  for (const x of [-30, -12, 16, 34, 52]) arbol(x, -9.5, 7); // street trees, illustrative

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'molino', tipo: 'edificio', nombre: 'Molino harinero', linea, hits: mallas(molino), vuelo: { target: V(0, 4, 8), pos: V(12, 6, -14) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Molino harinero</h1>
  <dl class="datos"><dt>Dueño</dt><dd>Víctor Escribano</dd><dt>Molió</dt><dd>desde 1927, unos 20 años</dd>
  <dt>Vuelto a moler</dt><dd>1987–1991</dd><dt>Hoy</dt><dd>atractivo turístico</dd></dl>
  <h2>Historia</h2>
  <p>El molino de Víctor Escribano, sobre la calle Maipú, empezó a moler en 1927 y lo hizo durante unos veinte años. Las normas nacionales de 1942 y 1945 sobre los molinos y el trigo hicieron que los molinos del valle dejaran de producir harina.</p>
  <p>Estuvo cerrado hasta 1985, cuando el ingeniero Jorge Gazaneo informó que era el único del país en perfectas condiciones de funcionar. Lo compraron la municipalidad de Dolavon y CORFO Chubut; entre 1987 y 1991 se volvió a poner en marcha la molienda, y después de 1999 hubo que restaurarlo otra vez.</p>
  <p class="ph">El edificio de ladrillo se dibujó a partir de fotos; su planta y su altura son aproximadas (ubicación aproximada: el mapa abierto solo marca un punto).</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'noria', tipo: 'sector', nombre: 'Las norias del canal', linea: lineaN, hits: mallas(noria), vuelo: { target: V(noria.position.x, 1.5, noria.position.z), pos: V(noria.position.x + 9, 4, noria.position.z - 8) },
    ficha: () => `<div class="kicker">Sector</div><h1>Las norias del canal</h1>
  <p>A Dolavon se la conoce como «la localidad de las norias». Sobre el canal de riego, que los galeses construyeron a fines del siglo XIX, había varias: la corriente las hacía girar y sus latas subían el agua a las quintas de la orilla, más altas que el canal.</p>
  <p>John J. Williams instaló una a lo ancho del canal, con el consejo del ingeniero Edward Owen de Gaiman, que movía un mecanismo para dar luz eléctrica a algunas casas y a la capilla Carmel.</p>
  <p class="ph">La noria de la vista es ilustrativa: el mapa abierto no registra dónde están las norias, y el trazado del canal en este tramo es aproximado.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá el molino o la noria.',
    vistas: {
      frente: { nombre: 'Molino', target: V(0, 4, 14), pos: V(16, 7, -20) },
      conjunto: { nombre: 'Molino y canal', target: V(-34, 0, 32), pos: V(-20, 105, -70) },
      planta: { nombre: 'Planta', ...desdeArriba([-30, 30], 230, sur(-45.7)) },
    },
    relieve: { datos: terreno, eje: -45.7, d: [6.38, 8.89], lado: 900 },
    vistaInicial: 'frente',
    intro: { target: V(-20, 2, 15), pos: V(40, 40, -70) },
    limites: { x: [-130, 150], z: [-80, 150] }, distancia: [8, 260], enfoque: { d: 18, h: 14 },
    animar: () => { rueda.rotation.x -= 0.006; },
    inicio: () => `<div class="kicker">Lugar · Dolavon, Chubut</div><h1>Molino harinero y norias</h1>
  <p>Dolavon tuvo el primer molino harinero de la zona, por el buen trigo que daba el valle. El molino de la calle Maipú, que empezó a moler en 1927, fue restaurado y hoy es un atractivo turístico. El pueblo lo atraviesa un canal de riego de los galeses, sobre el que giraban las norias.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el molino o la noria. Las calles, el canal y la ubicación del molino vienen de OpenStreetMap; la forma del edificio, de fotos, y su planta es aproximada. La noria y los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
