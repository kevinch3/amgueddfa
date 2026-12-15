/**
 * Capilla Nazareth (1891), Drofa Dulog, beside Ruta Provincial 7 between Trelew and Gaiman.
 * Local frame: x = along the OpenStreetMap outline (way 459835048, 14.1 × 10.4 m; −22° from East), z = 90°
 * to its right (towards the road); the origin at the outline's centre. Heights, the door, windows and
 * chimney from a Commons photo (approximate); which long side carries the door is taken to be the one
 * facing the road. Roads from OpenStreetMap.
 */
import * as THREE from 'three';
import { marco, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, baseMat, outlined, opening, place, senda, arbol, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(-22);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Drofa_Dulog', 'Drofa Dulog')}» (CC BY-SA 4.0), resumido`,
    `congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `planta y caminos: ${A('https://www.openstreetmap.org/way/459835048', 'OpenStreetMap')} (ODbL)`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:NAZARETH.jpg', 'foto de Luaguf en Wikimedia Commons')} (CC BY-SA 4.0)`,
  ]);

  /* ---------- the chapel: brick on a grey plinth, a low iron gable roof ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 10.4;
  const { x0, x1 } = nave(c, capilla, linea, { largo: 14.1, ancho: W, alero: 3.4, cumbrera: 5.3, zocalo: 0.75 });
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  { // the side towards the road: two windows and the door near the east end
    const cara = { axis: 'z', at: W / 2, sign: 1 } as const;
    for (const u of [-4.6, -0.8]) place(capilla, ab({ w: 0.9, h: 1.6, kind: 'rect' }), cara, u, 1.0);
    place(capilla, ab({ w: 1.0, h: 2.5, kind: 'rect', door: true }), cara, 3.4, 0);
  }
  for (const u of [-4.6, -0.8, 3.4]) place(capilla, ab({ w: 0.9, h: 1.6, kind: 'rect' }), { axis: 'z', at: -W / 2, sign: -1 }, -u, 1.0);
  place(capilla, ab({ w: 0.7, h: 1.6, kind: 'rect' }), { axis: 'x', at: x1, sign: 1 }, 1.6, 1.0);
  { const ch = outlined(new THREE.BoxGeometry(0.6, 1.0, 0.6), baseMat, linea); ch.position.set(x0 + 0.4, 3.6, W / 2 - 0.4); capilla.add(ch); }

  /* ---------- around: Ruta 7 and the side roads (OpenStreetMap) ---------- */
  senda(([[168.5, -55.5], [111.2, -38.7], [57.5, -33.5], [18.5, -35.8], [4.5, -37.8], [-31.1, -46.3], [-69.3, -59.9], [-110, -76]] as Punto[]).map(L), 9, inkLine);
  { const [x, z] = L([60, -42]); const r = rotulo('ruta provincial 7', x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-47.9, -8.4], [44.5, 83.2], [46.3, 88.3], [44.2, 94.5]] as Punto[]).map(L), 6, inkLine);
  { const [x, z] = L([10, 52]); const r = rotulo('calle Michael D. Jones', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-47.9, -8.4], [-44.9, -18.3], [-40.0, -19.7], [4.5, -37.8]] as Punto[]).map(L), 5, inkLine);
  for (const [x, z, h] of [[-14, -6, 8], [-15, 2, 9], [-13, 9, 7], [14, -9, 8]]) arbol(x, z, h);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Nazareth', linea, hits: mallas(capilla), vuelo: { target: V(1, 2.4, 0), pos: V(14, 6, 26) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Nazareth</h1>
  <dl class="datos"><dt>Construida</dt><dd>1891</dd><dt>Congregación</dt><dd>metodista calvinista</dd>
  <dt>Lo que la distingue</dt><dd>es la única del valle con el púlpito al frente: al ubicarse adentro, uno queda de cara a la concurrencia</dd></dl>
  <h2>El lugar</h2>
  <p>Está en Drofa Dulog, zona de chacras sobre la ruta 7 (el río Chubut pasa a unos 200 m, según OpenStreetMap). En la zona también está la Escuela Provincial N.º 66 «John Carrog Jones», con más de cien años, y hacia el norte, en el límite con Treorky, está el puente San Cristóbal.</p>
  <p class="ph">La planta viene de OpenStreetMap; las alturas, la puerta, las ventanas y la chimenea, de una foto (aproximadas). Qué lado largo tiene la puerta es una suposición: se dibujó hacia la ruta.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      ruta: { nombre: 'Desde la ruta', target: V(1, 2.4, 0), pos: V(14, 6, 28) },
      testero: { nombre: 'Testero', target: V(x1, 2.4, 0), pos: V(x1 + 22, 5, 10) },
      conjunto: { nombre: 'Conjunto', target: V(0, 0, 15), pos: V(-50, 45, 80) },
      planta: { nombre: 'Planta', target: V(0, 0, 15), pos: V(3.0, 170, 15 + 7.4) }, // from above, north up: the camera 8 m south of the target (a hair is not enough)
    },
    vistaInicial: 'ruta',
    intro: { target: V(0, 2, 0), pos: V(30, 22, 40) },
    limites: { x: [-120, 120], z: [-120, 120] }, distancia: [4, 260], enfoque: { d: 20, h: 6 },
    inicio: () => `<div class="kicker">Lugar · Drofa Dulog, Chubut</div><h1>Capilla Nazareth</h1>
  <p>Capilla de ladrillo de 1891 sobre la ruta 7, en Drofa Dulog. Es la única del valle con el púlpito al frente.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. La planta y los caminos vienen de OpenStreetMap; las alturas y las aberturas, de una foto de Wikimedia Commons (aproximadas). Los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
