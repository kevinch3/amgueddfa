/**
 * Cementerio de Dolavon (Cementerio Municipal).
 * Local frame: x = towards Avenida San Martín (SW, -136° from East), z = 90° to its right (NW); the origin
 * at the centre of the OpenStreetMap outline (way 260225082, about 163 × 213 m). The streets on three sides
 * are from OpenStreetMap. Neither the entrance nor inner paths are mapped, so the boundary is drawn as a
 * plain wall all round. Tombs are samples until real data arrives.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/cementerio-dolavon.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const EJE = -136;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, wallMat, outlined, senda, rotulo, FUENTES } = c;
  const L = marco(EJE);
  const P = ([[-132.1, 20.0], [14.5, -131.7], [132.1, -18.2], [-19.6, 131.7]] as Punto[]).map(L);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `${A('https://p3.usal.edu.ar/index.php/anuarioinvestigacion/article/view/3585', 'M. Pelegrin y C. Forgione, «Patrimonio fúnebre vivencial de cementerios galeses del valle inferior del Chubut»')}, <i>Anuario de Investigación USAL</i> 3 (2016)`,
    `contorno y calles: ${A('https://www.openstreetmap.org/way/260225082', 'OpenStreetMap')} (ODbL)`,
    'cerco: dibujado como un muro simple; la entrada no está en el mapa',
  ]);

  /* ---------- boundary wall all round (the entrance is not mapped) ---------- */
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const o = outlined(new THREE.BoxGeometry(len, 1.8, 0.3), wallMat, inkLine);
    o.position.set((a[0] + b[0]) / 2, 0.9, (a[1] + b[1]) / 2);
    o.rotation.y = -Math.atan2(dz, dx);
    world.add(o);
  }

  /* ---------- the streets on three sides (OpenStreetMap) ---------- */
  const calles: [string, Punto[], Punto][] = [
    ['Avenida San Martín', [[-276.7, 139.4], [-268.0, 129.7], [-112.0, -32.5], [-22.1, -128.3], [2.8, -148.2]], [-70, -95]],
    ['calle Williams Brunt', [[2.8, -148.2], [90.2, -67.9], [152.8, -5.9], [167.7, 8.8]], [95, -82]],
    ['', [[152.8, -5.9], [20.5, 140.0], [11.0, 144.3], [-0.4, 146.5], [-276.2, 149.7]], [0, 0]],
  ];
  for (const [nombre, en, et] of calles) {
    senda(en.map(L), 9, inkLine);
    if (nombre) { const [x, z] = L(et); const r = rotulo(nombre, x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  }

  return {
    toca: 'Tocá un cuadro.',
    cementerio: {
      poligono: P, celda: 15, filas: 'ABCDEFGHIJKLMNO', x1: 81.1, z0: -104.9, ncol: 11, nrow: 15, grilla: 'provisoria', rotulo: 5,
      semilla: 1919, densidad: () => 0.35, maxTumbas: 9,
    },
    vistas: {
      avenida: { nombre: 'Desde la avenida', target: V(70, 2, 0), pos: V(125, 9, -20) },
      cementerio: { nombre: 'Cementerio', target: V(0, 0, 0), pos: V(210, 150, 170) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 470, sur(EJE)) },
    },
    relieve: { datos: terreno, eje: -136, lado: 900 },
    vistaInicial: 'avenida',
    intro: { target: V(60, 3, 0), pos: V(200, 30, 60) },
    limites: { x: [-150, 160], z: [-160, 160] }, distancia: [12, 540], enfoque: { d: 34, h: 38 },
    inicio: () => `<div class="kicker">Lugar · Dolavon, Chubut</div><h1>Cementerio de Dolavon</h1>
  <p>El cementerio municipal de Dolavon, entre la avenida San Martín y la calle Williams Brunt. Es uno de los cementerios del valle cuyas lápidas y epitafios galeses relevó un equipo de la Universidad del Salvador, junto con los de Moriah y Tir Halen.</p>
  <h2>Cómo se lee</h2>
  <p><b>1.</b> El cementerio está dividido en cuadros de 15 × 15 m: una letra por fila y un número por columna, desde la avenida. Es una grilla provisoria, hasta conocer el plano del cementerio si lo hay.</p>
  <p><b>2.</b> Los cuadros dorados tienen tumbas registradas. Por ahora son tumbas de ejemplo.</p>
  <p><b>3.</b> Tocá un cuadro para acercarte. El contorno y las calles vienen de OpenStreetMap; la entrada y los senderos no están en el mapa, así que el cerco se dibuja entero.</p>
  ${FUENTE}`,
  };
}
