/**
 * Capilla Seion · Bryn Gwyn, on Ruta Provincial 7, about 10 km south of Gaiman.
 * Local frame: x = along the road towards the SE (−45.5° from East), z = towards the road (SW), the origin
 * at OpenStreetMap's point for the chapel (node 2531700112). OpenStreetMap has no outline for it: the
 * size, the long side facing the road, the gable to the NW and the hip to the SE («techo a tres aguas»,
 * OSM note), the openings, the neighbouring two-storey building and the brick fence come from a Commons
 * photo (approximate). The road, the school's plot and the lane come from OpenStreetMap. No cemetery.
 */
import * as THREE from 'three';
import { marco, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, baseMat, outlined, polyline, opening, plaque, place, casita, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(-45.5);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Capilla_Seion', 'Capilla Seion')}» y «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo: Capillas galesas en el valle inferior del río Chubut')}» (CC BY-SA 4.0), resumidos`,
    `ubicación, constructores, materiales, ruta y escuela: ${A('https://www.openstreetmap.org/node/2531700112', 'OpenStreetMap')} (ODbL)`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:Capilla_Seion,_Bryn_Gwyn.JPG', 'foto de Gastón Cuello en Wikimedia Commons')} (CC BY-SA 3.0)`,
  ]);

  /* ---------- the chapel: one long brick nave, gable to the NW and hip to the SE ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  capilla.position.z = -5; // set back from the road; the OSM point sits nearer the road than the building
  const { x0 } = nave(c, capilla, linea, { largo: 18, ancho: 7, alero: 3.4, extremos: ['hastial', 'faldon'], zocalo: 0.6 });
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const frente = { axis: 'z', at: 3.5, sign: 1 } as const, fondo = { axis: 'z', at: -3.5, sign: -1 } as const;
    place(capilla, ab({ w: 1.0, h: 2.2, kind: 'rect', door: true }), frente, -4.5, 0.3);
    for (const x of [-7, -1.8, 0.6, 3.0, 5.4, 7.8]) place(capilla, ab({ w: 0.85, h: 1.5, kind: 'rect' }), frente, x, 1.2);
    for (const x of [-3.2, -2.6]) place(capilla, plaque(linea), frente, x, 2.0); // plaques beside the door
    for (const x of [-6, -2, 2, 6]) place(capilla, ab({ w: 0.85, h: 1.5, kind: 'rect' }), fondo, -x, 1.2);
    const ch = outlined(new THREE.BoxGeometry(0.7, 1.6, 0.7), baseMat, linea); ch.position.set(x0 + 0.9, 4.7, -1.4); capilla.add(ch); // chimney
  }

  /* ---------- the second brick building, the brick fence, the road ---------- */
  const otro = new THREE.Group(), lineaO = c.linea(); world.add(otro);
  const g = casita(otro, lineaO, { x: 24, z: -8, largo: 9, ancho: 6.5, alero: 5.6 });
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, lineaO), f = { axis: 'z', at: 3.25, sign: 1 } as const;
    place(g, ab({ w: 1.0, h: 2.2, kind: 'rect', door: true }), f, -1.5, 0);
    for (const x of [1.8, 3.4]) place(g, ab({ w: 0.8, h: 1.2, kind: 'rect' }), f, x, 0.9);
    for (const x of [-3.2, -1.5, 1.8, 3.4]) place(g, ab({ w: 0.6, h: 0.45, kind: 'rect' }), f, x, 3.9);
  }
  { // the brick fence along the road, with its iron gate (photo)
    const z = 4.2, ladrillo = new THREE.MeshLambertMaterial({ color: 0xc9a58a });
    for (let x = -14; x <= 32; x += 3.5) {
      if (x > 9 && x < 15) continue;
      world.add(outlined(new THREE.BoxGeometry(0.45, 1.6, 0.45).translate(x, 0.8, z), ladrillo, softLine));
      if (x + 3.5 <= 32 && !(x + 3.5 > 9 && x < 15)) world.add(outlined(new THREE.BoxGeometry(3.5, 0.7, 0.25).translate(x + 1.75, 0.35, z), ladrillo, softLine));
    }
    world.add(outlined(new THREE.BoxGeometry(5.6, 1.5, 0.08).translate(12.2, 0.75, z), new THREE.MeshLambertMaterial({ color: 0x3b3b3b }), softLine));
  }
  senda(([[157.3, -173.5], [45.0, -59.6], [8.0, -22.1], [-20.9, 7.3], [-32.6, 19.2], [-104.5, 92.1], [-118.9, 106.8]] as Punto[]).map(L), 8, inkLine);
  { const [x, z] = L([-60, 40]); const r = rotulo('Ruta Provincial 7', x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-223.3, -53.9], [-187.8, -55.8], [-109.5, -36.6], [-55.8, -23.1], [-34.6, -22.4], [8.0, -22.1]] as Punto[]).map(L), 4);
  world.add(polyline(([[-104.5, 92.1], [-186.8, 8.3], [-113.5, -52.1], [-32.6, 19.2]] as Punto[]).map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  { const [x, z] = L([-110, 20]); const r = rotulo('Escuela Provincial N.º 61 (predio)', x, z, 2.2, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  for (const [x, z, h] of [[14, -19, 13], [20, -20, 15], [30, -17, 12], [36, -11, 14], [6, -18, 10]]) arbol(x, z, h); // trees behind, illustrative

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Seion', linea, hits: mallas(capilla), vuelo: { target: V(0, 2, -5), pos: V(-6, 5, 17) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Seion</h1>
  <dl class="datos"><dt>Lugar</dt><dd>Bryn Gwyn, unos 10 km al sur de Gaiman, sobre la ruta 7</dd><dt>Construida</dt><dd>1888–1889 (la primera capilla, que el anexo fecha en 1870, la destruyó un temporal en 1888)</dd>
  <dt>Constructores</dt><dd>Lewis P. Jones y Evan Roberts (OpenStreetMap)</dd><dt>Materiales</dt><dd>ladrillo cocido, techo de chapa y cinc a tres aguas (OpenStreetMap)</dd>
  <dt>Protección</dt><dd>Monumento Histórico Nacional, ley 23.826 (13 de septiembre de 1990)</dd></dl>
  <h2>Historia</h2>
  <p>La levantaron los colonos galeses del valle inferior del Chubut, donde el reverendo William Roberts hizo una labor religiosa y cultural. Hacia 1876–1877 los cultos empezaban en las casas de los vecinos. El primer edificio lo destruyó un temporal en 1888; ese mismo año se empezó la capilla actual, terminada en 1889.</p>
  <p>La Wikipedia la atribuye a los metodistas; el anexo de capillas la anota como Iglesia Protestante Independiente. Junto a ella hay una escuela primaria y una secundaria.</p>
  <p class="ph">El mapa abierto tiene un punto, no la planta: el tamaño, hacia dónde mira y las aberturas se tomaron de una foto (ubicación aproximada).</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'otro', tipo: 'edificio', nombre: 'Edificio de ladrillo de dos plantas', linea: lineaO, hits: mallas(otro), vuelo: { target: V(24, 3, -8), pos: V(30, 6, 13) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Edificio de ladrillo de dos plantas</h1>
  <p>Al lado de la capilla, en la foto, hay otro edificio de ladrillo, de dos plantas. Las fuentes abiertas no dicen qué es.</p>
  <p class="ph">Dibujado a partir de una foto (ubicación aproximada).</p>${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla o el edificio vecino.',
    vistas: {
      ruta: { nombre: 'Desde la ruta', target: V(5, 2.5, -5), pos: V(-4, 6, 26) },
      costado: { nombre: 'Costado', target: V(0, 2, -5), pos: V(-30, 8, 9) },
      planta: { nombre: 'Planta', target: V(5, 0, 0), pos: V(5 + 0.071, 140, 0.07) }, // from above, north up: the camera a hair south of the target
    },
    vistaInicial: 'ruta',
    intro: { target: V(5, 2, 0), pos: V(-30, 30, 60) },
    limites: { x: [-100, 100], z: [-80, 100] }, distancia: [5, 250], enfoque: { d: 22, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Bryn Gwyn, Gaiman, Chubut</div><h1>Capilla Seion</h1>
  <p>Capilla galesa de ladrillo en Bryn Gwyn, a unos 10 km al sur de Gaiman, sobre la ruta provincial 7. La actual se levantó en 1888–1889, después de que un temporal destruyera la primera. Es Monumento Histórico Nacional desde 1990.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla o el edificio vecino. La ubicación, la ruta y el predio de la escuela vienen de OpenStreetMap; la forma de los edificios y el cerco, de una foto de Wikimedia Commons (aproximada). Los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
