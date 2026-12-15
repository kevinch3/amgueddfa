/**
 * Capilla San David (1917), the Anglican chapel of the valley, in the Maesteg area near Dolavon.
 * Local frame: x = along the OpenStreetMap outline (way 442750463, an 11 × 6.7 m quad, 170.1° from East),
 * towards the end drawn with the tower; z = 90° to its right; the origin at the outline's centre.
 * Split into nave, chancel, side porch and bell tower from a Commons photo (approximate); which end
 * carries the tower is taken from the photo, not from a mapped source. The ditch is from OpenStreetMap.
 */
import * as THREE from 'three';
import { marco, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, softLine, wallMat, roofMat, outlined, polyline, opening, place, senda, arbol, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(170.1);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}», apartado de capillas (CC BY-SA 4.0), resumido`,
    `planta y acequia: ${A('https://www.openstreetmap.org/way/442750463', 'OpenStreetMap')} (ODbL)`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:SAN_DAVID.jpg', 'foto de Luaguf en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);

  /* ---------- the nave (8 × 6.5 m) and the lower chancel (3 × 4.6 m): brick, iron gable roofs ---------- */
  const nv = new THREE.Group(); nv.position.x = 1.5; capilla.add(nv);
  const N = nave(c, nv, linea, { largo: 8, ancho: 6.5, alero: 4.0, cumbrera: 6.6 });
  for (const s of [1, -1]) for (const x of [-1.2, 1.4]) place(nv, ab({ w: 0.7, h: 1.9, kind: 'pointed' }), { axis: 'z', at: s * 3.25, sign: s }, s * x, 1.3);
    const pr = new THREE.Group(); pr.position.x = -4; capilla.add(pr);
  const P = nave(c, pr, linea, { largo: 3, ancho: 4.6, alero: 3.4, cumbrera: 5.2 });
  for (const u of [-0.8, 0, 0.8]) place(pr, ab({ w: 0.4, h: 1.9, kind: 'pointed' }), { axis: 'x', at: P.x0, sign: -1 }, u, 1.2); // three lancets

  /* ---------- the side porch with its pointed arch ---------- */
  const po = new THREE.Group(); po.position.set(4.2, 0, 3.25 + 1.0); po.rotation.y = -Math.PI / 2; capilla.add(po); // its own x points to +z
  const Po = nave(c, po, linea, { largo: 2, ancho: 2.3, alero: 2.4, cumbrera: 3.9 });
  place(po, ab({ w: 1.2, h: 2.5, kind: 'pointed', door: true }), { axis: 'x', at: Po.x1, sign: 1 }, 0, 0);

  /* ---------- the bell tower: the only one in the valley ---------- */
  const tr = new THREE.Group(); tr.position.set(1.5 + N.x1 + 0.2, 0, 0); capilla.add(tr); // centred on the end gable, as in the photo
  const T = 1.8, HT = 9.2;
  { const b = outlined(new THREE.BoxGeometry(T, HT, T), wallMat, linea); b.position.y = HT / 2; tr.add(b); }
  { const cono = outlined(new THREE.ConeGeometry(T * 0.72, 2.4, 4).rotateY(Math.PI / 4), roofMat, linea); cono.position.y = HT + 1.2; tr.add(cono); }
  tr.add(polyline([V(0, HT + 2.4, 0), V(0, HT + 3.3, 0)], linea));
  tr.add(polyline([V(0, HT + 3.0, -0.3), V(0, HT + 3.0, 0.3)], linea));
  for (const [axis, s] of [['x', 1], ['z', 1], ['z', -1]] as const) place(tr, ab({ w: 0.5, h: 1.2, kind: 'pointed' }), { axis, at: s * T / 2, sign: s }, 0, HT - 2.2);

  /* ---------- around: the irrigation ditch (OpenStreetMap), illustrative willows and poplars ---------- */
  senda(([[-99.4, -102.7], [-78.6, -74.7], [-36.9, -54.8], [7.0, -51.8], [40, -50]] as Punto[]).map(L), 2, softLine);
  { const [x, z] = L([-30, -60]); const r = rotulo('acequia', x, z, 2.2, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  for (let i = 0; i < 8; i++) arbol(-10 + i * 2.8, -10 - (i % 2) * 1.5, 12 + (i % 3));
  for (const [x, z, h] of [[-11, 4, 8], [-12, 9, 9], [12, -6, 10]]) arbol(x, z, h);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla San David', linea, hits: mallas(capilla), vuelo: { target: V(0.5, 4, 0), pos: V(-3, 7, 34) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla San David</h1>
  <dl class="datos"><dt>Terminada</dt><dd>1917</dd><dt>Iglesia</dt><dd>anglicana</dd>
  <dt>Construcción</dt><dd>el albañil Edward Lewis, de Gaiman, y el carpintero William Williams</dd>
  <dt>Campanario</dt><dd>el único en torre del valle; la campana vino de Gales y tiene unos 400 años</dd></dl>
  <h2>Historia</h2>
  <p>La diseñó la esposa del reverendo David Williams, de la iglesia anglicana San Marcos de Trelew. Reemplazó a una primera iglesia de adobe y chapa, demolida en 1914, y se terminó en 1917.</p>
  <p>Después de 1950 se fue deteriorando y casi no se usó. Se reparó con donaciones de la Argentina y de Gales y con la colaboración de la Municipalidad de Dolavon, y se reinauguró en 1989.</p>
  <p class="ph">La planta viene de OpenStreetMap; la división en nave, presbiterio, porche y torre, y las alturas, de una foto (aproximadas).</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      costado: { nombre: 'Costado', target: V(0.5, 4, 0), pos: V(-3, 7, 36) },
      torre: { nombre: 'La torre', target: V(3, 5, 0), pos: V(30, 8, 20) },
      conjunto: { nombre: 'Conjunto', target: V(0, 2, -10), pos: V(-35, 28, 40) },
      planta: { nombre: 'Planta', target: V(0, 0, -10), pos: V(-0.017, 140, -0.099) }, // from above, north up: the camera a hair south of the target
    },
    vistaInicial: 'costado',
    intro: { target: V(0, 3, 0), pos: V(-25, 20, 35) },
    limites: { x: [-80, 80], z: [-80, 80], y: [0, 8] }, distancia: [4, 220], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Maesteg, Chubut</div><h1>Capilla San David</h1>
  <p>La capilla anglicana del valle, cerca de Dolavon: de ladrillo, terminada en 1917, y la única con campanario en torre. La campana vino de Gales.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. La planta y la acequia vienen de OpenStreetMap; la forma, de una foto de Wikimedia Commons (aproximada). Los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
