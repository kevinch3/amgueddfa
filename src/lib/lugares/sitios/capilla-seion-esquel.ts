/**
 * Capilla Seion (1915), Esquel.
 * Local frame: x = along the building (NE, 47° from East), z = 90° to its right (SE); the origin at the centre
 * of the OpenStreetMap outline (way 838259365, 16.1 × 8.9 m). calle Rivadavia runs along the NW side. The
 * entrance is in a gable end, drawn here as the NE one: a timber door between two windows, a brick pediment
 * over each, rendered piers at the corners, a red iron roof; a flagged forecourt, lawn and roses before it.
 * Heights, openings and colours approximate, from visitors' photos viewed for reference only. The block's
 * other buildings are outlines on the ground.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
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
  const { V, world, inkLine, softLine, outlined, polyline, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c), ladrillo = D.mat(0xe2a48f), revoque = D.mat(0xcfcbc2), madera = D.mat(0xc79a62), marron = new THREE.LineBasicMaterial({ color: 0x6b4a3a }), vidrio = D.mat(0xa9bcc6), junta = new THREE.LineBasicMaterial({ color: 0xb97f6c });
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
  const CU = 6.0, { x0, x1 } = nave(c, capilla, linea, { largo: 16.1, ancho: W, alero: ALERO, cumbrera: CU, zocalo: 0.5, muro: ladrillo, techo: D.mat(0xd9958b), zocaloMat: D.mat(0xd79985) });
  D.costillas(capilla, x0, x1, W, ALERO, CU, 0.3, 0.55);
  const frente = { axis: 'x', at: x1, sign: 1 } as const;
  D.panel(capilla, frente, 0, 1.3, 0.05, 2.3, madera, marron, 1, 2); D.panel(capilla, frente, 0, 1.3, 2.4, 0.5, vidrio, marron, 2, 0); // the timber double door and its fanlight
  for (const u of [-2.6, 2.6]) { D.panel(capilla, frente, u, 0.95, 0.9, 1.6, vidrio, marron, 1, 2); D.panel(capilla, frente, u, 0.95, 2.5, 0.5, D.mat(0x7f8b94), marron, 0, 0); } // windows with a dark top light
  { // over each opening: a flat arch of bricks on edge, then a pediment whose brick mouldings stand out round a rendered field
    const moldura = D.mat(0xd08f7b), campo = D.mat(0xeadfd3), canto = D.mat(0xd99582);
    const tri = (w: number, h: number, fondo: number) => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), { depth: fondo, bevelEnabled: false }).rotateY(Math.PI / 2);
    for (const [u, w, tope] of [[-2.6, 0.95, 3.0], [0, 1.3, 2.9], [2.6, 0.95, 3.0]]) {
      capilla.add(outlined(new THREE.BoxGeometry(0.07, 0.32, w + 0.5).translate(x1 + 0.04, tope + 0.2, u), canto, linea)); // the flat arch
      for (let k = 1; k < 9; k++) capilla.add(polyline([V(x1 + 0.09, tope + 0.05, u - (w + 0.5) / 2 + ((w + 0.5) * k) / 9), V(x1 + 0.09, tope + 0.35, u - (w + 0.5) / 2 + ((w + 0.5) * k) / 9)], junta));
      const y = tope + 0.62;
      capilla.add(outlined(new THREE.BoxGeometry(0.24, 0.1, 2.1).translate(x1 + 0.12, y, u), moldura, linea)); // its sill
      capilla.add(outlined(tri(2.0, 0.78, 0.18).translate(x1, y + 0.05, u), moldura, linea)); // the raised triangle
      capilla.add(outlined(tri(1.45, 0.5, 0.2).translate(x1, y + 0.13, u), campo, linea)); // the paler field inside it
    }
  }
  for (const s of [1, -1] as const) {
    const cara = { axis: 'z', at: (s * W) / 2, sign: s } as const;
    for (const x of [-5, 0, 5]) { D.panel(capilla, cara, x, 0.7, 1.0, 1.9, vidrio, marron, 1, 2); }
    D.hiladas(capilla, cara, x0 + 0.4, x1, 0.6, ALERO - 0.1, 170, junta, 6 + s, [[-5, 0.8, 1, 2.9], [0, 0.8, 1, 2.9], [5, 0.8, 1, 2.9]]);
  }
  D.hiladas(capilla, frente, -W / 2 + 0.5, W / 2, 0.6, CU, 200, junta, 3, [[0, 2.0, 0, 4.5], [-2.6, 2.0, 0.9, 4.2], [2.6, 2.0, 0.9, 4.2]], (u) => ALERO + (CU - ALERO) * (1 - Math.abs(u) / (W / 2)));
  for (const x of [x0, x1]) for (const z of [-W / 2, W / 2]) { // rendered corner piers, standing a little above the eaves
    const p = outlined(new THREE.BoxGeometry(0.55, ALERO + 0.45, 0.55), revoque, linea); p.position.set(x, (ALERO + 0.45) / 2, z); capilla.add(p);
  }
  for (const s of [-1, 1]) { const a = V(x1 + 0.05, ALERO - 0.08, s * (W / 2 + 0.2)), b = V(x1 + 0.05, CU + 0.05, 0), m = outlined(new THREE.BoxGeometry(0.4, 0.16, a.distanceTo(b)), revoque, linea); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); capilla.add(m); } // the rendered coping of the front gable

  /* ---------- before the front: flagstones, lawn and rose bushes (photos; approximate) ---------- */
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, x0, x1 + 9, W / 2, W / 2 + 7, D.plano(D.CESPED), 0.05); D.paño(predio, x1, x1 + 9, -W / 2 - 3, W / 2, D.plano(0xe5e1d8), 0.06);
  { let q = 5; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; for (let k = 0; k < 40; k++) { const x = x1 + 0.4 + al() * 8, z = -W / 2 - 2.6 + al() * (W + 2); predio.add(polyline([V(x, 0.08, z), V(x + 0.5 + al() * 0.6, 0.08, z + (al() - 0.5) * 0.8)], softLine)); } } // the joints of the flagstones
  for (const [x, z, r] of [[x1 + 5.5, W / 2 + 1.5, 1.0], [x1 + 7, W / 2 + 2.6, 0.8], [x1 + 4.2, W / 2 + 2.8, 0.7]]) D.mata(predio, x, z, r, 0xecc3cb);
  D.mata(predio, x1 + 0.8, 1.7, 0.4);

  /* ---------- the block: neighbours (OpenStreetMap outlines, on the ground only) and streets ---------- */
  for (const poly of VECINOS) world.add(polyline(poly.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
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
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Seion', linea, hits: mallas(capilla), vuelo: { target: V(x1, 2.6, 0), pos: V(x1 + 18, 3.6, 7) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Seion</h1>
  <dl class="datos"><dt>Congregación</dt><dd>desde 1904; antes del edificio se reunía en la chacra «Las Margaritas» de la familia Freeman, a unos 2 km</dd>
  <dt>Edificio</dt><dd>terminado en 1915 por los mismos inmigrantes galeses</dd>
  <dt>Materiales</dt><dd>piedra y barro, paredes de ladrillo cocido, techo de chapa</dd>
  <dt>Patrimonio</dt><dd>en el registro provincial de patrimonio del Chubut desde 1995</dd></dl>
  <h2>Por dentro</h2>
  <p>Una sola nave rectangular de una planta: bancos al centro con pasillos a los lados y, al frente, el sillón del predicador, una pequeña biblioteca y un armonio a pedal. Al lado, la sala para reuniones, el té y la escuela dominical, donde hoy funciona la Escuela de Gales de la Cordillera.</p>
  <p>El frente es un hastial de ladrillo con pilares revocados en las esquinas: una puerta de madera de dos hojas entre dos ventanas, con un frontón de ladrillo sobre cada abertura. El techo de chapa es rojo. Delante hay un patio de lajas, césped y rosales.</p>
  <p class="ph">La planta es la de OpenStreetMap; alturas, aberturas, colores y jardín son aproximados, dibujados a partir de fotos de visitantes. En cuál de los dos hastiales está la entrada se tomó de una imagen aérea: se dibujó en el del noreste. La sala vecina no está en el mapa, así que no se dibujó.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 2.6, 0), pos: V(x1 + 17, 3.4, 7) },
      calle: { nombre: 'Desde Rivadavia', target: V(0, 2.6, 0), pos: V(8, 7, -W / 2 - 27) },
      manzana: { nombre: 'La manzana', target: V(0, 0, 0), pos: V(-45, 45, -55) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 150, sur(47)) },
    },
    relieve: { datos: terreno, eje: 47, lado: 6000 },
    vistaInicial: 'frente',
    intro: { target: V(0, 2.5, 0), pos: V(-25, 18, -30) },
    limites: { x: [-120, 120], z: [-120, 120] }, distancia: [4, 260], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Esquel, Chubut</div><h1>Capilla Seion</h1>
  <p>La capilla galesa de Esquel, en el centro de la ciudad. La congregación empezó en 1904 y el edificio se terminó en 1915.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. La planta, las calles y los edificios vecinos vienen de OpenStreetMap; las alturas, las aberturas, los colores y el jardín son aproximados. Los edificios vecinos van solo como contorno en el suelo.</p>
  ${FUENTE}`,
  };
}
