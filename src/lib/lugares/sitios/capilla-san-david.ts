/**
 * Capilla San David (1917), the Anglican chapel of the valley, in the Maesteg area near Dolavon.
 * Local frame: x = along the OpenStreetMap outline (way 442750463, an 11 × 6.7 m quad, 170.1° from East),
 * towards the end drawn with the tower; z = 90° to its right; the origin at the outline's centre.
 * Split into nave, chancel, side porch and bell tower from a Commons photo (approximate); which end
 * carries the tower is taken from the photo, not from a mapped source. The ditch is from OpenStreetMap.
 */
import * as THREE from 'three';
import { marco, type Punto, desdeArriba, sur } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, softLine, outlined, polyline, opening, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c), wallMat = D.mat(0xecc6ba), roofMat = D.mat(0xd9aaa6), piedra = D.mat(D.PIEDRA), gris = D.mat(0xcfd3d3), junta = new THREE.LineBasicMaterial({ color: 0xc79a8d }); // pink brick, rust-red iron
  const mats = { muro: wallMat, techo: roofMat, zocaloMat: piedra, zocalo: 0.25 };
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
  const N = nave(c, nv, linea, { largo: 8, ancho: 6.5, alero: 4.0, cumbrera: 6.6, ...mats });
  D.costillas(nv, N.x0, N.x1, 6.5, 4.0, 6.6, 0.3, 0.5);
  for (const s of [1, -1] as const) { D.hiladas(nv, { axis: 'z', at: s * 3.25, sign: s }, N.x0 + 0.2, N.x1, 0.4, 3.9, 110, junta, 4 + s, [[-1.2, 0.9, 1.3, 3.2], [1.4, 0.9, 1.3, 3.2]]); nv.add(outlined(new THREE.CylinderGeometry(0.05, 0.05, 3.9, 6).translate(N.x0 + 0.15, 1.95, s * 3.42), gris, linea)); }
  for (const x of [N.x0, N.x1]) for (const s of [-1, 1]) nv.add(outlined(new THREE.BoxGeometry(0.45, 0.5, 0.45).translate(x, 4.2, s * 3.3), wallMat, linea)); // the kneelers of the gable copings
  for (const s of [1, -1]) for (const x of [-1.2, 1.4]) place(nv, ab({ w: 0.7, h: 1.9, kind: 'pointed' }), { axis: 'z', at: s * 3.25, sign: s }, s * x, 1.3);
    const pr = new THREE.Group(); pr.position.x = -4; capilla.add(pr);
  const P = nave(c, pr, linea, { largo: 3, ancho: 4.6, alero: 3.4, cumbrera: 5.2, ...mats });
  D.costillas(pr, P.x0, P.x1, 4.6, 3.4, 5.2, 0.3, 0.5);
  D.hiladas(pr, { axis: 'x', at: P.x0, sign: -1 }, -2.1, 2.3, 0.4, 5.0, 70, junta, 6, [[0, 2.2, 1.2, 3.2]], (u) => 3.4 + 1.8 * (1 - Math.abs(u) / 2.3));
  for (const u of [-0.8, 0, 0.8]) place(pr, ab({ w: 0.4, h: 1.9, kind: 'pointed' }), { axis: 'x', at: P.x0, sign: -1 }, u, 1.2); // three lancets

  /* ---------- the side porch with its pointed arch ---------- */
  const po = new THREE.Group(); po.position.set(4.2, 0, 3.25 + 1.0); po.rotation.y = -Math.PI / 2; capilla.add(po); // its own x points to +z
  const Po = nave(c, po, linea, { largo: 2, ancho: 2.3, alero: 2.4, cumbrera: 3.9, ...mats });
  place(po, ab({ w: 1.2, h: 2.5, kind: 'pointed', door: true }), { axis: 'x', at: Po.x1, sign: 1 }, 0, 0);

  /* ---------- the bell tower: the only one in the valley ---------- */
  const tr = new THREE.Group(); tr.position.set(1.5 + N.x1 + 0.2, 0, 0); capilla.add(tr); // centred on the end gable, as in the photo
  const T = 1.8, HT = 9.2;
  { const b = outlined(new THREE.BoxGeometry(T, HT, T), wallMat, linea); b.position.y = HT / 2; tr.add(b); }
  { const cono = outlined(new THREE.ConeGeometry(T * 0.66, 3.0, 4).rotateY(Math.PI / 4), wallMat, linea); cono.position.y = HT + 1.5; tr.add(cono); } // the spire, of brick too
  tr.add(outlined(new THREE.BoxGeometry(T + 0.2, 0.16, T + 0.2).translate(0, HT, 0), wallMat, linea)); tr.add(outlined(new THREE.BoxGeometry(T + 0.14, 0.12, T + 0.14).translate(0, HT - 3.2, 0), wallMat, linea)); // its string courses
  tr.add(polyline([V(0, HT + 3.0, 0), V(0, HT + 3.9, 0)], linea));
  tr.add(polyline([V(0, HT + 3.6, -0.3), V(0, HT + 3.6, 0.3)], linea));
  for (const [axis, s] of [['x', 1], ['z', 1], ['z', -1]] as const) place(tr, ab({ w: 0.5, h: 1.2, kind: 'pointed' }), { axis, at: s * T / 2, sign: s }, 0, HT - 2.2);

  /* ---------- around: the irrigation ditch (OpenStreetMap), illustrative willows and poplars ---------- */
  senda(([[-99.4, -102.7], [-78.6, -74.7], [-36.9, -54.8], [7.0, -51.8], [40, -50]] as Punto[]).map(L), 2, softLine);
  { const [x, z] = L([-30, -60]); const r = rotulo('acequia', x, z, 2.2, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, -16, 18, -9, 14, D.plano(D.CESPED), 0.04); D.paño(predio, -16, 18, 7.5, 14, D.plano(0xece4d6), 0.07); // grass round the chapel, bare earth before it
  for (let i = 0; i < 9; i++) D.copa(predio, -9 + i * 2.9, -11 - (i % 2) * 1.5, 1.25 + (i % 3) * 0.12, 0xdfe5c4, 2.3); // the poplars behind
  for (const [x, z, k] of [[-13, 2, 1.6], [-14, 9, 1.5], [14, -7, 1.3]]) D.copa(predio, x, z, k, 0xc3dba0, 1.1); // willows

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
  <p class="ph">La planta viene de OpenStreetMap; la división en nave, presbiterio, porche y torre, y las alturas, de una foto (aproximadas), lo mismo que el ladrillo rosado, el techo de chapa rojiza y la aguja de ladrillo de la torre.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      costado: { nombre: 'Costado', target: V(0.5, 4, 0), pos: V(-3, 7, 36) },
      torre: { nombre: 'La torre', target: V(3, 5, 0), pos: V(30, 8, 20) },
      conjunto: { nombre: 'Conjunto', target: V(0, 2, -10), pos: V(-35, 28, 40) },
      planta: { nombre: 'Planta', ...desdeArriba([0, -10], 140, sur(170.1)) },
    },
    vistaInicial: 'costado',
    intro: { target: V(0, 3, 0), pos: V(-25, 20, 35) },
    limites: { x: [-80, 80], z: [-80, 80], y: [0, 8] }, distancia: [4, 220], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Maesteg, Chubut</div><h1>Capilla San David</h1>
  <p>La capilla anglicana del valle, cerca de Dolavon: de ladrillo, terminada en 1917, y la única con campanario en torre. La campana vino de Gales.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. La planta y la acequia vienen de OpenStreetMap; la forma y los colores, de una foto de Wikimedia Commons (aproximados). Los álamos y los sauces son ilustrativos.</p>
  ${FUENTE}`,
  };
}
