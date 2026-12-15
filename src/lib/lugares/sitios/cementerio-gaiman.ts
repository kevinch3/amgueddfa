/**
 * Cementerio de Gaiman (Cementerio Municipal).
 * Local frame: x = towards the entrance (SSE, -75.7° from East, square to the side on calle Rivadavia),
 * z = 90° to its right (WSW); the origin at the centre of the OpenStreetMap outline (way 125111283,
 * about 221 × 214 m). The entrance drive and the loop at its end (ways 328689522, 328689523) and the
 * streets around are from OpenStreetMap; the boundary wall and gate are drawn as a plain wall.
 * Tombs are samples until real data arrives.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/cementerio-gaiman.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const EJE = -75.7;

/* the drive from the gate and the loop at its end, in the local frame (OpenStreetMap) */
const ENTRADA: Punto[] = [[116.2, 1.1], [-7.0, -0.3]];
const RULO: Punto[] = [[-7.0, -0.3], [-19.1, -8.8], [-24.4, -9.9], [-29.1, -7.1], [-32.6, -3.0], [-33.1, 2.2], [-30.8, 7.5], [-25.0, 9.9], [-18.4, 9.4], [-7.0, -0.3]];

/** Distance from (x, z) to the polyline `pl`. */
function aLinea(x: number, z: number, pl: Punto[]) {
  let d = Infinity;
  for (let i = 0; i < pl.length - 1; i++) {
    const [ax, az] = pl[i], [bx, bz] = pl[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return d;
}

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, wallMat, outlined, polyline, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(EJE);
  const P = ([[-129.8, 82.0], [-76.7, -133.3], [126.2, -81.5], [129.8, -76.8], [76.2, 133.3]] as Punto[]).map(L);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `${A('https://www.revistacruzdelsur.ar/Numeros_001-010/RHCZDS-00804-Codeseira-Historia_Religion_ritos_funerarios.pdf', 'Codeseira, «Historia, religión y ritos funerarios»')}, <i>Revista Cruz del Sur</i> (2014), resumido`,
    `contorno, entrada, calles: ${A('https://www.openstreetmap.org/way/125111283', 'OpenStreetMap')} (ODbL)`,
    'cerco y portón: dibujados como un muro simple',
  ]);

  /* ---------- boundary wall, with the gate where the drive comes in ---------- */
  function muro(a: Punto, b: Punto, h = 1.8) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const o = outlined(new THREE.BoxGeometry(len, h, 0.3), wallMat, inkLine);
    o.position.set((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2);
    o.rotation.y = -Math.atan2(dz, dx);
    world.add(o);
  }
  const GZ = 0.8, GW = 5; // gate centre and width along the entrance side
  {
    // P[2] → P[3] → P[4] … : find the side the drive crosses (x ≈ 110) and leave the gate open there
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const cruza = Math.min(a[0], b[0]) > 100 && (a[1] - GZ) * (b[1] - GZ) < 0;
      if (!cruza) { muro(a, b); continue; }
      const at = (z: number): Punto => [a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), z];
      const [g0, g1] = a[1] < b[1] ? [at(GZ - GW / 2), at(GZ + GW / 2)] : [at(GZ + GW / 2), at(GZ - GW / 2)];
      muro(a, g0); muro(g1, b);
      for (const g of [g0, g1]) { const o = outlined(new THREE.BoxGeometry(0.6, 2.4, 0.6), wallMat, inkLine); o.position.set(g[0], 1.2, g[1]); world.add(o); }
    }
  }

  /* ---------- the drive and the loop ---------- */
  senda(ENTRADA, 4);
  senda(RULO, 4);
  const rulo = new THREE.Group(), lineaR = c.linea();
  world.add(rulo);
  {
    rulo.add(polyline(RULO.map(([x, z]) => V(x, 0.06, z)), lineaR));
    const vol = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 1, 24), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    vol.position.set(-21, 0.5, 0); rulo.add(vol);
  }

  /* ---------- the streets around (OpenStreetMap) ---------- */
  const calles: [string, Punto[], Punto | null][] = [
    ['calle Rivadavia', [[-96.3, -136.8], [-88.1, -141.0], [-61.4, -139.3], [-11.0, -123.1], [27.6, -112.9], [44.9, -108.2], [139.2, -83.2]], [10, -128]],
    ['', [[139.2, -83.2], [139.1, -73.4], [80.3, 137.8], [64.4, 179.4]], null],
    ['', [[80.3, 137.8], [-126.8, 88.2], [-132.5, 90.2]], null],
    ['', [[-147.4, 72.6], [-135.5, 57.0], [-100.0, -86.1], [-92.1, -125.5], [-96.3, -136.8]], null],
  ];
  for (const [nombre, en, et] of calles) {
    senda(en.map(L), 8, inkLine);
    if (et) { const [x, z] = L(et); const r = rotulo(nombre, x, z, 3, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'rulo', tipo: 'sector', nombre: 'Rotonda al final de la entrada', linea: lineaR, hits: mallas(rulo), vuelo: { target: V(-20, 0, 0), pos: V(25, 30, -30) },
    ficha: () => `<div class="kicker">Sector</div><h1>Rotonda al final de la entrada</h1>
  <p>El camino de entrada cruza el cementerio desde el portón, sobre la calle Rivadavia, y termina en una vuelta cerca del centro. Los dos vienen de OpenStreetMap.</p>
  <p class="ph">[¿Qué hay en el centro de la vuelta? Dato a completar con la comunidad.]</p>
  ${FOTOS(1)}${FUENTE}`,
  });

  return {
    toca: 'Tocá un cuadro o la rotonda.',
    cementerio: {
      poligono: P, celda: 15, filas: 'ABCDEFGHIJKLMNO', x1: 110.2, z0: -106.8, ncol: 15, nrow: 15, grilla: 'provisoria', rotulo: 5,
      semilla: 1874, densidad: () => 0.35, maxTumbas: 9,
      libre: (x, z) => aLinea(x, z, ENTRADA) > 3 && aLinea(x, z, RULO) > 3,
    },
    vistas: {
      entrada: { nombre: 'Entrada', target: V(104, 2.5, 0.8), pos: V(150, 6, -14) },
      cementerio: { nombre: 'Cementerio', target: V(0, 0, 0), pos: V(250, 170, 190) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 500, sur(EJE)) },
    },
    relieve: { datos: terreno, eje: -75.7, lado: 1000 },
    vistaInicial: 'entrada',
    intro: { target: V(100, 3, 0), pos: V(220, 30, 60) },
    limites: { x: [-160, 170], z: [-160, 160] }, distancia: [12, 560], enfoque: { d: 34, h: 38 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Cementerio de Gaiman</h1>
  <p>El cementerio municipal de Gaiman. La mayoría de quienes descansan aquí fueron colonos galeses o sus descendientes, y muchas lápidas llevan inscripciones en galés. Reúne también tumbas trasladadas desde cementerios más antiguos del pueblo.</p>
  <h2>Cómo se lee</h2>
  <p><b>1.</b> El cementerio está dividido en cuadros de 15 × 15 m: una letra por fila y un número por columna, desde la entrada. Es una grilla provisoria, hasta conocer el plano del cementerio si lo hay.</p>
  <p><b>2.</b> Los cuadros dorados tienen tumbas registradas. Por ahora son tumbas de ejemplo.</p>
  <p><b>3.</b> Tocá un cuadro para acercarte. El contorno, la entrada y las calles vienen de OpenStreetMap; el cerco se dibuja como un muro simple.</p>
  ${FUENTE}`,
  };
}
