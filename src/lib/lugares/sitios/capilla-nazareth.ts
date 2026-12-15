/**
 * Capilla Nazareth (1891), Drofa Dulog, beside Ruta Provincial 7 between Trelew and Gaiman.
 * Local frame: x = along the OpenStreetMap outline (way 459835048, 14.1 × 10.4 m; −22° from East), z = 90°
 * to its right (towards the road); the origin at the outline's centre. Red brick on a grey rendered plinth:
 * the east gable carries two pointed doors and two pointed windows, the north side plain windows and a door
 * (photos; approximate). The fenced plot, its path, the tamarisks and the sign are from photos too.
 * Roads from OpenStreetMap.
 */
import * as THREE from 'three';
import { marco, type Punto, desdeArriba, sur } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, outlined, opening, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c);
  const L = marco(-22);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Drofa_Dulog', 'Drofa Dulog')}» (CC BY-SA 4.0), resumido`,
    `congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `planta y caminos: ${A('https://www.openstreetmap.org/way/459835048', 'OpenStreetMap')} (ODbL)`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:NAZARETH.jpg', 'foto de Luaguf en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  /* ---------- the chapel: red brick on a grey rendered plinth, a low iron gable roof ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 10.4, AL = 3.4, CU = 5.3, ladrillo = D.mat(0xe3a892), gris = D.mat(0xc4c1ba), junta = new THREE.LineBasicMaterial({ color: 0xbd8571 });
  const { x0, x1 } = nave(c, capilla, linea, { largo: 14.1, ancho: W, alero: AL, cumbrera: CU, zocalo: 0.8, muro: ladrillo, techo: D.mat(D.CHAPA), zocaloMat: gris });
  D.costillas(capilla, x0, x1, W, AL, CU);
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  const este = { axis: 'x', at: x1, sign: 1 } as const, norte = { axis: 'z', at: -W / 2, sign: -1 } as const, surC = { axis: 'z', at: W / 2, sign: 1 } as const;
  // the east gable, left to right from outside: a small door, two windows, the main door; all pointed
  place(capilla, ab({ w: 0.85, h: 2.4, kind: 'pointed', door: true }), este, -4.0, 0);
  for (const u of [-1.9, 1.0]) place(capilla, ab({ w: 1.0, h: 2.2, kind: 'pointed' }), este, u, 1.0);
  place(capilla, ab({ w: 1.0, h: 2.7, kind: 'pointed', door: true }), este, 3.4, 0);
  { const l = outlined(new THREE.SphereGeometry(0.13, 6, 4), c.wallMat, linea); l.position.set(x1 + 0.12, 3.2, 0.5); capilla.add(l); } // the lamp between the windows
  // the north side: two windows and a door, each in a grey rendered surround
  for (const [x, w, h, y, door] of [[4.4, 0.8, 1.6, 1.0, false], [1.2, 0.8, 1.6, 1.0, false], [-2.6, 0.9, 2.3, 0, true]] as [number, number, number, number, boolean][]) {
    capilla.add(outlined(new THREE.BoxGeometry(w + 0.36, h + 0.3, 0.06).translate(x, y + h / 2 + 0.03, -W / 2 - 0.02), gris, linea));
    place(capilla, ab({ w, h, kind: 'rect', door }), norte, -x, y);
  }
  for (const u of [-4.6, -0.8, 3.4]) place(capilla, ab({ w: 0.9, h: 1.6, kind: 'rect' }), surC, u, 1.0);
  for (const x of [x1 - 0.45, x0 + 0.45]) capilla.add(outlined(new THREE.BoxGeometry(0.6, 1.1, 0.6).translate(x, AL + 0.45, -W / 2 + 0.4), ladrillo, linea)); // brick chimneys over the north eaves
  D.hiladas(capilla, este, -W / 2 + 0.3, W / 2, 0.9, CU, 150, junta, 5, [[4.0, 0.85, 0, 2.4], [1.9, 1.0, 1.0, 3.2], [-1.0, 1.0, 1.0, 3.2], [-3.4, 1.0, 0, 2.7]], (u) => AL + (CU - AL) * (1 - Math.abs(u) / (W / 2)));
  D.hiladas(capilla, norte, x0 + 0.3, x1, 0.9, AL - 0.1, 130, junta, 9, [[4.4, 1.2, 0.9, 2.8], [1.2, 1.2, 0.9, 2.8], [-2.6, 1.3, 0, 2.5]]);
  D.hiladas(capilla, surC, x0 + 0.3, x1, 0.9, AL - 0.1, 130, junta, 13, [[-4.6, 0.9, 1, 2.6], [-0.8, 0.9, 1, 2.6], [3.4, 0.9, 1, 2.6]]);

  /* ---------- the plot: wire fence, gate, path, tamarisks, the sign by the road (photos; approximate) ---------- */
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, -24, 32, -17, 19, D.plano(D.CESPED), 0.04);
  D.parche(predio, [[-24, 13], [-24, 15.2], [-9, 8.6], [x1 + 1, 8.6], [x1 + 4.5, 5], [x1 + 4.5, -5.5], [x1 + 0.2, -5.5], [x1 + 0.2, 6.6], [-9, 6.6]], D.plano(D.RIPIO), 0.09); // the gravel path from the gate round to the doors
  D.alambrado(predio, [[-24, 12.8], [-24, -17], [32, -17], [32, 19], [-24, 19], [-24, 15.4]], 1.7, 3.5);
  for (const [x, z, k] of [[-20, -13, 1.3], [-12, -14, 1.5], [-3, -14.5, 1.4], [6, -14, 1.6], [14, -14.5, 1.4], [23, -14.5, 1.5], [29, -13, 1.3], [28, 16, 1.5], [20, 16.5, 1.3], [12, 16, 1.4], [3, 16.5, 1.3], [-8, 16.5, 1.2], [-21, 17, 1.4], [-21.5, 5, 1.2], [-21, -4, 1.3]]) D.copa(predio, x, z, k, 0xbfd0b1);
  D.cartel(predio, -19, 24, 0, ['CAPILLA NAZARETH', 'de DROFA DULOG']);

  /* ---------- around: Ruta 7 and the side roads (OpenStreetMap) ---------- */
  senda(([[168.5, -55.5], [111.2, -38.7], [57.5, -33.5], [18.5, -35.8], [4.5, -37.8], [-31.1, -46.3], [-69.3, -59.9], [-110, -76]] as Punto[]).map(L), 9, inkLine);
  { const [x, z] = L([60, -42]); const r = rotulo('ruta provincial 7', x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-47.9, -8.4], [44.5, 83.2], [46.3, 88.3], [44.2, 94.5]] as Punto[]).map(L), 6, inkLine);
  { const [x, z] = L([10, 52]); const r = rotulo('calle Michael D. Jones', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-47.9, -8.4], [-44.9, -18.3], [-40.0, -19.7], [4.5, -37.8]] as Punto[]).map(L), 5, inkLine);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Nazareth', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.4, 0), pos: V(x1 + 17, 4.5, -10) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Nazareth</h1>
  <dl class="datos"><dt>Construida</dt><dd>1891</dd><dt>Congregación</dt><dd>metodista calvinista</dd>
  <dt>Lo que la distingue</dt><dd>es la única del valle con el púlpito al frente: al ubicarse adentro, uno queda de cara a la concurrencia</dd></dl>
  <h2>El lugar</h2>
  <p>Está en Drofa Dulog, zona de chacras sobre la ruta 7 (el río Chubut pasa a unos 200 m, según OpenStreetMap). En la zona también está la Escuela Provincial N.º 66 «John Carrog Jones», con más de cien años, y hacia el norte, en el límite con Treorky, está el puente San Cristóbal.</p>
  <h2>El edificio</h2>
  <p>De ladrillo rojo sobre un zócalo revocado en gris, con techo de chapa a dos aguas. El hastial del este tiene cuatro aberturas en arco apuntado: una puerta chica, dos ventanas y la puerta principal. El costado del norte tiene dos ventanas y una puerta con marcos revocados, y chimeneas de ladrillo sobre el alero.</p>
  <p class="ph">La planta viene de OpenStreetMap; las alturas, las aberturas, las chimeneas, el alambrado, el sendero, los tamariscos y el cartel, de fotos (aproximados). El costado del sur y el hastial del oeste no se ven en ellas.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 2.4, 0), pos: V(x1 + 15, 3.5, -9) },
      costado: { nombre: 'Costado', target: V(0, 2.2, -W / 2), pos: V(4, 4.5, -13.5) },
      ruta: { nombre: 'Desde la ruta', target: V(0, 2, 0), pos: V(-22, 9, 40) },
      conjunto: { nombre: 'Conjunto', target: V(0, 0, 15), pos: V(-50, 45, 80) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 15], 170, sur(-22)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 2, 0), pos: V(30, 22, 40) },
    limites: { x: [-120, 120], z: [-120, 120] }, distancia: [4, 260], enfoque: { d: 20, h: 6 },
    inicio: () => `<div class="kicker">Lugar · Drofa Dulog, Chubut</div><h1>Capilla Nazareth</h1>
  <p>Capilla de ladrillo de 1891 sobre la ruta 7, en Drofa Dulog. Es la única del valle con el púlpito al frente.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. La planta y los caminos vienen de OpenStreetMap; las alturas, las aberturas, el alambrado, el sendero y el cartel, de fotos (aproximados). Los tamariscos que la rodean son ilustrativos.</p>
  ${FUENTE}`,
  };
}
