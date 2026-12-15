/**
 * Círculo del Gorsedd (Meini'r Orsedd), Plaza de los Colonos Galeses, Gaiman.
 * Local frame: x = East, z = South, the origin at OpenStreetMap's monument point (node 3893337648). The
 * eleven stones of the ring are OpenStreetMap's eleven boulders, each at its mapped point; their shapes and
 * sizes, and the stone in the middle, come from a Commons photo (approximate). The plaza, its paths and
 * benches and the streets come from OpenStreetMap. No cemetery.
 */
import * as THREE from 'three';
import { rng, type Punto, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/gorsedd-gaiman.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: Punto): Punto => [e, -n];
const PIEDRAS: Punto[] = [[8.3, -9.1], [11.3, 5.6], [5.2, 12.1], [-5.0, -12.7], [-13.9, 3.9], [-14.1, -2.8], [-3.9, 12.9], [-10.0, 9.3], [12.2, -2.4], [2.4, -12.7], [-10.9, -8.6]];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, polyline, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Eisteddfod_del_Chubut', 'Eisteddfod del Chubut')}», y en inglés, «${A('https://en.wikipedia.org/wiki/Gorsedd_Cymru', 'Gorsedd Cymru')}» (CC BY-SA 4.0), resumidos`,
    `piedras, plaza, sendas y calles: ${A('https://www.openstreetmap.org/node/3893337648', 'OpenStreetMap')} (ODbL)`,
    `forma de las piedras: ${A('https://commons.wikimedia.org/wiki/File:Plaza_de_los_Colonos_Gaiman.jpg', 'foto de Semudobia en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  /* ---------- the stones: rough boulders at their mapped points ---------- */
  const circulo = new THREE.Group(), linea = c.linea(), azar = rng(1865);
  world.add(circulo);
  const piedraMat = new THREE.MeshLambertMaterial({ color: 0xc7a184 });
  const piedra = ([e, n]: Punto, alto: number) => {
    const g = new THREE.DodecahedronGeometry(0.62, 0), p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.85 + azar() * 0.3), p.getY(k) * (0.85 + azar() * 0.3), p.getZ(k) * (0.85 + azar() * 0.3));
    g.computeVertexNormals();
    const m = outlined(g.scale(1.0 + azar() * 0.6, alto / 1.24, 0.75 + azar() * 0.4), piedraMat, linea, 25);
    const [x, z] = L([e, n]); m.position.set(x, alto * 0.44, z); m.rotation.y = azar() * Math.PI;
    circulo.add(m);
  };
  // OSM maps eleven boulders in the ring
  for (const p of PIEDRAS) piedra(p, 1.3 + azar() * 1.1);
  piedra([0, 0], 1.6); // the stone in the middle (photo)
  { const r = rotulo("Meini'r Orsedd", 0, 0, 0.9, true); r.position.y = 4.6; }

  /* ---------- the plaza, its paths and benches, the streets ---------- */
  const plaza: Punto[] = [[-61.7, 4.0], [-47.8, -24.2], [-27.1, -47.6], [0.6, -61.7], [26.5, -36.7], [65.0, 0.6], [65.7, 5.0], [66.1, 7.9], [37.2, 37.6], [8.5, 67.1], [1.6, 66.4]];
  {
    const sh = new THREE.Shape(plaza.map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xdfe0c6 }));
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
    const [x, z] = L([e, n]), b = outlined(new THREE.BoxGeometry(1.6, 0.45, 0.45), piedraMat, softLine); b.position.set(x, 0.23, z); b.lookAt(0, 0.23, 0); bancos.add(b);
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
  <p class="ph">Cada piedra del anillo está donde la marca OpenStreetMap; su forma y tamaño, y la piedra del centro, se tomaron de una foto (aproximados).</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá las piedras.',
    vistas: {
      sendero: { nombre: 'Desde el sendero', target: V(0, 1, 0), pos: V(3, 4.5, -25) },
      circulo: { nombre: 'Desde el círculo', target: V(0, 1.2, 0), pos: V(20, 3.2, 17) },
      plaza: { nombre: 'La plaza', target: V(5, 0, -5), pos: V(70, 60, 95) },
      planta: { nombre: 'Planta', ...desdeArriba([5, -5], 210, sur()) },
    },
    relieve: { datos: terreno, eje: 0, lado: 900 },
    vistaInicial: 'sendero',
    intro: { target: V(0, 1, 0), pos: V(60, 45, -90) },
    limites: { x: [-120, 120], z: [-120, 120] }, distancia: [4, 300], enfoque: { d: 22, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Círculo del Gorsedd</h1>
  <p>Las piedras del Gorsedd (Meini'r Orsedd), en la Plaza de los Colonos Galeses de Gaiman: el escenario de las ceremonias del Círculo Bárdico, el Gorsedd y Wladfa, ligadas al Eisteddfod.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá las piedras. Su ubicación, la plaza, las sendas, los bancos y las calles vienen de OpenStreetMap; la forma de las piedras, de una foto de Wikimedia Commons.</p>
  ${FUENTE}`,
  };
}
