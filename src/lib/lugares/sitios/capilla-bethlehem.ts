/**
 * Capilla Bethlehem, Treorky, between Trelew and Gaiman.
 * Local frame: x = towards the Treorky road (SE, -46.7° from East), z = 90° to its right (SW); the origin at
 * the OpenStreetMap point (node 5944326685), which has no outline. Shape from visitors' photos viewed for
 * reference only (no open photo exists): a small brick chapel whose front ends in a stepped parapet, with
 * two doors and a tall window between them, and a lower wing at one side. Size and facing approximate.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, opening, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c), wallMat = D.mat(0xe3ab97), oscuro = D.mat(0x8a6557), junta = new THREE.LineBasicMaterial({ color: 0xba8573 }), mats = { muro: wallMat, techo: D.mat(D.CHAPA), zocaloMat: D.mat(0xd79c88) };
  const L = marco(-46.7);
  const FUENTE = FUENTES([
    `año (1896) y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `construcción (1908), escuela y estación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Treorky', 'Treorky')}» (CC BY-SA 4.0), resumido`,
    `ubicación y camino: ${A('https://www.openstreetmap.org/node/5944326685', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the chapel: brick, a low roof hidden behind the stepped front ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 7, ALERO = 3.6, TOPE = 6.3;
  const { x1 } = nave(c, capilla, linea, { largo: 11, ancho: W, alero: ALERO, cumbrera: 5.2, zocalo: 0.4, vuelo: 0, ...mats });
  { // the stepped parapet of the front: five steps a side up to a short flat top
    const n = 5, top = 0.6, dx = (W / 2 - top) / n, dy = (TOPE - ALERO) / n;
    const lado: [number, number][] = [];
    for (let i = 0; i < n; i++) { const u = W / 2 - i * dx, y = ALERO + (i + 1) * dy; lado.push([u, y], [u - dx, y]); }
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0);
    for (const [u, y] of lado) sh.lineTo(u, y);
    for (const [u, y] of [...lado].reverse()) sh.lineTo(-u, y);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x1, 0, 0);
    capilla.add(outlined(g, wallMat, linea));
  }
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  const frente = { axis: 'x', at: x1 + 0.35, sign: 1 } as const;
  for (const u of [-2.1, 2.1]) { D.panel(capilla, frente, u, 1.0, 0.05, 2.2, oscuro, linea, 0, 2); capilla.add(outlined(new THREE.BoxGeometry(0.06, 0.1, 0.3).translate(x1 + 0.4, 1.75, u * 0.45), D.mat(0x55595a), linea)); } // two dark timber doors; a small vent beside each
  D.panel(capilla, frente, 0, 0.7, 1.4, 1.9, D.mat(0xa9bcc6), linea, 3, 4); // the tall window between them, behind its white grille
  capilla.add(outlined(new THREE.BoxGeometry(0.05, 0.22, 0.34).translate(x1 + 0.38, 3.75, 0), c.wallMat, linea)); capilla.add(outlined(new THREE.BoxGeometry(0.05, 0.3, 0.6).translate(x1 + 0.38, 2.6, 1.6), D.mat(0xcfd0cc), linea)); // the plaques
  D.hiladas(capilla, frente, -W / 2 + 0.3, W / 2, 0.3, ALERO + 0.4, 170, junta, 3, [[-2.1, 1.2, 0, 2.4], [2.1, 1.2, 0, 2.4], [0, 0.9, 1.3, 3.9]]);
  for (const s of [1, -1] as const) {
    const cara = { axis: 'z', at: (s * W) / 2, sign: s } as const;
    for (const x of [-3, 0, 3]) D.panel(capilla, cara, x, 0.5, 1.3, 1.7, D.mat(0xa9bcc6), linea, 2, 3); // narrow barred windows down each side
    D.hiladas(capilla, cara, -5.3, 5.5, 0.5, ALERO - 0.1, 130, junta, 5 + s, [[-3, 0.6, 1.3, 3], [0, 0.6, 1.3, 3], [3, 0.6, 1.3, 3]]);
  }
  { // the lower wing at one side, with its own door
    const ala = new THREE.Group(); ala.position.set(x1 - 3.0, 0, -(W / 2 + 2.2)); capilla.add(ala);
    const Q = nave(c, ala, linea, { largo: 5.4, ancho: 4.4, alero: 2.9, cumbrera: 4.0, zocalo: 0.4, ...mats });
    D.panel(ala, { axis: 'x', at: Q.x1, sign: 1 }, 0, 0.9, 0.05, 2.1, D.mat(0xcf7a70), linea, 0, 2); // its red door
  }

  /* ---------- around: the Treorky road (OpenStreetMap), illustrative trees ---------- */
  senda(([[179.5, 104.3], [84.3, 14.8], [-120.0, -177.9]] as Punto[]).map(L), 7, inkLine);
  { const [x, z] = L([10, -50]); const r = rotulo('camino Treorky', x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, -16, x1 + 16, -18, 16, D.plano(0xece7dc), 0.04); // the gravel forecourt
  D.paño(predio, -8, x1 + 0.35, 3.5, 12, D.plano(D.CESPED), 0.06);
  D.paño(predio, x1 + 0.35, x1 + 2.3, -3.6, 3.6, D.plano(0xe6c3ae), 0.12); predio.add(outlined(new THREE.BoxGeometry(2.1, 0.12, 7.4).translate(x1 + 1.4, 0.05, 0), D.mat(0xe2dfd6), softLine)); // the tiled step before the doors
  for (const [x, z, r] of [[x1 + 1.0, 4.4, 0.8], [x1 + 0.9, -4.3, 0.6], [x1 + 2.9, 1.2, 0.45]]) D.mata(predio, x, z, r);
  for (let i = 0; i < 7; i++) D.copa(predio, -13 - (i % 2) * 2.5, -15 + i * 5, 1.2 + (i % 3) * 0.15, 0xbfd0b1); // tamarisks behind
  for (const [x, z] of [[2, 13], [9, 14.5], [-5, 13.5], [x1 + 3, -13]]) D.copa(predio, x, z, 1.3, 0xbfd0b1);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Bethlehem', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.6, -1), pos: V(x1 + 18, 3.5, -6) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Bethlehem</h1>
  <dl class="datos"><dt>Año</dt><dd>1896 según el anexo de capillas; el artículo de Treorky dice que se construyó en 1908</dd>
  <dt>Congregación</dt><dd>metodista calvinista</dd><dt>Cerca</dt><dd>la Escuela Provincial N° 55 y, antes, la estación km 81 del Ferrocarril Central del Chubut</dd></dl>
  <p>Capilla chica de ladrillo. El frente termina en un parapeto escalonado que esconde el techo, con dos puertas y una ventana alta entre ellas; a un costado tiene un ala más baja con su propia puerta.</p>
  <p class="ph">Las fuentes abiertas no dicen si 1896 y 1908 son la congregación y el edificio actual. OpenStreetMap marca solo un punto: medidas y orientación aproximadas, con el frente hacia el camino; la forma, de fotos de visitantes. Los árboles son ilustrativos.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 2.6, -1), pos: V(x1 + 18, 3.5, -6) },
      costado: { nombre: 'Costado', target: V(0, 2.5, 0), pos: V(8, 5, 24) },
      camino: { nombre: 'Hacia el camino', target: V(22, 0, 0), pos: V(-40, 40, 45) },
      planta: { nombre: 'Planta', ...desdeArriba([20, 0], 170, sur(-46.7)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 2.5, 0), pos: V(28, 18, -26) },
    limites: { x: [-120, 160], z: [-150, 150] }, distancia: [4, 300], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Treorky, Chubut</div><h1>Capilla Bethlehem</h1>
  <p>Capilla rural de ladrillo en Treorky, entre Trelew y Gaiman, con su frente de parapeto escalonado.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El punto y el camino vienen de OpenStreetMap; la forma, de fotos de visitantes (no hay una foto abierta). Medidas y orientación aproximadas; los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
