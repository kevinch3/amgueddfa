/**
 * Capilla Glan Alaw (1887), the smallest chapel of the valley, on the Ruta 7 side of the Glan Alaw farms.
 * Local frame: x = towards Ruta Provincial 7 (NW, 133.9° from East), z = 90° to its right; the origin at the
 * OpenStreetMap point (node 13205494001), which has no outline. Size (5 × 10 m, 5 m high, one door and
 * eight windows) from the Wikipedia article on Dolavon; the front from a Commons photo; the facing is
 * approximate (front towards the road). No cemetery.
 */
import * as THREE from 'three';
import { marco, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, baseMat, outlined, opening, plaque, place, senda, arbol, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(133.9);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}», apartado de capillas (CC BY-SA 4.0), resumido`,
    `año y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `ubicación y ruta: ${A('https://www.openstreetmap.org/node/13205494001', 'OpenStreetMap')} (ODbL)`,
    `forma del frente: ${A('https://commons.wikimedia.org/wiki/File:GLAN_ALAW.jpg', 'foto de Luaguf en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  /* ---------- the chapel: 10 × 5 m, 5 m to the ridge, brick on a white plinth, iron gable roof ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const { x1 } = nave(c, capilla, linea, { largo: 10, ancho: 5, alero: 3.3, cumbrera: 5, zocalo: 0.75 });
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const frente = { axis: 'x', at: x1, sign: 1 } as const;
    place(capilla, ab({ w: 0.95, h: 2.9, kind: 'pointed', door: true }), frente, 0, 0); // the door under a pointed arch
    for (const u of [-1.5, 1.5]) place(capilla, ab({ w: 0.75, h: 1.9, kind: 'pointed' }), frente, u, 0.75);
    place(capilla, plaque(linea), frente, 0, 2.45);
    const lampara = outlined(new THREE.SphereGeometry(0.1, 8, 6), baseMat, linea); lampara.position.set(x1 + 0.12, 2.8, 0); capilla.add(lampara);
    for (const s of [1, -1]) { // six more windows, three a side: one door and eight windows in all
      const cara = { axis: 'z', at: s * 2.5, sign: s } as const;
      for (const x of [-3, 0, 3]) place(capilla, ab({ w: 0.75, h: 1.9, kind: 'pointed' }), cara, s * x, 0.75);
    }
  }

  /* ---------- around: Ruta 7 (OpenStreetMap), a path to it, illustrative trees ---------- */
  senda(([[52.8, 130.1], [-247.2, -158.0]] as Punto[]).map(L), 8, inkLine);
  { const [x, z] = L([-60, 15]); const r = rotulo('ruta provincial 7', x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda([[x1 + 0.5, 0], [56, 0]], 2.5, inkLine);
  for (const [x, z, h] of [[-4, -9, 9], [1, -10.5, 11], [-9, -6, 8], [-10, 4, 7], [-7, -13, 8]]) arbol(x, z, h);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Glan Alaw', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.2, 0), pos: V(x1 + 13, 3, 4) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Glan Alaw</h1>
  <dl class="datos"><dt>Inaugurada</dt><dd>15 de mayo de 1887</dd><dt>Congregación</dt><dd>metodista calvinista (la mayoría de sus organizadores)</dd>
  <dt>Medidas</dt><dd>5 m de frente, 10 de largo y 5 de alto: la capilla más chica del valle</dd>
  <dt>Materiales</dt><dd>ladrillo cocido, techo a dos aguas; una puerta y ocho ventanas</dd></dl>
  <h2>Historia</h2>
  <p>El nombre quiere decir «orillas del Alaw», un río de Gales, y recuerda a Owen Jones, que donó el terreno y venía de Glan Alaw. Los vecinos pusieron el dinero, los materiales y el trabajo, y la capilla se inauguró el 15 de mayo de 1887.</p>
  <p class="ph">OpenStreetMap marca solo un punto: las medidas vienen del artículo, el frente de una foto y la orientación es aproximada (ubicación aproximada del edificio).</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 2.3, 0), pos: V(x1 + 14, 3, 4) },
      costado: { nombre: 'Costado', target: V(0, 2, 0), pos: V(9, 6, 20) },
      ruta: { nombre: 'Desde la ruta', target: V(0, 2, 0), pos: V(70, 14, 25) },
      planta: { nombre: 'Planta', target: V(26, 0, 0), pos: V(26 - 0.072, 170, -0.069) }, // from above, north up: the camera a hair south of the target
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 2, 0), pos: V(35, 20, 30) },
    limites: { x: [-60, 90], z: [-80, 80] }, distancia: [4, 220], enfoque: { d: 14, h: 4 },
    inicio: () => `<div class="kicker">Lugar · Glan Alaw, Chubut</div><h1>Capilla Glan Alaw</h1>
  <p>La capilla más chica del valle: de ladrillo, 5 por 10 metros, con techo a dos aguas. La levantaron los vecinos de Glan Alaw y se inauguró en 1887.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El punto y la ruta vienen de OpenStreetMap; las medidas, de Wikipedia; el frente, de una foto de Wikimedia Commons. La orientación es aproximada y los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
