/**
 * Capilla Seion (1915), Esquel.
 * Local frame: x = along the building (NE, 47° from East), z = 90° to its right (SE); the origin at the centre
 * of the OpenStreetMap outline (way 838259365, 16.1 × 8.9 m). calle Rivadavia runs along the NW side, where
 * the entrance is. Heights and openings approximate, from visitors' photos viewed for reference only.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/capilla-seion-esquel.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

/* neighbouring buildings of the block (OpenStreetMap ways), metres E/N from the chapel's centre */
const VECINOS: Punto[][] = [
  [[26.3, -23.9], [20.9, -18.8], [11.7, -10.0], [1.5, -20.6], [9.8, -28.4], [16.1, -34.4]],
  [[46.1, 26.1], [55.3, 17.0], [30.6, -8.7], [20.9, -18.8], [11.7, -10.0], [23.8, 2.8], [31.8, 11.3]],
  [[-28.2, 7.3], [-22.3, 13.4], [-14.7, 5.8], [-20.5, 0.0]],
  [[-36.6, -1.3], [-28.2, 7.3], [-20.5, 0.0], [-16.4, -3.9], [-24.8, -12.5]],
  [[-42.2, -30.9], [-35.0, -37.9], [-9.2, -10.8], [-16.4, -3.9], [-24.8, -12.5], [-31.5, -19.5]],
  [[-35.0, -37.9], [-25.7, -47.0], [0.2, -19.5], [-9.2, -10.8]],
  [[2.4, 38.8], [-5.8, 30.4], [16.1, 9.6], [24.5, 18.1], [17.5, 24.4]],
];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, wallMat, roofMat, outlined, polyline, opening, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(47);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `historia, materiales e interior: ${A('https://www.infoturchubut.ar/capilla-seion-en-esquel/', 'Infotur Chubut, «Capilla Seion en Esquel»')} y ${A('https://www.red43.com.ar/nota/2026-7-28-12-25-35-28-de-julio-la-capilla-seion-un-simbolo-de-la-historia-galesa-que-permanece-en-esquel', 'Red43 (2026)')}, resumidos`,
    `planta, calles y edificios vecinos: ${A('https://www.openstreetmap.org/way/838259365', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the chapel: fired brick, iron gable roof, the door on the long side ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 8.9, ALERO = 3.8;
  const { x0, x1 } = nave(c, capilla, linea, { largo: 16.1, ancho: W, alero: ALERO, cumbrera: 6.0, zocalo: 0.5 });
  const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
  const calle = { axis: 'z', at: -W / 2, sign: -1 } as const;
  const fronton = () => { const g = new THREE.Group(); g.add(polyline([new THREE.Vector2(-0.85, 0), new THREE.Vector2(0.85, 0), new THREE.Vector2(0, 0.6)], linea, true)); return g; };
  place(capilla, ab({ w: 1.3, h: 2.6, kind: 'round', door: true }), calle, 0, 0);
  for (const u of [-2.6, 2.6]) place(capilla, ab({ w: 0.9, h: 2.0, kind: 'round' }), calle, u, 0.8);
  for (const u of [-2.6, 0, 2.6]) place(capilla, fronton(), calle, u, u ? 3.0 : 2.85);
  for (const u of [-5.8, 5.8]) place(capilla, ab({ w: 0.9, h: 2.0, kind: 'round' }), calle, u, 0.8);
  for (const u of [-5.8, -2.6, 0, 2.6, 5.8]) place(capilla, ab({ w: 0.9, h: 2.0, kind: 'round' }), { axis: 'z', at: W / 2, sign: 1 }, u, 0.8);
  for (const x of [x0, x1]) for (const z of [-W / 2, W / 2]) {
    const p = outlined(new THREE.BoxGeometry(0.5, ALERO, 0.5), wallMat, linea); p.position.set(x, ALERO / 2, z); capilla.add(p);
  }

  /* ---------- the block: neighbours (OpenStreetMap outlines, plain volumes) and streets ---------- */
  const lineaV = c.linea();
  for (const poly of VECINOS) {
    const sh = new THREE.Shape(poly.map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    world.add(outlined(new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: false }).rotateX(-Math.PI / 2), wallMat, lineaV));
    world.add(outlined(new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 3.4, 0), roofMat, lineaV));
  }
  const calles: [string, Punto[], Punto][] = [
    ['calle Rivadavia', [[-64.4, -17.6], [19.4, 67.9]], [-24, 4]],
    ['calle 25 de Mayo', [[17.2, -98.2], [-64.4, -17.6]], [-20, -48]],
    ['calle Sarmiento', [[19.4, 67.9], [99.6, -15.0]], [70, 24]],
  ];
  for (const [nombre, en, et] of calles) {
    senda(en.map(L), 9, inkLine);
    const [x, z] = L(et); const r = rotulo(nombre, x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7;
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Seion', linea, hits: mallas(capilla), vuelo: { target: V(0, 2.6, -W / 2), pos: V(3, 3.8, -W / 2 - 27) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Seion</h1>
  <dl class="datos"><dt>Congregación</dt><dd>desde 1904; antes del edificio se reunía en la chacra «Las Margaritas» de la familia Freeman, a unos 2 km</dd>
  <dt>Edificio</dt><dd>terminado en 1915 por los mismos inmigrantes galeses</dd>
  <dt>Materiales</dt><dd>piedra y barro, paredes de ladrillo cocido, techo de chapa</dd>
  <dt>Patrimonio</dt><dd>en el registro provincial de patrimonio del Chubut desde 1995</dd></dl>
  <h2>Por dentro</h2>
  <p>Una sola nave rectangular de una planta: bancos al centro con pasillos a los lados y, al frente, el sillón del predicador, una pequeña biblioteca y un armonio a pedal. Al lado, la sala para reuniones, el té y la escuela dominical, donde hoy funciona la Escuela de Gales de la Cordillera.</p>
  <p class="ph">La planta es la de OpenStreetMap; alturas, puerta y ventanas son aproximadas, dibujadas a partir de fotos de visitantes, y la sala vecina no está en el mapa, así que no se dibujó.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      calle: { nombre: 'Desde Rivadavia', target: V(0, 2.6, -W / 2), pos: V(3, 3.8, -W / 2 - 27) },
      esquina: { nombre: 'En diagonal', target: V(0, 2.5, 0), pos: V(-22, 11, -24) },
      manzana: { nombre: 'La manzana', target: V(0, 0, 0), pos: V(-45, 45, -55) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 150, sur(47)) },
    },
    relieve: { datos: terreno, eje: 47, lado: 6000 },
    vistaInicial: 'calle',
    intro: { target: V(0, 2.5, 0), pos: V(-25, 18, -30) },
    limites: { x: [-120, 120], z: [-120, 120] }, distancia: [4, 260], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Esquel, Chubut</div><h1>Capilla Seion</h1>
  <p>La capilla galesa de Esquel, en el centro de la ciudad. La congregación empezó en 1904 y el edificio se terminó en 1915.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. La planta, las calles y los edificios vecinos vienen de OpenStreetMap; las alturas, la puerta y las ventanas son aproximadas. Los vecinos son volúmenes simples.</p>
  ${FUENTE}`,
  };
}
