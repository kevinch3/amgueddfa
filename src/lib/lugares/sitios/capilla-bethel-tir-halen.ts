/**
 * Capilla Bethel, Tir Halen (1901), near 28 de Julio, about 2.4 km from the Tir Halen cemetery.
 * Local frame: x = towards the nearest mapped road (NE, 46° from East), z = 90° to its right; the origin at
 * the approximate position in our data (a building seen on aerial imagery). OpenStreetMap has no outline or
 * point: size and facing are approximate, the front drawn towards that road. The front and the side from
 * two Commons photos. The road and the drain from OpenStreetMap.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, outlined, opening, plaque, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(46);
  const FUENTE = FUENTES([
    `${A('https://mapainteractivocultural.ar/places/detail/19db118b-eb6d-4967-bfee-7291e2461deb', 'Mapa Interactivo Cultural')}, ficha de la capilla, resumida`,
    `año y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:Vista_de_la_facade_de_la_Capilla_Bethel,_Tir_Halen.jpg', 'fotos de Iestaz en Wikimedia Commons')} (CC BY-SA 4.0)`,
    `camino y desagüe: ${A('https://www.openstreetmap.org/way/1263527365', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the chapel: brick, about 18 × 8 m, iron gable roof behind a coped gable ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 8, ALERO = 4.3;
  const { x0, x1, cumbrera } = nave(c, capilla, linea, { largo: 18, ancho: W, alero: ALERO, cumbrera: 6.2, zocalo: 0.9 });
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  const frente = { axis: 'x', at: x1, sign: 1 } as const;
  place(capilla, ab({ w: 1.4, h: 3.0, kind: 'rect', door: true }), frente, 0, 0); // double door with a transom
  for (const u of [-2.5, 2.5]) place(capilla, ab({ w: 1.0, h: 2.3, kind: 'rect' }), frente, u, 1.0);
  place(capilla, plaque(linea), frente, 0, 3.8); // «Capel Bethel Tir Halen»
  place(capilla, plaque(linea), frente, 0, cumbrera - 1.3); // «1901»
  { const l = outlined(new THREE.SphereGeometry(0.13, 8, 6), baseMat, linea); l.position.set(x1 + 0.15, 3.35, 0); capilla.add(l); }
  for (const z of [-W / 2, W / 2]) { // corner pilasters of the front
    const p = outlined(new THREE.BoxGeometry(0.5, ALERO + 0.4, 0.5), wallMat, linea); p.position.set(x1 - 0.1, (ALERO + 0.4) / 2, z); capilla.add(p);
  }
  for (const s of [1, -1]) { // narrow windows between pilasters down each side
    const cara = { axis: 'z', at: s * W / 2, sign: s } as const;
    for (const x of [-7, -4.2, -1.4, 1.4, 4.2, 7]) place(capilla, ab({ w: 0.6, h: 2.0, kind: 'rect' }), cara, s * x, 1.3);
    for (const x of [x0, -5.6, -2.8, 0, 2.8, 5.6]) {
      const p = outlined(new THREE.BoxGeometry(0.35, ALERO, 0.2), wallMat, linea); p.position.set(x, ALERO / 2, s * (W / 2 + 0.08)); capilla.add(p);
    }
  }
  { // the concrete apron in front and along the sides
    const g = new THREE.Shape([new THREE.Vector2(x0 - 1, -W / 2 - 1.5), new THREE.Vector2(x1 + 3, -W / 2 - 1.5), new THREE.Vector2(x1 + 3, W / 2 + 1.5), new THREE.Vector2(x0 - 1, W / 2 + 1.5)]);
    world.add(outlined(new THREE.ShapeGeometry(g).rotateX(-Math.PI / 2).translate(0, 0.02, 0), baseMat, softLine));
  }

  /* ---------- around: the nearest road and a drain (OpenStreetMap) ---------- */
  senda(([[-59.5, 218.5], [-50.6, 205.4], [60.8, 99.0], [140.5, 13.0], [152.4, 0.9]] as Punto[]).map(L), 6, inkLine);
  { const [x, z] = L([40, 125]); const r = rotulo('camino rural', x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[41.4, -116.7], [88.7, -53.8], [137.3, -3.3], [157.7, 13.5], [218.0, 9.2]] as Punto[]).map(L), 2, softLine);
  { const [x, z] = L([95, -60]); const r = rotulo('desagüe', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.6; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Bethel', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.8, 0), pos: V(x1 + 16, 3.5, 9) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Bethel, Tir Halen</h1>
  <dl class="datos"><dt>Fundada</dt><dd>1901, por colonos galeses</dd><dt>Congregación</dt><dd>Protestantes Unidos del Valle</dd>
  <dt>Hoy</dt><dd>conserva su edificio original y sigue siendo un lugar de reunión para la comunidad</dd></dl>
  <p>En el frente se leen «1901» y «Capel Bethel Tir Halen». Está a unos 2,4 km del cementerio de Tir Halen, cerca de 28 de Julio.</p>
  <p class="ph">Ni OpenStreetMap ni otra fuente abierta da su planta: ubicación aproximada (imagen aérea), y medidas y orientación aproximadas, con el frente dibujado hacia el camino más cercano. El frente y el costado vienen de dos fotos.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 2.8, 0), pos: V(x1 + 17, 3.5, 9) },
      costado: { nombre: 'Costado', target: V(0, 2.8, 0), pos: V(10, 7, 42) },
      camino: { nombre: 'Hacia el camino', target: V(25, 0, 0), pos: V(-55, 50, 60) },
      planta: { nombre: 'Planta', ...desdeArriba([40, 0], 230, sur(46)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 2.5, 0), pos: V(35, 20, 35) },
    limites: { x: [-80, 200], z: [-150, 150] }, distancia: [4, 380], enfoque: { d: 20, h: 6 },
    inicio: () => `<div class="kicker">Lugar · Tir Halen, 28 de Julio, Chubut</div><h1>Capilla Bethel</h1>
  <p>Capilla de ladrillo fundada en 1901 por colonos galeses en Tir Halen, cerca de 28 de Julio. Conserva su edificio original y sigue reuniendo a la comunidad.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El frente y el costado vienen de dos fotos de Wikimedia Commons; ubicación aproximada, y medidas y orientación también aproximadas. El camino y el desagüe vienen de OpenStreetMap.</p>
  ${FUENTE}`,
  };
}
