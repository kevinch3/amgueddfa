/**
 * Capilla Bethesda (1904), between Gaiman and Dolavon.
 * Local frame: x = towards the nearest road (SW, 224.2° from East), z = 90° to its right; the origin at the
 * OpenStreetMap point (node 6017575985), which has no outline. Shape from a Commons photo: a brick nave
 * with pilasters, an iron gable roof and a white plinth, a lower block at the back and a small house
 * beside it; the entry porch is from the Wikipedia article on Dolavon. Size and facing approximate.
 */
import * as THREE from 'three';
import { marco, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, wallMat, baseMat, outlined, opening, place, casita, senda, arbol, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(224.2);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}», apartado de capillas (CC BY-SA 4.0), resumido`,
    `congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `ubicación y caminos: ${A('https://www.openstreetmap.org/node/6017575985', 'OpenStreetMap')} (ODbL)`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:BETHESDA.jpg', 'foto de Luaguf en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  /* ---------- the chapel: brick nave (about 15 × 7.5 m), iron gable roof, white plinth ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const ALERO = 3.6, W = 7.5;
  const { x0, x1 } = nave(c, capilla, linea, { largo: 15, ancho: W, alero: ALERO, cumbrera: 5.6, zocalo: 0.8 });
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  for (const s of [1, -1]) { // three long sash windows a side, between brick pilasters
    const cara = { axis: 'z', at: s * W / 2, sign: s } as const;
    for (const x of [-4.5, 0, 4.5]) place(capilla, ab({ w: 0.8, h: 2.0, kind: 'pointed' }), cara, s * x, 1.0);
    for (const x of [x0, -2.25, 2.25, x1]) {
      const p = outlined(new THREE.BoxGeometry(0.4, ALERO, 0.25), wallMat, linea); p.position.set(x, ALERO / 2, s * (W / 2 + 0.1)); capilla.add(p);
    }
  }
  { // the back gable: two windows and a small round vent
    const atras = { axis: 'x', at: x0, sign: -1 } as const;
    for (const u of [-1.4, 1.4]) place(capilla, ab({ w: 0.8, h: 2.0, kind: 'pointed' }), atras, u, 1.0);
    place(capilla, ab({ w: 0.5, h: 0.5, kind: 'circle' }), atras, 0, 4.2);
  }
  { // the entry porch at the front (the article; not in the photo)
    const porche = new THREE.Group(); porche.position.x = x1 + 1.0; capilla.add(porche);
    const p = nave(c, porche, linea, { largo: 2, ancho: 2.6, alero: 2.6, cumbrera: 3.5, zocalo: 0.8 });
    place(porche, ab({ w: 1.0, h: 2.2, kind: 'pointed', door: true }), { axis: 'x', at: p.x1, sign: 1 }, 0, 0);
  }
  { // the lower block at the back
    const anexo = new THREE.Group(); anexo.position.set(x0 - 2.5, 0, -0.8); capilla.add(anexo);
    nave(c, anexo, linea, { largo: 5, ancho: 5.5, alero: 2.9, cumbrera: 4.0, zocalo: 0.8 });
    const ch = outlined(new THREE.BoxGeometry(0.5, 1.2, 0.5), baseMat, linea); ch.position.set(1.8, 4.0, 1.5); anexo.add(ch);
  }
  const lineaC = c.linea();
  const casa = casita(world, lineaC, { x: x0 - 11, z: -1.5, largo: 7, ancho: 5, alero: 2.7 }); // the small house beside it

  /* ---------- around: roads from OpenStreetMap, illustrative poplars ---------- */
  senda(([[65.3, -136.7], [-153.5, 88.4]] as Punto[]).map(L), 6, inkLine);
  senda(([[65.3, -136.7], [-39.7, -222.2], [-86.6, -231.9]] as Punto[]).map(L), 4, inkLine);
  { const [x, z] = L([-40, -15]); const r = rotulo('camino rural', x, z, 2.5, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  for (let i = 0; i < 9; i++) arbol(x0 - 4 + i * 2.6, -9 - (i % 2), 12 + (i % 3)); // a row of poplars behind
  for (const [x, z, h] of [[x0 - 16, 6, 8], [x1 + 6, -8, 9]]) arbol(x, z, h);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Bethesda', linea, hits: mallas(capilla), vuelo: { target: V(0, 2.5, 0), pos: V(-14, 6, 22) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Bethesda</h1>
  <dl class="datos"><dt>Nombre</dt><dd>«casa de misericordia»</dd><dt>Construida</dt><dd>1904 (la primera capilla, de 1895, era de adobe)</dd>
  <dt>Congregación</dt><dd>protestante independiente, en su origen</dd>
  <dt>Materiales</dt><dd>ladrillo cocido, techo de chapa de cinc a dos aguas; pisos y ventanas de guillotina de madera</dd></dl>
  <h2>Historia</h2>
  <p>En 1895 se empezó una primera capilla, después llamada «Capilla Vieja», en la chacra 260: un edificio chico de adobe, con techo de juncos y barro y piso de tierra; los bancos eran troncos labrados con hachuela y el púlpito, una mesita. Más tarde se demolió, y en 1904 se levantó la actual en la chacra 259, de Griffiths Pugh.</p>
  <p>Tiene un pequeño porche de entrada al frente. El porche sale del artículo; el resto de la forma, de una foto (aproximada). La ubicación del edificio y su orientación también son aproximadas: OpenStreetMap marca solo un punto.</p>
  ${FOTOS(2)}${FUENTE}`,
  });
  objeto({
    id: 'casa', tipo: 'edificio', nombre: 'Casa vecina', linea: lineaC, hits: mallas(casa), vuelo: { target: V(x0 - 11, 2, -1.5), pos: V(x0 - 11, 6, 18) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Casa vecina</h1>
  <p>Una casa de ladrillo con techo de chapa, al lado de la capilla, como se ve en la foto. Las fuentes abiertas no dicen qué es.</p>${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla o la casa vecina.',
    vistas: {
      costado: { nombre: 'Costado', target: V(-2, 2.5, 0), pos: V(-14, 8, 36) },
      frente: { nombre: 'Frente', target: V(x1, 2.5, 0), pos: V(x1 + 18, 4, 5) },
      conjunto: { nombre: 'Conjunto', target: V(-6, 2, 0), pos: V(30, 25, 45) },
      planta: { nombre: 'Planta', target: V(18, 0, 0), pos: V(18 - 0.07, 150, 0.072) }, // from above, north up: the camera a hair south of the target
    },
    vistaInicial: 'costado',
    intro: { target: V(-4, 2, 0), pos: V(25, 22, 40) },
    limites: { x: [-80, 80], z: [-80, 80] }, distancia: [4, 220], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Bethesda, Chubut</div><h1>Capilla Bethesda</h1>
  <p>Capilla de ladrillo de 1904, entre Gaiman y Dolavon, con techo de chapa a dos aguas. Reemplazó a una primera capilla de adobe empezada en 1895.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla o la casa vecina. El punto y los caminos vienen de OpenStreetMap; la forma, de una foto de Wikimedia Commons, y el porche, de Wikipedia. Medidas y orientación son aproximadas; los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
