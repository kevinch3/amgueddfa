/**
 * Círculo del Gorsedd (Meini'r Orsedd), Plaza de los Colonos Galeses, Gaiman.
 * Local frame: x = East, z = South, the origin at OpenStreetMap's monument point (node 3893337648). The
 * eleven stones of the ring are OpenStreetMap's eleven boulders, each at its mapped point. The plaza, its
 * paths and benches and the streets come from OpenStreetMap. No cemetery.
 *
 * Proportion check, on the one open photo (Semudobia, Commons, «Plaza de los Colonos Gaiman», 2014, CC BY-SA
 * 4.0; small: 1024 px across). Yardstick: the ring itself, 26.5 m across between the mapped stones (radius
 * 13.25 m, each stone within a metre of it), which is 768 px at the middle stone's distance: 29 px/m. Reading
 * ±0.2 m, and more for stones nearer or farther than the middle:
 *
 *   ring stones   between 1.0 and 1.5 m tall, 0.6 to 1.8 m wide: slabs, blocks and pointed boulders
 *   middle stone  the largest: about 1.9 m tall and 1.8 m wide, pointed, with a low stone beside it
 *   colours       red and ochre rock, some grey · the ground inside the ring is bare earth, not lawn
 *
 * The earlier drawing gave the ring stones 1.3 to 2.4 m at random and made the middle one smaller than some
 * of them. Which stone has which shape is NOT known (one photo, no direction): shapes and tints are dealt
 * out in a fixed order. The benches are drawn at OpenStreetMap's points with the shared bench.
 */
import * as THREE from 'three';
import { rng, type Punto, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import { piezas } from '../piezas';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/gorsedd-gaiman.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: Punto): Punto => [e, -n];
const PIEDRAS: Punto[] = [[8.3, -9.1], [11.3, 5.6], [5.2, 12.1], [-5.0, -12.7], [-13.9, 3.9], [-14.1, -2.8], [-3.9, 12.9], [-10.0, 9.3], [12.2, -2.4], [2.4, -12.7], [-10.9, -8.6]];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, polyline, senda, rotulo, mallas, objeto, FUENTES } = c;
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Eisteddfod_del_Chubut', 'Eisteddfod del Chubut')}», y en inglés, «${A('https://en.wikipedia.org/wiki/Gorsedd_Cymru', 'Gorsedd Cymru')}» (CC BY-SA 4.0), resumidos`,
    `piedras, plaza, sendas y calles: ${A('https://www.openstreetmap.org/node/3893337648', 'OpenStreetMap')} (ODbL)`,
    `tamaño y forma de las piedras: ${A('https://commons.wikimedia.org/wiki/File:Plaza_de_los_Colonos_Gaiman.jpg', 'foto de Semudobia en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  /* ---------- the stones: rough boulders at their mapped points ---------- */
  const circulo = new THREE.Group(), linea = c.linea(), azar = rng(1865);
  world.add(circulo);
  const P = piezas(c);
  const tintes = [0xd9a48f, 0xdcc19a, 0xcbb0a0, 0xc9c2b8].map((col) => new THREE.MeshLambertMaterial({ color: col, flatShading: true }));
  const piedraMat = tintes[0];
  /** A boulder `alto` tall and `ancho` wide: 0 a block, 1 a slab on edge, 2 a pointed stone. */
  const piedra = ([e, n]: Punto, alto: number, ancho: number, forma: number, tinte: number, giro = azar() * Math.PI) => {
    const g = new THREE.DodecahedronGeometry(0.5, forma === 0 ? 0 : 1), p = g.attributes.position as THREE.BufferAttribute, semilla = azar() * 100;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) + 0.5, cierra = forma === 2 ? 1 - 0.75 * y : forma === 1 ? 1 - 0.25 * y : 1 - 0.12 * y; // how much it narrows towards the top
      const h = Math.sin(p.getX(k) * 91.7 + p.getY(k) * 47.3 + p.getZ(k) * 73.1 + semilla) * 43758.5, r = 0.86 + (h - Math.floor(h)) * 0.28; // the same push for every copy of a corner, so the faces stay joined
      p.setXYZ(k, p.getX(k) * cierra * r * ancho, y * alto * (0.9 + (r - 0.86) * 0.7), p.getZ(k) * cierra * r * ancho * (forma === 1 ? 0.45 : 0.8));
    }
    g.computeVertexNormals();
    const m = outlined(g, tintes[tinte], linea, 34);
    const [x, z] = L([e, n]); m.position.set(x, -0.08, z); m.rotation.y = giro;
    circulo.add(m);
  };
  // OSM maps eleven boulders in the ring: 1.0 to 1.5 m tall (photo)
  PIEDRAS.forEach((p, k) => piedra(p, 1.0 + ((k * 7) % 6) * 0.1, 0.9 + ((k * 5) % 7) * 0.14, k % 3, [0, 1, 0, 2, 1, 0, 3, 0, 1, 2, 0][k]));
  piedra([0, 0], 1.9, 2.0, 2, 1, 0.4); piedra([1.5, 0.5], 0.7, 1.3, 0, 0, 1.1); // the stone in the middle, and the low one beside it (photo)
  { const r = rotulo("Meini'r Orsedd", 0, 0, 0.9, true); r.position.y = 4.6; }

  /* ---------- the plaza, its paths and benches, the streets ---------- */
  const plaza: Punto[] = [[-61.7, 4.0], [-47.8, -24.2], [-27.1, -47.6], [0.6, -61.7], [26.5, -36.7], [65.0, 0.6], [65.7, 5.0], [66.1, 7.9], [37.2, 37.6], [8.5, 67.1], [1.6, 66.4]];
  {
    const sh = new THREE.Shape(plaza.map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe9e3d2 }) /* bare earth, as in the photo */);
    m.position.y = 0.01; world.add(m);
    world.add(polyline(plaza.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  }
  for (const s of [[[-38.5, 33.9], [-15.2, 9.9]], [[8.2, -12.5], [34.4, -39.4]], [[0.9, 12.9], [6.8, 67.7], [7.6, 77.8]], [[5.2, 6.2], [37.2, 37.6], [42.1, 42.5]], [[9.8, 0], [65.7, 5.0], [79.4, 4.4]]] as Punto[][])
    senda(s.map(L), 1.6, softLine);
  for (const s of [[[-155.4, -80.2], [-102.0, -27.5], [-46.7, 26.1], [-38.5, 33.9], [7.6, 77.8]], [[-83.1, -153.7], [-27.2, -99.3], [34.4, -39.4], [79.4, 4.4]], [[79.4, 4.4], [55.8, 28.5], [42.1, 42.5], [7.6, 77.8]], [[55.8, 28.5], [110.1, 81.4]]] as Punto[][])
    senda(s.map(L), 8, inkLine);
  for (const [txt, e, n, ang] of [['calle Irma Hughes', -80, 0, 0], ['calle Inmigrantes', 30, -52, 0], ['calle Santa Cruz', 58, 34, 0]] as [string, number, number, number][]) {
    const [x, z] = L([e, n]); const r = rotulo(txt, x, z, 2.4, true); r.position.y = 0.4 + ang; r.material.opacity = 0.7;
  }
  { const [x, z] = L([25, 25]); const r = rotulo('Plaza de los Colonos Galeses', x, z, 2.6, true); r.position.y = 0.5; }
  const bancos = new THREE.Group(); world.add(bancos);
  for (const [e, n] of [[52.6, 19.0], [59.2, 12.4], [46.0, 25.9], [40.0, 32.4], [34.3, 38.4], [27.7, 44.7], [21.1, 51.4], [15.1, 57.4], [9.1, 63.8], [10.8, -49.0], [21.2, -39.6], [30.6, -30.6], [51.0, -10.9]] as Punto[]) {
    const [x, z] = L([e, n]); P.poner(bancos, P.banco(), x, 0, z, Math.atan2(-x, -z)); // facing the ring
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'circulo', tipo: 'monumento', nombre: 'El círculo de piedras', linea, hits: mallas(circulo), vuelo: { target: V(0, 1, 0), pos: V(3, 5, -25) },
    ficha: () => `<div class="kicker">Monumento</div><h1>El círculo de piedras del Gorsedd</h1>
  <dl class="datos"><dt>En galés</dt><dd>Meini'r Orsedd, «las piedras del Gorsedd»</dd><dt>Dónde</dt><dd>Plaza de los Colonos Galeses, Gaiman</dd>
  <dt>Piedras</dt><dd>once en el anillo, según OpenStreetMap, y una en el centro (foto)</dd></dl>
  <h2>Para qué es</h2>
  <p>Es el escenario del Círculo Bárdico de Gaiman, el Gorsedd y Wladfa. En el Eisteddfod del Chubut, el primer día se reciben los nuevos integrantes del Círculo Bárdico; en esa ceremonia se cantan el himno nacional argentino, la oración del Gorsedd y Hen Wlad Fy Nhadau, el himno de Gales.</p>
  <p>El Gorsedd de Gales reúne a poetas, escritores, músicos y otras personas que aportaron a la lengua galesa y a la vida pública de Gales; entre sus fines está mantener la relación con las otras naciones celtas y con Y Wladfa, la colonia galesa de la Patagonia.</p>
  ${FUENTE}`,
  });

  return {
    eje: 0, ambiente: { zona: 'valle' },
    toca: 'Tocá las piedras.',
    vistas: {
      frente: { target: V(-1.7, 0.9, 0.4), pos: V(2, 2.6, -21) },
      conjunto: { target: V(5, 0, -5), pos: V(70, 60, 95) },
      planta: desdeArriba([5, -5], 210, sur()),
    },
    relieve: { datos: terreno, eje: 0, lado: 900 },
    intro: { target: V(0, 1, 0), pos: V(60, 45, -90) },
    limites: { x: [-120, 120], z: [-120, 120] }, distancia: [4, 300], enfoque: { d: 22, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Círculo del Gorsedd</h1>
  <p>Las piedras del Gorsedd (Meini'r Orsedd), en la Plaza de los Colonos Galeses de Gaiman: el escenario de las ceremonias del Círculo Bárdico, el Gorsedd y Wladfa, ligadas al Eisteddfod.</p>
  ${FUENTE}`,
  };
}
