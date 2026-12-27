/**
 * Capilla Glan Alaw (1887), the smallest chapel of the valley, on the Ruta 7 side of the Glan Alaw farms.
 * Local frame: x = towards Ruta Provincial 7 (NW, 133.9° from East), z = 90° to its right; the origin at the
 * OpenStreetMap point (node 13205494001), which has no outline. The facing is approximate (front towards the
 * road). No cemetery.
 *
 * Proportion check, on the one open photo (Luaguf, Commons, «GLAN ALAW», CC BY-SA 4.0), which is frontal.
 * Yardstick: the front's width, 5 m in Wikipedia's article on Dolavon (2.88 px/cm at full size). Two things
 * in the photo agree with it: the door handle then stands 1.05 m up, and a brick course is 7.4 cm.
 * Reading ±0.03 m. Metres above the ground:
 *
 *   front        5.0 wide · white plinth to 0.69 · eave 2.90 · brick apex 4.54 · roof 4.82 · finial 5.05
 *   door         1.06 × 2.28, boarded, flat-headed, under a blind pointed arch that rises to 3.25
 *   windows      0.66 wide, sill 0.78, head 2.28, under blind pointed arches to 2.84 · centres 1.43 either side
 *   also         a plaque in the door's arch at 2.5 · a lamp hanging at 2.9 · a lantern under each eave corner
 *
 * Not measured: the length (10 m, Wikipedia alone: no outline, no side photo), the side windows (three a side,
 * drawn like the front's but without the arch, so that there are eight in all as Wikipedia counts) and the back. Illustrative:
 * the willows, the scrub, the fence behind, the brick apron.
 */
import * as THREE from 'three';
import { marco, type Punto, desdeArriba, sur } from '../geo';
import { nave } from '../capilla';
import type { Contexto, Cara } from '../motor-escena';
import { piezas, Taller } from '../piezas';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, polyline, senda, rotulo, mallas, objeto, FUENTES } = c;
  const L = marco(133.9);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}», apartado de capillas (CC BY-SA 4.0), resumido`,
    `año y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `ubicación y ruta: ${A('https://www.openstreetmap.org/node/13205494001', 'OpenStreetMap')} (ODbL)`,
    `forma y proporciones del frente: ${A('https://commons.wikimedia.org/wiki/File:GLAN_ALAW.jpg', 'foto de Luaguf en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  /* ---------- the chapel: brick on a white plinth, an iron gable roof with painted bargeboards ---------- */
  const P = piezas(c), capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const ANCHO = 5, LARGO = 10, ALERO = 2.9, CUMBRERA = 4.6, ZOCALO = 0.69;
  const celeste = P.lam(0xc9d6dc), revoque = P.lam(0xcf9c86), oscuro = P.lam(0xd9a68e);
  const { x1 } = nave(c, capilla, linea, { largo: LARGO, ancho: ANCHO, alero: ALERO, cumbrera: CUMBRERA, zocalo: ZOCALO, muro: P.M.ladrillo, zocaloMat: P.M.blanco, techo: P.lam(P.PAL.chapa), vuelo: 0.1 });
  P.techo(capilla, linea, { x0: -LARGO / 2, x1: LARGO / 2, ancho: ANCHO, alero: ALERO, cumbrera: CUMBRERA, vuelo: 0.16 });
  for (const s of [1, -1] as const) {
    P.piel(capilla, { axis: 'x', at: s * x1, sign: s }, [[-ANCHO / 2, ZOCALO], [ANCHO / 2, ZOCALO], [ANCHO / 2, ALERO], [0, CUMBRERA - 0.06], [-ANCHO / 2, ALERO]]);
    P.piel(capilla, { axis: 'z', at: (s * ANCHO) / 2, sign: s }, [[-LARGO / 2, ZOCALO], [LARGO / 2, ZOCALO], [LARGO / 2, ALERO], [-LARGO / 2, ALERO]]);
  }
  capilla.add(outlined(new THREE.BoxGeometry(0.07, 0.6, 0.07).translate(x1 + 0.16, CUMBRERA + 0.25, 0), celeste, linea)); // the finial
  {
    /** A blind pointed arch over a flat-headed opening `w` wide: a rendered field inside a ring of brick. Its foot at y = 0. */
    const ciego = (w: number) => P.una(`ciego${w}`, (t: Taller) => {
      const arco = (ancho: number) => { const r = ancho, pts: THREE.Vector2[] = []; for (let k = 0; k <= 8; k++) { const a = Math.PI - (k / 8) * (Math.PI / 3); pts.push(new THREE.Vector2(ancho / 2 + r * Math.cos(a), r * Math.sin(a))); } for (let k = 1; k <= 8; k++) { const a = Math.PI / 3 - (k / 8) * (Math.PI / 3); pts.push(new THREE.Vector2(-ancho / 2 + r * Math.cos(a), r * Math.sin(a))); } return pts; };
      const dentro = arco(w), fuera = arco(w + 0.26);
      t.solido(new THREE.ShapeGeometry(new THREE.Shape(dentro)).translate(0, 0, 0.03), revoque);
      t.solido(new THREE.ExtrudeGeometry(new THREE.Shape([...fuera, ...dentro.slice().reverse()]), { depth: 0.05, bevelEnabled: false }), oscuro, inkLine);
    });
    const en = (p: ReturnType<typeof ciego>, cara: Cara, u: number, y: number) => P.enCara(capilla, P.poner(capilla, p, 0, 0, 0, 0, 1, linea), cara, u, y);
    const frente: Cara = { axis: 'x', at: x1, sign: 1 }, ventana = P.ventana({ w: 0.66, h: 1.5, arco: 'recto', guarda: 'no' });
    en(P.puerta({ w: 1.06, h: 2.2, arco: 'recto', color: celeste, tablas: true }), frente, 0, 0.08);
    en(ciego(1.08), frente, 0, 2.3);
    for (const u of [-1.43, 1.43]) { en(ventana, frente, u, 0.78); en(ciego(0.68), frente, u, 2.3); }
    { const pl = outlined(new THREE.BoxGeometry(0.34, 0.2, 0.03), P.lam(0x6d6a60), linea); P.enCara(capilla, pl, frente, 0, 2.5, 0.05); } // the plaque
    capilla.add(polyline([V(x1 + 0.1, 3.2, 0), V(x1 + 0.1, 3.02, 0)], inkLine), outlined(new THREE.BoxGeometry(0.09, 0.14, 0.09).translate(x1 + 0.1, 2.95, 0), P.M.hierro, linea)); // the lamp in the arch
    for (const s of [1, -1]) capilla.add(outlined(new THREE.BoxGeometry(0.08, 0.14, 0.08).translate(x1 + 0.08, ALERO - 0.42, s * (ANCHO / 2 + 0.06)), P.M.hierro, linea)); // a lantern under each eave corner
    for (const s of [1, -1] as const) { // six more windows, three a side: one door and eight windows in all
      const cara: Cara = { axis: 'z', at: (s * ANCHO) / 2, sign: s };
      for (const x of [-3, 0, 3]) en(ventana, cara, s * x, 0.78); // flat-headed: a pointed arch would not fit under the eave
    }
  }

  /* ---------- around: Ruta 7 (OpenStreetMap), a track to it; the rest is illustrative ---------- */
  senda(([[52.8, 130.1], [-247.2, -158.0]] as Punto[]).map(L), 8, inkLine);
  { const [x, z] = L([-60, 15]); const r = rotulo('ruta provincial 7', x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  P.camino(world, [[x1 + 1.4, 0], [20, 0.6], [38, -0.4], [56, 0]], 2.6);
  { // a brick apron round the walls
    const m = new THREE.Mesh(new THREE.PlaneGeometry(LARGO + 1.8, ANCHO + 1.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xeedccf, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.position.y = 0.03; world.add(m);
    world.add(polyline([V(-5.9, 0.04, -3.4), V(5.9, 0.04, -3.4), V(5.9, 0.04, 3.4), V(-5.9, 0.04, 3.4), V(-5.9, 0.04, -3.4)], softLine));
  }
  { // a wire fence behind and beside, on wooden posts
    const cerco: [number, number][] = [[14, -11], [-13, -11], [-13, 12]], palo = P.lam(P.PAL.tronco);
    for (let k = 0; k + 1 < cerco.length; k++) {
      const [ax, az] = cerco[k], [bx, bz] = cerco[k + 1], n = Math.round(Math.hypot(bx - ax, bz - az) / 3);
      for (const y of [0.4, 0.75, 1.1]) world.add(polyline([V(ax, y, az), V(bx, y, bz)], softLine));
      for (let j = 0; j <= n; j++) world.add(outlined(new THREE.BoxGeometry(0.1, 1.25, 0.1).translate(ax + ((bx - ax) * j) / n, 0.62, az + ((bz - az) * j) / n), palo, softLine));
    }
  }
  for (const [k, [x, z, h]] of ([[-4, -17, 5.5], [4, -19, 6.5], [-11, -16, 5], [-19, 3, 5], [-18, -9, 6], [11, -17, 4.5]] as [number, number, number][]).entries()) P.poner(world, P.sauce(k), x, 0, z, k * 1.3, h / 7);
  for (let k = 0; k < 26; k++) { const a = k * 2.4, r = 9 + ((k * 7) % 13); const x = Math.cos(a) * r - 2, z = Math.sin(a) * r * 0.9; if (Math.abs(z) < 2.2 && x > 0) continue; P.poner(world, k % 4 ? P.pasto(k) : P.mata(k), x, 0, z, k, k % 4 ? 2.2 : 0.8); }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Glan Alaw', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.2, 0), pos: V(x1 + 13, 3, 4) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Glan Alaw</h1>
  <dl class="datos"><dt>Inaugurada</dt><dd>15 de mayo de 1887</dd><dt>Congregación</dt><dd>metodista calvinista (la mayoría de sus organizadores)</dd>
  <dt>Medidas</dt><dd>5 m de frente, 10 de largo y 5 de alto: la capilla más chica del valle</dd>
  <dt>Materiales</dt><dd>ladrillo cocido sobre un zócalo blanco, techo de chapa a dos aguas; una puerta y ocho ventanas, bajo arcos ojivales ciegos</dd></dl>
  <h2>Historia</h2>
  <p>El nombre quiere decir «orillas del Alaw», un río de Gales, y recuerda a Owen Jones, que donó el terreno y venía de Glan Alaw. Los vecinos pusieron el dinero, los materiales y el trabajo, y la capilla se inauguró el 15 de mayo de 1887.</p>
  ${FUENTE}`,
  });

  return {
    eje: 133.9, ambiente: { zona: 'valle' },
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { target: V(x1, 2.3, 0), pos: V(x1 + 13, 2.6, 3.2) },
      conjunto: { target: V(0, 1.5, 0), pos: V(24, 13, 19) },
      planta: desdeArriba([26, 0], 170, sur(133.9)),
    },
    intro: { target: V(0, 2, 0), pos: V(35, 20, 30) },
    limites: { x: [-60, 90], z: [-80, 80] }, distancia: [4, 220], enfoque: { d: 14, h: 4 },
    inicio: () => `<div class="kicker">Lugar · Glan Alaw, Chubut</div><h1>Capilla Glan Alaw</h1>
  <p>La capilla más chica del valle: de ladrillo, 5 por 10 metros, con techo a dos aguas. La levantaron los vecinos de Glan Alaw y se inauguró en 1887.</p>
  ${FUENTE}`,
  };
}
