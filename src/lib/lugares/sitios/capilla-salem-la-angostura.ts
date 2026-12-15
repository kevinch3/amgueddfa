/**
 * Capilla Salem (1912), La Angostura, west of Gaiman.
 * Local frame: x = towards Avenida Fontana (NW, 134.8° from East), z = 90° to its right (NE); the origin at
 * the OpenStreetMap point (node 2531698047), which has no outline and sits by the avenue. The chapel is
 * drawn a few metres back from the road, its gable towards it: position, size and facing approximate,
 * shape from a Commons photo. The avenue, a road, the canal and the school grounds from OpenStreetMap.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, polyline, opening, plaque, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(134.8);
  const FUENTE = FUENTES([
    `constructores y materiales: nota del punto en ${A('https://www.openstreetmap.org/node/2531698047', 'OpenStreetMap')} (ODbL)`,
    `año y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:Capilla_Salem,_Gaiman,_Chubut.jpg', 'foto del Ministerio de Cultura de la Nación')} en Wikimedia Commons (CC BY-SA 2.0)`,
  ]);

  /* ---------- the chapel: all corrugated zinc sheet, gable towards the road ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  capilla.position.x = -12; world.add(capilla);
  const W = 7, ALERO = 4.0, LARGO = 13;
  const { x0, x1 } = nave(c, capilla, linea, { largo: LARGO, ancho: W, alero: ALERO, cumbrera: 6.1, zocalo: 0.15 });
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  const frente = { axis: 'x', at: x1, sign: 1 } as const;
  place(capilla, ab({ w: 1.1, h: 2.3, kind: 'rect', door: true }), frente, -0.6, 0);
  for (const u of [-2.5, 1.7]) place(capilla, ab({ w: 0.8, h: 1.5, kind: 'rect' }), frente, u, 1.1);
  place(capilla, plaque(linea), frente, -0.6, 3.1);
  for (const s of [1, -1]) for (const x of [-3.8, 0.4, 4.4]) place(capilla, ab({ w: 0.8, h: 1.5, kind: 'rect' }), { axis: 'z', at: s * W / 2, sign: s }, s * x, 1.1);
  { // the corrugation, as a few vertical lines on the long walls
    for (const s of [1, -1]) for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.6) {
      capilla.add(polyline([V(x, 0.2, s * (W / 2 + 0.02)), V(x, ALERO - 0.1, s * (W / 2 + 0.02))], softLine));
    }
  }

  /* ---------- around (OpenStreetMap) ---------- */
  senda(([[-54.3, -48.8], [-53.5, -48.1], [28.4, 33.2]] as Punto[]).map(L), 8, inkLine);
  { const [x, z] = L([0, 6]); const r = rotulo('Avenida Fontana', x + 5, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-54.3, -48.8], [-103.1, 2.1]] as Punto[]).map(L), 6, inkLine);
  { const [x, z] = L([-80, -18]); const r = rotulo('calle Ciento Cuatro', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-110.7, 127.1], [-92.3, 47.3], [-81.7, 1.5], [-53.5, -48.1], [-35.6, -79.6], [-38.3, -92.7], [-131.8, -175.1]] as Punto[]).map(L), 4, softLine);
  { const [x, z] = L([-70, -25]); const r = rotulo('canal comunero La Angostura', x, z - 8, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  const escuela = ([[1.7, 6.4], [57.9, -45.6], [86.3, -21.4], [28.4, 33.2], [1.7, 6.4]] as Punto[]).map(L);
  world.add(polyline(escuela.map(([x, z]) => V(x, 0.05, z)), softLine));
  { const [x, z] = L([44, -6]); const r = rotulo('Escuela Provincial N° 130', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }

  /* ---------- what can be touched, and its texts ---------- */
  const fx = x1 - 12;
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Salem', linea, hits: mallas(capilla), vuelo: { target: V(fx, 2.5, 0), pos: V(fx + 17, 3.5, 7) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Salem</h1>
  <dl class="datos"><dt>Edificada</dt><dd>1912</dd><dt>Constructor</dt><dd>Derfel Roberts, ayudado por James Rowland y su hijo Ioan</dd>
  <dt>Materiales</dt><dd>chapa de cinc por fuera; pisos, paredes y cielorrasos de madera por dentro</dd>
  <dt>Congregación</dt><dd>protestante independiente</dd></dl>
  <p>Según la nota de OpenStreetMap, es la única capilla del valle hecha toda de chapa de cinc. En el frente, sobre la puerta, un cartel dice «Salem».</p>
  <p class="ph">OpenStreetMap marca solo un punto junto a la avenida: ubicación, medidas y orientación aproximadas, con el hastial hacia la avenida. La forma sigue una foto de 2017.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(fx, 2.5, 0), pos: V(fx + 17, 3.5, 7) },
      costado: { nombre: 'Costado', target: V(-12, 2.5, 0), pos: V(-4, 5, 26) },
      entorno: { nombre: 'La escuela y el canal', target: V(-20, 0, -10), pos: V(70, 70, 60) },
      planta: { nombre: 'Planta', ...desdeArriba([-20, -10], 210, sur(134.8)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(-12, 2.5, 0), pos: V(20, 18, 28) },
    limites: { x: [-150, 150], z: [-150, 150] }, distancia: [4, 300], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · La Angostura, Chubut</div><h1>Capilla Salem</h1>
  <p>Capilla rural de 1912 en La Angostura, al oeste de Gaiman, hecha toda de chapa de cinc.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El punto, la avenida, el canal y la escuela vienen de OpenStreetMap; la forma, de una foto de Wikimedia Commons. Ubicación, medidas y orientación aproximadas.</p>
  ${FUENTE}`,
  };
}
