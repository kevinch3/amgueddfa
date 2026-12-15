/**
 * Primera Casa · Gaiman: the stone house of 1874.
 * Local frame: x = the house's long axis (ENE, 17° from East), z = towards SSE (its front, on the
 * paved walk), the origin at its centre. Footprint from OpenStreetMap (way 1080827243, about
 * 12.6 × 6.9 m), neighbours, walks and streets from OSM; walls, roof, chimney and openings
 * estimated from photos. No cemetery.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/primera-casa-gaiman.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, ext, house, chevron, opening, place, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(17, [-1.88, 3.77]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Gaiman', 'Gaiman')}» (CC BY-SA 4.0), resumido`,
    `planta, entorno y uso como museo: ${A('https://www.openstreetmap.org/way/1080827243', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the stone house: one storey, a low tin roof, stone gables above it ---------- */
  const casa = new THREE.Group(), linea = c.linea();
  world.add(casa);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat) => { const o = outlined(geo, mat, linea); casa.add(o); return o; };
  const C = { L: 12.6, W: 6.9, eave: 2.2, ridge: 3.45 };
  const x0 = -C.L / 2, x1 = C.L / 2, P = 0.5, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
  add(alongX(ext(house(C.W, C.eave, C.ridge), C.L - 2 * P)).translate(x0 + P, 0, 0), baseMat); // rubble stone walls
  for (const x of [x0, x1 - P]) add(alongX(ext(house(C.W + 0.1, C.eave + 0.15, C.ridge + 0.35), P)).translate(x, 0, 0), baseMat); // stone gables, rising above the roof
  add(alongX(ext(chevron(C.W, C.eave, C.ridge, 0.25), C.L - 2 * P)).translate(x0 + P, 0.03, 0), roofMat); // corrugated iron
  { const ch = add(new THREE.BoxGeometry(0.8, 1.1, 0.7), baseMat); ch.position.set(1.8, C.ridge + 0.35, -0.2); } // stone chimney
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const pon = (o: THREE.Object3D, f: Parameters<typeof place>[2], u: number, y: number) => place(casa, o, f, u, y);
    const frente = { axis: 'z', at: C.W / 2, sign: 1 } as const, fondo = { axis: 'z', at: -C.W / 2, sign: -1 } as const;
    pon(ab({ w: 0.6, h: 0.9, kind: 'rect' }), frente, -5.4, 0.9);
    pon(ab({ w: 0.9, h: 1.9, kind: 'rect', door: true }), frente, -3.9, 0.05);
    pon(ab({ w: 0.6, h: 1.0, kind: 'rect' }), frente, -2.0, 0.85);
    pon(ab({ w: 1.0, h: 1.2, kind: 'rect' }), frente, 1.6, 0.75);
    pon(ab({ w: 0.9, h: 1.9, kind: 'rect', door: true }), frente, 4.3, 0.05);
    pon(ab({ w: 0.6, h: 0.9, kind: 'rect' }), fondo, 0, 0.9);
  }

  /* ---------- around it ---------- */
  const huella = (en: EN[]) => world.add(polyline(en.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  for (const h of [
    [[-4.3, -1.0], [-6.4, 5.6], [5.7, 9.3], [7.8, 2.7]], // the house itself, as mapped
    [[1.2, 15.5], [-0.1, 20.5], [8.6, 22.7], [7.6, 26.4], [16.9, 28.9], [18.3, 23.7], [15.8, 23.1], [17.9, 15.2], [11.6, 13.5], [10.4, 17.9]],
    [[-25.4, 30.1], [-26.4, 36.2], [-14.9, 38.0], [-13.9, 31.4], [-17.9, 30.8], [-17.7, 29.4], [-23.2, 28.6], [-23.5, 30.4]],
    [[17.5, -29.8], [14.5, -17.2], [11.7, -17.9], [10.7, -13.6], [9.3, -7.7], [16.9, -5.9], [18.9, -14.3], [25.5, -12.8], [28.5, -25.6], [27.7, -27.4]],
    [[10.7, -13.6], [1.9, -15.7], [2.8, -19.5], [4.7, -27.5], [7.9, -26.7], [9.1, -31.6], [17.5, -29.8], [14.5, -17.2], [11.7, -17.9]],
    [[2.8, -19.5], [-3.2, -20.9], [-4.8, -14.5], [-8.9, -15.4], [-7.2, -22.3], [-4.6, -32.8], [-1.5, -32.0], [-1.2, -33.3], [5.9, -31.7], [4.7, -27.5]],
    [[57.6, -19.1], [52.6, -20.3], [50.6, -19.0], [49.0, -12.4], [53.6, -11.2], [55.6, -10.8]],
    [[41.6, 17.5], [39.4, 26.0], [58.4, 31.0], [60.7, 22.5]],
  ] as EN[][]) huella(h); // neighbouring buildings (OSM footprints)
  senda(([[32.7, 5.2], [-7.9, -5.8]] as EN[]).map(L), 2.2); // the paved walk in front (OSM path)
  senda(([[-13.9, 31.4], [-4.8, 26.8], [25.5, 33.0]] as EN[]).map(L), 1.4); // steps up the slope (OSM)
  const calles: [string, EN[], EN][] = [
    ['avenida Eugenio Tello', [[60, -31.5], [43.8, -36.0], [33.8, -38.5], [-72.2, -67.7]], [-10, -55]],
    ['calle John Caerenig Evans', [[49.3, 91.4], [33.5, 76.7], [24.6, 46.8], [25.5, 33.0], [32.7, 5.2], [40.9, -25.3], [43.8, -36.0], [50, -60]], [34, 0]],
  ];
  for (const [nombre, en, [eE, eN]] of calles) {
    senda(en.map(L), 8, inkLine);
    const [x, z] = L([eE, eN]); const r = rotulo(nombre, x, z, 1.6, true); r.position.y = 0.3; r.material.opacity = 0.7;
  }
  // the slope that rises behind the house, to the north (photos): contour lines, approximate
  for (const [d, y] of [[14, 1.2], [22, 2.8], [30, 4.6]] as [number, number][]) world.add(polyline([V(-35, y, -d), V(-10, y, -d - 1), V(15, y, -d + 1), V(40, y, -d)], softLine));
  for (const [x, z] of [[-14, -9], [-17, -14], [14, -11]] as [number, number][]) arbol(x, z, 8);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'casa', tipo: 'edificio', nombre: 'Primera Casa', linea, hits: mallas(casa), vuelo: { target: V(0, 1.5, 0), pos: V(9, 5, 20) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Primera Casa</h1>
  <dl class="datos"><dt>Construcción</dt><dd>1874</dd><dt>Constructor</dt><dd>David D. Roberts</dd>
  <dt>También llamada</dt><dd>Casa de Piedra</dd><dt>Hoy</dt><dd>museo</dd>
  <dt>Planta</dt><dd>unos 12,6 × 6,9 m (OpenStreetMap)</dd></dl>
  <h2>La casa</h2>
  <p>Una sola planta de muros de piedra sin labrar, con techo de chapa a dos aguas de poca pendiente y una chimenea; los hastiales de piedra asoman sobre el techo. Las dos puertas y las ventanas dan al paseo del frente.</p>
  <p class="ph">Alturas, techo, chimenea y aberturas estimados a partir de fotos.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la casa.',
    vistas: {
      frente: { nombre: 'Frente', target: V(0, 1.6, 0), pos: V(11, 4.5, 23) },
      costado: { nombre: 'Costado', target: V(0, 1.6, 0), pos: V(22, 6, 6) },
      planta: { nombre: 'Planta', ...desdeArriba([4, -4], 120, sur(17)) },
    },
    relieve: { datos: terreno, eje: 17, d: [-1.88, 3.77], lado: 900 },
    vistaInicial: 'frente',
    intro: { target: V(0, 2, 0), pos: V(30, 12, 40) },
    limites: { x: [-60, 60], z: [-50, 70] }, distancia: [8, 150], enfoque: { d: 15, h: 12 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Primera Casa</h1>
  <p>La primera casa de Gaiman, conocida como «Casa de Piedra», la construyó David D. Roberts en 1874. Hoy es un museo, a media cuadra de la plaza, al pie de la barda.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la casa para ver más. La planta, las casas vecinas, los paseos y las calles vienen de OpenStreetMap; las alturas, el techo y las aberturas se estimaron a partir de fotos. La pendiente de atrás y los árboles son ilustrativos: su ubicación es aproximada.</p>
  ${FUENTE}`,
  };
}
