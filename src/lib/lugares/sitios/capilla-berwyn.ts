/**
 * Capilla Berwyn (1881), Rawson, the colony's first town.
 * Local frame: x = towards calle Uriburu (West), z = 90° to its right (North); the origin at the OpenStreetMap
 * point (node 4758901421), which has no outline. The volume follows a photo of 1895 (public domain): a
 * small chapel with a gable front; its look today (whitewashed walls, green iron roof, green door, frames
 * and grilles, the mast, the painted wall beside it) is drawn from recent photos. Size and facing
 * approximate. Streets and the river from OpenStreetMap.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import terreno from '../terrenos/capilla-berwyn.json';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c);
  const L = marco(180);
  const FUENTE = FUENTES([
    `año y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `ubicación, calles y río: ${A('https://www.openstreetmap.org/node/4758901421', 'OpenStreetMap')} (ODbL)`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:Capel_Berwyn,_Rawson_(1895).jpg', 'foto de 1895')} y ${A('https://commons.wikimedia.org/wiki/File:Capel_Berwin,_Rawson.jpg', 'otra foto antigua')} en Wikimedia Commons (dominio público, autores desconocidos)`,
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
  ]);

  /* ---------- the chapel: about 9 × 7 m, whitewashed, a green iron gable roof ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 7, AL = 3.1, CU = 4.7, blanco = D.mat(0xf7f5ef), verde = D.mat(0x7fb49a), verdeL = new THREE.LineBasicMaterial({ color: 0x3f7f66 }), vidrio = D.mat(0xa9bcc6);
  const { x0, x1 } = nave(c, capilla, linea, { largo: 9, ancho: W, alero: AL, cumbrera: CU, zocalo: 0.3, muro: blanco, techo: verde });
  D.costillas(capilla, x0, x1, W, AL, CU);
  const frente = { axis: 'x', at: x1, sign: 1 } as const;
  D.panel(capilla, frente, 0, 1.3, 0.1, 2.3, verde, verdeL, 7, 2); // the double door behind its green grille
  for (const u of [-2.2, 2.2]) { D.panel(capilla, frente, u, 0.8, 1.0, 1.4, vidrio, verdeL, 1, 2); D.panel(capilla, frente, u, 0.28, 3.05, 0.22, D.mat(0x55595a), linea); } // a window each side, a small vent above
  for (const s of [1, -1] as const) for (const x of [-2, 2]) D.panel(capilla, { axis: 'z', at: (s * W) / 2, sign: s }, x, 0.7, 1.0, 1.4, vidrio, verdeL, 1, 2);

  /* ---------- in front: the mast, the painted wall, shrubs and a tree (photos; approximate) ---------- */
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, x0 - 6, x1 + 9, -10, 10, D.plano(D.CESPED), 0.04);
  D.paño(predio, x1, x1 + 9, -0.9, 0.9, D.plano(D.RIPIO), 0.08); // the path to the door
  predio.add(outlined(new THREE.CylinderGeometry(0.06, 0.08, 6.5, 6).translate(x1 + 2.2, 3.25, 2.4), D.mat(0x6fa3a8), softLine)); // the flag mast
  predio.add(outlined(new THREE.BoxGeometry(6.5, 2.3, 0.2).translate(x1 + 1.5, 1.15, -W / 2 - 1.6), D.mat(0xa9c8e2), softLine)); // the wall painted with the sea and a ship
  for (const [x, z, r] of [[x1 + 1.2, -2.2, 0.8], [x1 + 1.6, 3.4, 0.6], [x1 + 3.5, -2.8, 0.55]]) D.mata(predio, x, z, r);
  D.copa(predio, x1 + 5, 7.5, 0.7); D.copa(predio, x0 - 2, -7, 0.8);

  /* ---------- around: the block's streets and the river (OpenStreetMap) ---------- */
  const calles: [string, Punto[], Punto | null][] = [
    ['calle Uriburu', [[29.7, 75.7], [-25.7, 22.2], [-27.2, -36.6]], [-34, 5]],
    ['calle Alejandro Maíz', [[-27.2, -36.6], [31.0, -93.8]], [12, -62]],
    ['calle Manuel Quintana', [[31.0, -93.8], [101.3, -21.3], [108.5, -1.3], [115.8, 16.0], [149.5, 50.3]], [80, -40]],
    ['calle Roberto Jones', [[-20.1, 125.1], [29.7, 75.7], [108.5, -1.3], [116.0, -8.9]], [72, 42]],
    ['calle Antonio Echave', [[-136.0, 77.5], [-83.8, 61.1], [-59.8, 25.9], [-49.4, 7.8], [-49.4, -17.7]], null],
    ['', [[-27.2, -36.6], [-49.4, -17.7]], null], ['', [[-25.7, 22.2], [-49.4, -2.1]], null],
  ];
  for (const [nombre, en, et] of calles) {
    senda(en.map(L), 8, inkLine);
    if (et) { const [x, z] = L(et); const r = rotulo(nombre, x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  }
  senda(([[-154.7, 28.4], [-124.4, 24.1], [-110.5, 11.8], [-103.8, -2.2], [-102.2, -18.5], [-106.1, -61.6]] as Punto[]).map(L), 14, softLine);
  { const [x, z] = L([-118, -25]); const r = rotulo('río Chubut', x, z, 3.2, true); r.position.y = 0.4; r.material.opacity = 0.7; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Berwyn', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.2, 0), pos: V(x1 + 15, 3.5, 7) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Berwyn</h1>
  <dl class="datos"><dt>Construida</dt><dd>1881</dd><dt>Congregación</dt><dd>metodista calvinista</dd><dt>Lugar</dt><dd>Rawson, la primera población de la colonia</dd></dl>
  <h2>Cómo era</h2>
  <p>Una foto de 1895 la muestra como una capilla chica de ladrillo, sola en el campo pedregoso: frente de hastial con la puerta al centro y dos ventanas, y dos ventanas por costado. Otra foto antigua, sin fecha, la muestra con puerta y ventanas en arco y un pilar de piedra en la entrada.</p>
  <h2>Cómo es hoy</h2>
  <p>Conserva el mismo volumen, con los muros blanqueados y el techo de chapa pintado de verde. La puerta de dos hojas del frente tiene una reja verde, igual que los marcos de las ventanas; delante hay un mástil y, a un costado, un muro pintado con el mar y un velero.</p>
  <p class="ph">El volumen sigue la foto de 1895; los colores, la reja, el mástil, el muro pintado y las plantas, fotos recientes (aproximados). OpenStreetMap marca solo un punto (y la etiqueta como católica, lo que no coincide con el anexo de capillas): medidas y orientación aproximadas, con el frente hacia la calle Uriburu.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 2.2, 0), pos: V(x1 + 15, 3.5, 7) },
      costado: { nombre: 'Costado', target: V(0, 2, 0), pos: V(6, 5, 22) },
      manzana: { nombre: 'La manzana', target: V(-30, 0, 0), pos: V(70, 70, 80) },
      planta: { nombre: 'Planta', ...desdeArriba([-30, 0], 170, sur(180)) },
    },
    vistaInicial: 'frente',
    relieve: { datos: terreno, eje: 180, lado: 900, curvas: 1, sinVista: true },
    intro: { target: V(0, 2, 0), pos: V(30, 18, 28) },
    limites: { x: [-150, 160], z: [-160, 140] }, distancia: [4, 320], enfoque: { d: 16, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Rawson, Chubut</div><h1>Capilla Berwyn</h1>
  <p>Capilla galesa de Rawson, la primera población de la colonia, construida en 1881. La vista la muestra como está hoy: blanca, con techo y aberturas verdes.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El volumen sigue una foto de 1895 de Wikimedia Commons; los colores y lo que la rodea, fotos recientes; el punto, las calles y el río vienen de OpenStreetMap. El terreno sale de datos abiertos de relieve, con una curva de nivel por metro: la capilla está en la loma, sobre el río. Medidas y orientación aproximadas.</p>
  ${FUENTE}`,
  };
}
