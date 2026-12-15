/**
 * Capilla Bethel, Tir Halen (1901), near 28 de Julio, about 2.4 km from the Tir Halen cemetery.
 * Local frame: x = towards the nearest mapped road (NE, 46° from East), z = 90° to its right; the origin at
 * the approximate position in our data (a building seen on aerial imagery). OpenStreetMap has no outline or
 * point: size and facing are approximate, the front drawn towards that road. The front and the side from
 * two Commons photos. The road and the drain from OpenStreetMap.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, outlined, opening, plaque, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(46);
  const D = detalles(c), ladrillo = D.mat(0xe6a98c), ladrilloB = D.mat(0xdb9c80), blanco = D.mat(0xf7f5ef), junta = new THREE.LineBasicMaterial({ color: 0xbd8266 });
  const FUENTE = FUENTES([
    `${A('https://mapainteractivocultural.ar/places/detail/19db118b-eb6d-4967-bfee-7291e2461deb', 'Mapa Interactivo Cultural')}, ficha de la capilla, resumida`,
    `año y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:Vista_de_la_facade_de_la_Capilla_Bethel,_Tir_Halen.jpg', 'fotos de Iestaz en Wikimedia Commons')} (CC BY-SA 4.0)`,
    `camino y desagüe: ${A('https://www.openstreetmap.org/way/1263527365', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the chapel: brick, about 18 × 8 m, iron gable roof behind a coped gable ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 8, ALERO = 4.3;
  const { x0, x1, cumbrera } = nave(c, capilla, linea, { largo: 18, ancho: W, alero: ALERO, cumbrera: 6.2, zocalo: 0.9, muro: ladrillo, techo: D.mat(D.CHAPA), zocaloMat: ladrilloB });
  D.costillas(capilla, x0, x1 - 0.4, W, ALERO, cumbrera, 0.3, 0.6);
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  const frente = { axis: 'x', at: x1, sign: 1 } as const;
  place(capilla, ab({ w: 1.4, h: 3.0, kind: 'rect', door: true }), frente, 0, 0); // double door with a transom
  for (const u of [-2.5, 2.5]) place(capilla, ab({ w: 1.0, h: 2.3, kind: 'rect' }), frente, u, 1.0);
  { // the white boards: the name over the door, the year in the gable
    const tabla = (lineas: string[], w: number, y: number) => {
      const cv = document.createElement('canvas'); cv.width = 384; cv.height = 70 * lineas.length + 30; const k = cv.getContext('2d')!;
      k.fillStyle = '#f7f5ef'; k.fillRect(0, 0, cv.width, cv.height); k.strokeStyle = '#22282b'; k.lineWidth = 5; k.strokeRect(4, 4, cv.width - 8, cv.height - 8);
      k.fillStyle = '#22282b'; k.textAlign = 'center'; k.font = '700 60px system-ui,sans-serif'; lineas.forEach((t, i) => k.fillText(t, 192, 72 + i * 70, 350));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * cv.height) / cv.width), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); m.position.set(x1 + 0.1, y, 0); m.rotation.y = Math.PI / 2; capilla.add(m);
    };
    tabla(['CAPEL BETHEL', 'TIR HALEN'], 1.9, 3.75); tabla(['1901'], 0.8, cumbrera - 1.0);
  }
  for (const u of [-2.5, 2.5]) D.panel(capilla, frente, u, 1.0, 1.0, 2.3, blanco, linea, 1, 0); // the white shutters, closed
  D.panel(capilla, frente, 0, 1.4, 0.05, 2.5, blanco, linea, 1, 1); // the white double door, its transom above
  // the front gable stands above the roof: a stepped brick coping, and a capped pier at each corner
  for (const s of [-1, 1]) {
    const a = V(x1 + 0.05, ALERO - 0.05, s * (W / 2 + 0.25)), b = V(x1 + 0.05, cumbrera + 0.08, 0);
    const g = new THREE.BoxGeometry(0.5, 0.22, a.distanceTo(b)); const m = outlined(g, ladrilloB, linea); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); capilla.add(m);
    capilla.add(outlined(new THREE.BoxGeometry(0.75, 0.5, 0.75).translate(x1 - 0.1, ALERO + 0.65, s * (W / 2)), ladrilloB, linea));
    capilla.add(outlined(new THREE.CylinderGeometry(0.06, 0.06, ALERO, 6).translate(x1 - 0.7, ALERO / 2, s * (W / 2 + 0.22)), D.mat(0xd9d9d4), linea)); // downpipes behind the corner piers
  }
  capilla.add(outlined(new THREE.BoxGeometry(0.12, 0.14, W + 0.4).translate(x1 + 0.06, ALERO + 0.15, 0), ladrilloB, linea)); // the cornice under the gable
  D.hiladas(capilla, frente, -W / 2 + 0.4, W / 2, 0.2, cumbrera, 230, junta, 3, [[0, 2.1, 0, 4.3], [-2.5, 1.2, 0.9, 3.4], [2.5, 1.2, 0.9, 3.4], [0, 1.0, cumbrera - 1.4, cumbrera - 0.6]], (u) => ALERO + (cumbrera - ALERO) * (1 - Math.abs(u) / (W / 2)));
  for (const s of [1, -1] as const) D.hiladas(capilla, { axis: 'z', at: (s * W) / 2, sign: s }, x0 + 0.3, x1, 0.2, ALERO - 0.1, 200, junta, 7 + s, ([-7, -4.2, -1.4, 1.4, 4.2, 7] as number[]).map((x) => [x, 0.7, 1.3, 3.3] as [number, number, number, number]));
  { const l = outlined(new THREE.SphereGeometry(0.13, 8, 6), baseMat, linea); l.position.set(x1 + 0.15, 3.35, 0); capilla.add(l); }
  for (const z of [-W / 2, W / 2]) { // corner pilasters of the front
    const p = outlined(new THREE.BoxGeometry(0.5, ALERO + 0.4, 0.5), ladrilloB, linea); p.position.set(x1 - 0.1, (ALERO + 0.4) / 2, z); capilla.add(p);
  }
  for (const s of [1, -1]) { // narrow windows between pilasters down each side
    const cara = { axis: 'z', at: s * W / 2, sign: s } as const;
    for (const x of [-7, -4.2, -1.4, 1.4, 4.2, 7]) place(capilla, ab({ w: 0.6, h: 2.0, kind: 'rect' }), cara, s * x, 1.3);
    for (const x of [x0, -5.6, -2.8, 0, 2.8, 5.6]) {
      const p = outlined(new THREE.BoxGeometry(0.35, ALERO, 0.2), ladrilloB, linea); p.position.set(x, ALERO / 2, s * (W / 2 + 0.08)); capilla.add(p);
    }
  }
  { // the concrete apron in front and along the sides
    const g = new THREE.Shape([new THREE.Vector2(x0 - 1, -W / 2 - 1.5), new THREE.Vector2(x1 + 3, -W / 2 - 1.5), new THREE.Vector2(x1 + 3, W / 2 + 1.5), new THREE.Vector2(x0 - 1, W / 2 + 1.5)]);
    world.add(outlined(new THREE.ShapeGeometry(g).rotateX(-Math.PI / 2).translate(0, 0.02, 0), baseMat, softLine));
  }

  { // dry steppe grass round the apron (illustrative)
    const monte = new THREE.Group(); world.add(monte);
    let q = 17; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let k = 0; k < 70; k++) { const x = -32 + al() * 70, z = -30 + al() * 60; if (x > x0 - 2.5 && x < x1 + 4.5 && Math.abs(z) < W / 2 + 3) continue; D.mata(monte, x, z, 0.35 + al() * 0.5, k % 3 ? 0xdbd3ae : 0xc3cba6); }
  }

  /* ---------- around: the nearest road and a drain (OpenStreetMap) ---------- */
  senda(([[-59.5, 218.5], [-50.6, 205.4], [60.8, 99.0], [140.5, 13.0], [152.4, 0.9]] as Punto[]).map(L), 6, inkLine);
  { const [x, z] = L([40, 125]); const r = rotulo('camino rural', x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[41.4, -116.7], [88.7, -53.8], [137.3, -3.3], [157.7, 13.5], [218.0, 9.2]] as Punto[]).map(L), 2, softLine);
  { const [x, z] = L([95, -60]); const r = rotulo('desagüe', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.6; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Bethel', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.8, 0), pos: V(x1 + 16, 3.5, 9) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Bethel, Tir Halen</h1>
  <dl class="datos"><dt>Fundada</dt><dd>1901, por colonos galeses</dd><dt>Congregación</dt><dd>Protestantes Unidos del Valle</dd>
  <dt>Hoy</dt><dd>conserva su edificio original y sigue siendo un lugar de reunión para la comunidad</dd></dl>
  <p>En el frente se leen «1901» y «Capel Bethel Tir Halen». Está a unos 2,4 km del cementerio de Tir Halen, cerca de 28 de Julio.</p>
  <p class="ph">Ni OpenStreetMap ni otra fuente abierta da su planta: ubicación aproximada (imagen aérea), y medidas y orientación aproximadas, con el frente dibujado hacia el camino más cercano. El frente y el costado vienen de dos fotos: ladrillo a la vista, postigos y puerta blancos, los dos carteles y el hastial con su remate escalonado.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 2.8, 0), pos: V(x1 + 17, 3.5, 9) },
      costado: { nombre: 'Costado', target: V(0, 2.8, 0), pos: V(10, 7, 42) },
      camino: { nombre: 'Hacia el camino', target: V(25, 0, 0), pos: V(-55, 50, 60) },
      planta: { nombre: 'Planta', ...desdeArriba([40, 0], 230, sur(46)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 2.5, 0), pos: V(35, 20, 35) },
    limites: { x: [-80, 200], z: [-150, 150] }, distancia: [4, 380], enfoque: { d: 20, h: 6 },
    inicio: () => `<div class="kicker">Lugar · Tir Halen, 28 de Julio, Chubut</div><h1>Capilla Bethel</h1>
  <p>Capilla de ladrillo fundada en 1901 por colonos galeses en Tir Halen, cerca de 28 de Julio. Conserva su edificio original y sigue reuniendo a la comunidad.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El frente y el costado, con sus colores y carteles, vienen de dos fotos de Wikimedia Commons; los pastos de alrededor son ilustrativos; ubicación aproximada, y medidas y orientación también aproximadas. El camino y el desagüe vienen de OpenStreetMap.</p>
  ${FUENTE}`,
  };
}
