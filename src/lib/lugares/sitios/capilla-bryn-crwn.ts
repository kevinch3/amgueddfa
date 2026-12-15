/**
 * Capilla Bryn Crwn (1899–1900), between Gaiman and Dolavon.
 * Local frame: x = towards the road (calle Ciento Cinco, NE, 43.4° from East), z = 90° to its right; the
 * origin at the OpenStreetMap point (node 2531703636), which has no outline. Shape from two Commons photos
 * (a recent one and one of 1906): size and the side wing approximate, the front drawn towards the road.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, wallMat, outlined, opening, place, senda, arbol, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(43.4);
  const FUENTE = FUENTES([
    `construcción y materiales: nota del punto en ${A('https://www.openstreetmap.org/node/2531703636', 'OpenStreetMap')} (ODbL)`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Bryn_Crwn', 'Bryn Crwn')}» (CC BY-SA 4.0), resumido`,
    `forma: fotos en Wikimedia Commons de ${A('https://commons.wikimedia.org/wiki/File:Capilla_Bryn_Crwn,_Gaiman,_Chubut.jpg', 'Ministerio de Cultura de la Nación')} (CC BY-SA 2.0) y de ${A('https://commons.wikimedia.org/wiki/File:Capilla_Bryn_Crwn.jpg', 'Henry E. Bowman, 1906')} (dominio público)`,
  ]);

  /* ---------- the chapel: brick, iron gable roof, corner piers above the eaves ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 9, ALERO = 4.2;
  const { x0, x1 } = nave(c, capilla, linea, { largo: 14, ancho: W, alero: ALERO, cumbrera: 6.6, zocalo: 0.6 });
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  const frente = { axis: 'x', at: x1, sign: 1 } as const;
  for (const u of [-2.8, 2.8]) place(capilla, ab({ w: 1.1, h: 2.4, kind: 'round' }), frente, u, 1.0);
  place(capilla, ab({ w: 0.6, h: 0.8, kind: 'rect' }), frente, 0, 5.3); // the vent in the gable
  for (const x of [x0, x1]) for (const z of [-W / 2, W / 2]) {
    const p = outlined(new THREE.BoxGeometry(0.7, ALERO + 0.9, 0.7), wallMat, linea); p.position.set(x, (ALERO + 0.9) / 2, z); capilla.add(p);
  }
  for (const s of [1, -1]) for (const x of [-3.6, 0, 3.6]) place(capilla, ab({ w: 1.0, h: 2.3, kind: 'round' }), { axis: 'z', at: s * W / 2, sign: s }, s * x, 1.0);
  { // the gabled porch with its round-arched door
    const po = new THREE.Group(); po.position.x = x1 + 0.8; capilla.add(po);
    const P = nave(c, po, linea, { largo: 1.6, ancho: 3.0, alero: 3.4, cumbrera: 4.8, zocalo: 0.6 });
    place(po, ab({ w: 1.4, h: 2.7, kind: 'round', door: true }), { axis: 'x', at: P.x1, sign: 1 }, 0, 0);
  }
  { // the lower wing at the side (approximate)
    const ala = new THREE.Group(); ala.position.set(x0 + 3.5, 0, W / 2 + 3.5); capilla.add(ala);
    const Q = nave(c, ala, linea, { largo: 7, ancho: 7, alero: 3.2, cumbrera: 4.6, zocalo: 0.6 });
    const f = { axis: 'x', at: Q.x1, sign: 1 } as const;
    place(ala, ab({ w: 1.0, h: 2.3, kind: 'rect', door: true }), f, -1.4, 0);
    place(ala, ab({ w: 1.0, h: 1.6, kind: 'rect' }), f, 1.6, 0.9);
  }

  /* ---------- around: calle Ciento Cinco (OpenStreetMap), illustrative trees ---------- */
  senda(([[147.3, -127.8], [64.7, -40.3], [3.0, 25.0], [-40, 71]] as Punto[]).map(L), 7, inkLine);
  { const [x, z] = L([45, -5]); const r = rotulo('calle Ciento Cinco', x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  for (let i = 0; i < 7; i++) arbol(-22 - (i % 2) * 2, -18 + i * 6, 7 + (i % 3));

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Bryn Crwn', linea, hits: mallas(capilla), vuelo: { target: V(x1, 3, 0), pos: V(x1 + 20, 4, 8) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Bryn Crwn</h1>
  <dl class="datos"><dt>Construida</dt><dd>entre 1899 y 1900</dd><dt>Quiénes</dt><dd>toda la congregación y los vecinos de los alrededores, bajo la dirección de John Davies</dd>
  <dt>Materiales</dt><dd>ladrillo cocido, techo de chapa de cinc a dos aguas</dd>
  <dt>Congregaciones</dt><dd>protestantes independientes y metodistas calvinistas</dd></dl>
  <h2>El lugar</h2>
  <p>Bryn Crwn quiere decir «cerro redondo» o «loma redonda». Es una zona rural entre Gaiman y Dolavon, sobre la ruta provincial 7, donde quedan restos de la parada del ferrocarril en el desvío del km 95. Una foto de diciembre de 1906 muestra el mismo frente que hoy.</p>
  <p class="ph">OpenStreetMap marca solo un punto: las medidas y el ala lateral vienen de las fotos (aproximadas), y el frente se dibujó hacia la calle.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 3, 0), pos: V(x1 + 22, 4, 8) },
      costado: { nombre: 'Costado', target: V(0, 3, 0), pos: V(6, 7, -34) },
      calle: { nombre: 'Desde la calle', target: V(5, 2, 0), pos: V(45, 18, -25) },
      planta: { nombre: 'Planta', ...desdeArriba([8, 0], 140, sur(43.4)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 3, 0), pos: V(35, 22, 35) },
    limites: { x: [-80, 120], z: [-100, 100], y: [0, 6] }, distancia: [4, 260], enfoque: { d: 20, h: 6 },
    inicio: () => `<div class="kicker">Lugar · Bryn Crwn, Chubut</div><h1>Capilla Bryn Crwn</h1>
  <p>Capilla de ladrillo levantada entre 1899 y 1900 por su congregación y los vecinos, entre Gaiman y Dolavon.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El punto, la calle y la nota sobre su construcción vienen de OpenStreetMap; la forma, de dos fotos de Wikimedia Commons, una de 1906. Medidas y orientación aproximadas; los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
