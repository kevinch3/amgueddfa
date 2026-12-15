/**
 * Capilla Ebenezer (1894; renewed building 2014), rural Ebenezer, about 5 km from Dolavon.
 * Local frame: x = towards the nearest mapped road (SE, -45.3° from East), z = 90° to its right (SW); the
 * origin at our approximate position (Mapa Interactivo Cultural, checked against aerial imagery). No outline
 * and no open photo of the building: size and facing approximate. Drawn from photos (approximate): a long,
 * low brick building on a stone footing under a grey iron roof, a chimney on each gable; on the long front
 * two green doors, a slit window and two sash windows in green frames; three slit windows on the back; one
 * window in a gable; a concrete walk along the front. The gravel road beside it is from OpenStreetMap.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, outlined, senda, rotulo, mallas, objeto, FUENTES } = c;
  const D = detalles(c);
  const L = marco(-45.3);
  const FUENTE = FUENTES([
    `historia: Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}» (CC BY-SA 4.0), resumido`,
    `ubicación aproximada: ${A('https://mapainteractivocultural.ar/places/detail/cdd85ea4-bd2f-4a7a-8c02-92b1c445d247', 'Mapa Interactivo Cultural')}, cotejada con imagen aérea`,
    `caminos: OpenStreetMap, ${A('https://www.openstreetmap.org/way/260225756', 'el de la capilla')} y ${A('https://www.openstreetmap.org/way/332771905', 'el que lo cruza')} (ODbL)`,
  ]);

  /* ---------- the chapel: long and low, brick on a stone footing, a grey iron roof (photos; approximate) ---------- */
  const CZ = 34, W = 7, LARGO = 20, AL = 3.0, CU = 4.3; // about 24 m back from the road, which runs along x at z ≈ 61
  const capilla = new THREE.Group(), linea = c.linea();
  capilla.position.set(0, 0, CZ); capilla.rotation.y = Math.PI / 2; world.add(capilla); // its length across to the road; which way it really faces is not known
  const ladrillo = D.mat(0xe3c99b), gris = D.mat(D.CHAPA), verde = D.mat(0x8fb08a), verdeL = new THREE.LineBasicMaterial({ color: 0x4f7a52 }), vidrio = D.mat(0xa9bcc6), junta = new THREE.LineBasicMaterial({ color: 0xbfa272 });
  const { x0, x1 } = nave(c, capilla, linea, { largo: LARGO, ancho: W, alero: AL, cumbrera: CU, zocalo: 0.35, muro: ladrillo, techo: gris, zocaloMat: D.mat(D.PIEDRA), vuelo: 0.2 });
  D.costillas(capilla, x0 + 0.3, x1 - 0.3, W, AL, CU, 0.2, 0.5);
  for (const x of [x0 + 0.2, x1 - 0.2]) { // each gable stands a little above the roof and carries a chimney
    for (const s of [-1, 1]) { const a = V(x, AL - 0.02, s * (W / 2 + 0.1)), b = V(x, CU + 0.1, 0), m = outlined(new THREE.BoxGeometry(0.4, 0.14, a.distanceTo(b)), ladrillo, linea); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); capilla.add(m); }
    capilla.add(outlined(new THREE.BoxGeometry(0.55, 0.9, 0.8).translate(x, CU + 0.4, 0), ladrillo, linea));
  }
  const frente = { axis: 'z', at: W / 2, sign: 1 } as const, fondo = { axis: 'z', at: -W / 2, sign: -1 } as const;
  const dintel = (u: number, w: number, y: number) => capilla.add(outlined(new THREE.BoxGeometry(w + 0.5, 0.12, 0.1).translate(u, y, W / 2 + 0.08), verde, verdeL)); // the green board over each opening
  // the long front, left to right: a door with a light over it, a slit window, a wider door, two sash windows
  D.panel(capilla, frente, -8.2, 0.9, 0.2, 2.1, verde, verdeL, 0, 1); D.panel(capilla, frente, -8.2, 0.9, 2.35, 0.4, vidrio, verdeL, 1, 0); dintel(-8.2, 0.9, 2.85);
  D.panel(capilla, frente, -3.6, 0.3, 1.0, 1.9, vidrio, verdeL, 0, 0);
  D.panel(capilla, frente, -1.4, 1.1, 0.2, 2.1, verde, verdeL, 1, 0); D.panel(capilla, frente, -1.4, 1.1, 2.35, 0.3, vidrio, verdeL, 0, 0); dintel(-1.4, 1.1, 2.75);
  for (const u of [3.0, 7.6]) { D.panel(capilla, frente, u, 1.3, 1.0, 1.8, vidrio, verdeL, 1, 3); dintel(u, 1.3, 2.9); capilla.add(outlined(new THREE.BoxGeometry(1.6, 0.1, 0.14).translate(u, 0.96, W / 2 + 0.1), verde, verdeL)); }
  for (const x of [8.3, 6.3, 3.0]) D.panel(capilla, fondo, x, 0.3, 1.0, 1.9, vidrio, linea, 0, 0); // three slit windows on the back
  D.panel(capilla, { axis: 'x', at: x1, sign: 1 }, -1.0, 1.2, 1.0, 1.8, vidrio, verdeL, 1, 2); // the window in the far gable
  D.hiladas(capilla, frente, x0 + 0.3, x1, 0.5, AL - 0.1, 240, junta, 5, [[-8.2, 1, 0, 3], [-3.6, 0.4, 1, 2.9], [-1.4, 1.2, 0, 2.9], [3, 1.4, 0.9, 3], [7.6, 1.4, 0.9, 3]]);
  D.hiladas(capilla, fondo, x0 + 0.3, x1, 0.5, AL - 0.1, 240, junta, 9, [[8.3, 0.4, 1, 2.9], [6.3, 0.4, 1, 2.9], [3, 0.4, 1, 2.9]]);
  for (const [cara, hueco] of [[{ axis: 'x', at: x1, sign: 1 }, [[-1.0, 1.3, 1, 2.8]]], [{ axis: 'x', at: x0, sign: -1 }, []]] as const) D.hiladas(capilla, cara, -W / 2 + 0.3, W / 2, 0.5, CU, 110, junta, 12, hueco as unknown as [number, number, number, number][], (u) => AL + (CU - AL) * (1 - Math.abs(u) / (W / 2)));

  /* ---------- round it: the concrete walk along the front, gravel, and steppe scrub (illustrative) ---------- */
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, -14, 16, CZ - 16, CZ + 16, D.plano(0xece7dc), 0.04);
  D.paño(predio, W / 2, W / 2 + 1.4, CZ - LARGO / 2 - 1, CZ + LARGO / 2 + 1, D.plano(0xe2dfd6), 0.08);
  { let q = 29; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let k = 0; k < 90; k++) { const x = -60 + al() * 120, z = -25 + al() * 110; if ((x > -15 && x < 17 && Math.abs(z - CZ) < 17) || Math.abs(z - 61) < 6) continue; D.mata(predio, x, z, 0.4 + al() * 0.7, k % 3 ? 0xd9d2ab : 0xbfc9a3); } }

  /* ---------- the roads (OpenStreetMap) ---------- */
  senda([[-484, 55], [104.6, 60.3], [149, 61.8], [608.5, 66.2]], 7, inkLine);
  { const r = rotulo('camino de ripio', -45, 68, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[60.9, -149.4], [30.7, -116.8], [-96.4, -242.6]] as Punto[]).map(L), 6, inkLine);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Ebenezer', linea, hits: mallas(capilla), vuelo: { target: V(0, 2, CZ), pos: V(36, 6, CZ + 9) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Ebenezer</h1>
  <dl class="datos"><dt>Construida</dt><dd>1894</dd><dt>Nombre</dt><dd>«Hasta aquí nos ayudó Jehová»</dd>
  <dt>Terreno</dt><dd>41 áreas y 25 centiáreas de la chacra 326, donadas por William Williams, «Drygist», farmacéutico</dd>
  <dt>Congregación</dt><dd>protestante independiente</dd><dt>Edificio actual</dt><dd>totalmente renovado, inaugurado el 21 de abril de 2014</dd></dl>
  <h2>El edificio</h2>
  <p>Largo y bajo, de ladrillo a la vista sobre un cimiento de piedra, con techo de chapa gris a dos aguas y una chimenea en cada hastial. En el frente largo hay dos puertas verdes, una ventana angosta y dos ventanas de guillotina con marcos y dinteles verdes; una vereda de hormigón lo recorre. El fondo tiene tres ventanas angostas, y uno de los hastiales, una ventana.</p>
  <p class="ph">Ubicación, medidas y orientación aproximadas: ni OpenStreetMap ni una foto abierta muestran el edificio. Se dibujó a partir de fotos; hacia dónde mira el frente no se sabe.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(0, 1.8, CZ), pos: V(36, 6, CZ + 9) },
      fondo: { nombre: 'Fondo', target: V(0, 1.8, CZ), pos: V(-33, 6, CZ - 14) },
      entorno: { nombre: 'Desde lo alto', target: V(0, 0, CZ), pos: V(55, 50, CZ + 60) },
      planta: { nombre: 'Planta', ...desdeArriba([0, CZ], 200, sur(-45.3)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 2.5, CZ), pos: V(40, 25, CZ + 40) },
    limites: { x: [-120, 220], z: [-160, 260] }, distancia: [4, 520], enfoque: { d: 22, h: 7 },
    inicio: () => `<div class="kicker">Lugar · Ebenezer, cerca de Dolavon</div><h1>Capilla Ebenezer</h1>
  <p>Construida en 1894 en la zona rural de Ebenezer, a unos 5 km de Dolavon camino a 28 de Julio, en un terreno donado. Su edificio, totalmente renovado, se inauguró en 2014.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. No hay una foto abierta del edificio: se dibujó a partir de fotos (ladrillo, cimiento de piedra, techo de chapa, chimeneas, puertas y ventanas verdes), en una ubicación aproximada y con una orientación supuesta. Los caminos vienen de OpenStreetMap; las matas son ilustrativas.</p>
  ${FUENTE}`,
  };
}
