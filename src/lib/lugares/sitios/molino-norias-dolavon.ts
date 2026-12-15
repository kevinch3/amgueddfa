/**
 * Molino harinero y norias · Dolavon.
 * Local frame: x = along calle Maipú towards the SE, z = towards the SW (the mill's side of the street),
 * the origin on the street's centreline in front of the mill. The mill's position, the streets and the
 * irrigation canal come from OpenStreetMap (the mill is only a point there: node 7891738673); the
 * footprint and height of the building are approximate (aerial imagery and photos). OpenStreetMap does
 * not map the norias: the wheels on the canal are illustrative in their place; their make (timber spokes
 * and paddles, tin cans that tip into a timber trough), the concrete edges of the canal, the grass banks
 * and the limewashed willows follow a Commons photo. No cemetery.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur } from '../geo';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/molino-norias-dolavon.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, baseMat, outlined, polyline, opening, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const DT = detalles(c), wallMat = DT.mat(0xe0a892), junta = new THREE.LineBasicMaterial({ color: 0xb98471 }); // the mill's brick
  const L = marco(-45.7, [6.38, 8.89]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}» (CC BY-SA 4.0), resumido`,
    `ubicación del molino, calles y canal: ${A('https://www.openstreetmap.org/node/7891738673', 'OpenStreetMap')} (ODbL)`,
    `forma de la noria: ${A('https://commons.wikimedia.org/wiki/File:Noria...Danzante_del_Agua.jpg', 'foto de Brian Páez en Wikimedia Commons')} (CC BY-SA 4.0)`,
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

  DT.hiladas(molino, { axis: 'z', at: M.z0, sign: -1 }, M.x0 + 0.5, M.x1, 1.0, M.h - 0.8, 260, junta, 3, [[0, 1.6, 0, 4.0], [-4.1, 1.4, 1, 3.5], [4.1, 1.4, 1, 3.5], [-4.1, 1.3, 4.7, 6.8], [0, 1.3, 4.7, 6.8], [4.1, 1.3, 4.7, 6.8]]);
  { const v = new THREE.Group(); world.add(v); DT.paño(v, -40, 60, 5.2, 8, DT.plano(0xe6e3db), 0.05); } // the pavement before the mill

  /* ---------- streets, the canal and the norias ---------- */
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
    const geo = new THREE.PlaneGeometry(3.2, len, 1, Math.ceil(len / 4)).rotateX(-Math.PI / 2).rotateY(Math.atan2(bx - ax, bz - az)).translate((ax + bx) / 2, 0, (az + bz) / 2); // in short pieces, so that it follows the ground like the strokes of the current do
    const agua = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xbcd5db })); agua.position.y = 0.09; world.add(agua);
    for (const s of [-1, 1]) world.add(polyline([V(ax + s * nx, 0.03, az + s * nz), V(bx + s * nx, 0.03, bz + s * nz)], inkLine));
    const r = rotulo('canal de riego', -83, 100, 2, true); r.position.y = 0.3; r.material.opacity = 0.7;
  }
  // the norias: undershot timber wheels. The current pushes the paddles that hang in the water, so the bottom of the wheel moves with it;
  // the tins at the rim fill below, ride up the far side and spill into a trough as they pass the top
  const noria = new THREE.Group(), lineaN = c.linea(), ruedas: THREE.Group[] = [];
  let fluye = () => {};
  world.add(noria);
  const ZN = 30, XN = -75.3 + ((ZN + 60) / 200) * -10.1, RN = 2.3, EJE = 1.75; // on the canal's line, illustrative place
  {
    noria.position.set(XN, 0, ZN); noria.rotation.y = Math.atan2(-10.1, 200); // local z runs along the canal
    const madera = DT.mat(0xbd9a78), lata = DT.mat(0xc3cacc), hormigon = DT.mat(0xdedbd3), aguaL = new THREE.LineBasicMaterial({ color: 0x8fb3bd });
    const addN = (geo: THREE.BufferGeometry, g: THREE.Object3D = noria, mat: THREE.Material = madera) => { const o = outlined(geo, mat, lineaN, 40); g.add(o); return o; };
    const hace = (z: number, fase: number) => {
      const rueda = new THREE.Group(); rueda.position.set(0, EJE, z); rueda.rotation.y = Math.PI / 2; rueda.rotation.x = fase; noria.add(rueda); ruedas.push(rueda); // it turns about an axle across the canal
      for (const dz of [-0.28, 0.28]) { addN(new THREE.TorusGeometry(RN * 0.62, 0.05, 5, 24).translate(0, 0, dz), rueda); for (let i = 0; i < 4; i++) { const sp = addN(new THREE.BoxGeometry(2 * RN, 0.09, 0.07).translate(0, 0, dz), rueda); sp.rotation.z = (i / 4) * Math.PI; } } // two sets of spokes, braced by a ring
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * Math.PI, g = new THREE.Group(); g.position.set(Math.cos(a) * RN, Math.sin(a) * RN, 0); g.rotation.z = a; rueda.add(g);
        addN(new THREE.BoxGeometry(0.5, 0.05, 0.85), g); // the paddle the water pushes
        // the tin: a tube shut at its back end, its mouth leading. It scoops at the bottom, rides up mouth-first, and at the top lies flat and
        // spills; it leans towards the trough's side so that the water falls there
        const tin = new THREE.Group(); tin.position.set(-0.25, 0, 0.6); tin.rotation.x = -0.4; g.add(tin);
        addN(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 8), tin, lata); addN(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 8).translate(0, -0.275, 0), tin, DT.mat(0x5f6b70));
      }
      addN(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 8).rotateZ(Math.PI / 2).translate(0, EJE, z)); // the axle
      for (const sx of [-1, 1]) { addN(new THREE.BoxGeometry(0.22, EJE + 0.35, 0.22).translate(sx * 2.05, (EJE + 0.35) / 2, z)); addN(new THREE.BoxGeometry(0.16, EJE + 0.2, 0.16).rotateX(0.45).translate(sx * 2.05, (EJE + 0.1) / 2, z + 0.55)); } // a post and a brace on each bank
      // the timber trough: beside the wheel, under where the tins spill, from the top on along the side that comes down
      const yt = EJE + RN - 0.85;
      addN(new THREE.BoxGeometry(0.6, 0.3, 3.4).translate(1.2, yt, z - 1.1)); addN(new THREE.BoxGeometry(0.44, 0.04, 3.2).translate(1.2, yt + 0.13, z - 1.1), noria, DT.mat(0xbcd5db));
      addN(new THREE.BoxGeometry(3.4, 0.22, 0.4).translate(3.0, yt - 0.22, z - 2.6)); // its spout over the bank, towards the plots
      for (const [x, zz] of [[1.2, z + 0.4], [1.2, z - 2.6], [4.5, z - 2.6]]) addN(new THREE.BoxGeometry(0.14, yt - 0.1, 0.14).translate(x, (yt - 0.1) / 2, zz));
      for (const dz of [-0.15, -0.5, -0.9]) noria.add(polyline([V(0.8, EJE + RN - 0.1 + dz * 0.25, z + dz), V(1.1, yt + 0.15, z + dz - 0.15)], aguaL)); // water falling from the tins into it
    };
    hace(0, 0); hace(13, 0.4);
    fluye = DT.corriente(world, canal, 2.6, { y: 0.14 }); // the current: it runs towards +z, pushing the paddles below
    for (const sx of [-1, 1]) addN(new THREE.BoxGeometry(0.22, 0.5, 52).translate(sx * 1.72, 0.12, 4), noria, hormigon); // the concrete edges of the canal
    const orilla = new THREE.Group(); orilla.position.copy(noria.position); orilla.rotation.y = noria.rotation.y; world.add(orilla);
    for (const sx of [-1, 1]) DT.paño(orilla, sx > 0 ? 1.85 : -8, sx > 0 ? 8 : -1.85, -22, 30, DT.plano(DT.CESPED), 0.05); // grass on both banks
    for (const [x, z, k] of [[-4.6, -12, 1.2], [-4.5, 8.5, 1.15], [-4.8, 20, 1.1], [5.6, -15, 1.1], [5.9, 9.5, 1.0], [5.7, 23, 1.2]]) DT.copa(orilla, x, z, k, 0xc6dba3, 0.95); // willows, their trunks limewashed
    DT.alambrado(orilla, [[-7.6, -22], [-7.6, 30]], 1.0, 3.5);
  }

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
    id: 'noria', tipo: 'sector', nombre: 'Las norias del canal', linea: lineaN, hits: mallas(noria), vuelo: { target: V(XN, EJE + 0.3, ZN), pos: V(XN - 12.5, 4.2, ZN - 6) },
    ficha: () => `<div class="kicker">Sector</div><h1>Las norias del canal</h1>
  <p>A Dolavon se la conoce como «la localidad de las norias». Sobre el canal de riego, que los galeses construyeron a fines del siglo XIX, había varias: la corriente las hacía girar y sus latas subían el agua a las quintas de la orilla, más altas que el canal.</p>
  <p>John J. Williams instaló una a lo ancho del canal, con el consejo del ingeniero Edward Owen de Gaiman, que movía un mecanismo para dar luz eléctrica a algunas casas y a la capilla Carmel.</p>
  <p class="ph">Las norias de la vista siguen una foto en su forma (rayos y paletas de madera, latas que vuelcan en una canaleta), pero su lugar es ilustrativo: el mapa abierto no registra dónde están, y el trazado del canal en este tramo es aproximado. Los sauces y el alambrado también son ilustrativos.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá el molino o la noria.',
    vistas: {
      frente: { nombre: 'Molino', target: V(0, 4, 14), pos: V(16, 7, -20) },
      noria: { nombre: 'Noria', target: V(XN, EJE + 0.3, ZN), pos: V(XN - 12.5, 4.2, ZN - 6) },
      planta: { nombre: 'Planta', ...desdeArriba([-30, 30], 230, sur(-45.7)) },
    },
    relieve: { datos: terreno, eje: -45.7, d: [6.38, 8.89], lado: 900 },
    vistaInicial: 'frente',
    intro: { target: V(-20, 2, 15), pos: V(40, 40, -70) },
    limites: { x: [-130, 150], z: [-80, 150] }, distancia: [8, 260], enfoque: { d: 18, h: 14 },
    animar: () => { for (const r of ruedas) r.rotation.x -= 0.006; fluye(); },
    inicio: () => `<div class="kicker">Lugar · Dolavon, Chubut</div><h1>Molino harinero y norias</h1>
  <p>Dolavon tuvo el primer molino harinero de la zona, por el buen trigo que daba el valle. El molino de la calle Maipú, que empezó a moler en 1927, fue restaurado y hoy es un atractivo turístico. El pueblo lo atraviesa un canal de riego de los galeses, sobre el que giraban las norias.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el molino o la noria. Las calles, el canal y la ubicación del molino vienen de OpenStreetMap; la forma del edificio, de fotos, y su planta es aproximada. La forma de las norias sigue una foto de Wikimedia Commons; su lugar, los sauces y el alambrado son ilustrativos.</p>
  ${FUENTE}`,
  };
}
