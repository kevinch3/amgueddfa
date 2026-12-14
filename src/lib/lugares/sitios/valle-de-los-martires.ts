/**
 * Valle de los Mártires (Dyffryn y Merthyron), middle río Chubut, near Las Plumas.
 * A landscape, not a building: the ground is a 4 × 4 km height grid (Terrain Tiles on AWS Open Data,
 * SRTM and other public sources) with the río Chubut and the main roads from OpenStreetMap, both made by
 * scripts/lugares_terreno.py. Local frame: x = East, z = South, y = metres above the lowest point of the
 * square, true scale (no vertical exaggeration). No open source places the 1884 attack or the jump, so
 * the view marks neither; the only marker is Wikipedia's coordinate for the valley. No cemetery.
 */
import * as THREE from 'three';
import { alturaEn, curvas, type Punto, type Terreno } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import datos from '../terrenos/valle-de-los-martires.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, polyline, rotulo, mallas, objeto, FUENTES } = c;
  const T = datos as unknown as Terreno & { rios: Punto[][]; caminos: Punto[][] };
  const h = (e: number, n: number) => alturaEn(T, e, n);
  const P = (e: number, n: number, sobre = 0) => V(e, h(e, n) + sobre, -n);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Valle_de_los_M%C3%A1rtires', 'Valle de los Mártires')}» y «${A('https://es.wikipedia.org/wiki/Malacara_(caballo)', 'Malacara (caballo)')}» (CC BY-SA 4.0), resumidos`,
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas)`,
    `río Chubut y rutas: ${A('https://www.openstreetmap.org/', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the ground: a shaded mesh and contour lines every 10 m ---------- */
  const n = T.alturas.length;
  const geo = new THREE.PlaneGeometry(T.lado, T.lado, n - 1, n - 1).rotateX(-Math.PI / 2); // rows north → south, as in the grid
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < pos.count; k++) pos.setY(k, T.alturas[Math.floor(k / n)][k % n]);
  geo.computeVertexNormals();
  const suelo = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xece4d2, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const valle = new THREE.Group(), lineaValle = c.linea();
  valle.add(suelo); world.add(valle);
  for (let nivel = 10; nivel <= 130; nivel += 10) {
    const pts: THREE.Vector3[] = [];
    for (const [[e1, n1], [e2, n2]] of curvas(T, nivel)) pts.push(V(e1, nivel + 0.3, -n1), V(e2, nivel + 0.3, -n2));
    const lineas = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), nivel % 50 === 0 ? inkLine : softLine);
    valle.add(lineas);
  }

  /* ---------- the river (a ribbon about 25 m wide, width approximate) and the roads ---------- */
  const rio = new THREE.Group(), lineaRio = c.linea();
  world.add(rio);
  for (const linea of T.rios) {
    const izq: THREE.Vector3[] = [], der: THREE.Vector3[] = [];
    for (let k = 0; k < linea.length; k++) {
      const [ea, na] = linea[Math.max(k - 1, 0)], [eb, nb] = linea[Math.min(k + 1, linea.length - 1)];
      const l = Math.hypot(eb - ea, nb - na) || 1, ne = -(nb - na) / l * 12.5, nn = (eb - ea) / l * 12.5;
      const [e, nn0] = linea[k];
      izq.push(P(e + ne, nn0 + nn, 0.8)); der.push(P(e - ne, nn0 - nn, 0.8));
    }
    const v: number[] = [];
    for (let k = 0; k < izq.length - 1; k++) for (const p of [izq[k], der[k], izq[k + 1], izq[k + 1], der[k], der[k + 1]]) v.push(p.x, p.y, p.z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    rio.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xc9d9dc, side: THREE.DoubleSide })));
    rio.add(polyline(izq, inkLine), polyline(der, inkLine));
  }
  const sobreSuelo = (linea: Punto[], sobre: number) => { // densify so the line follows the ground
    const out: THREE.Vector3[] = [];
    for (let k = 0; k < linea.length - 1; k++) {
      const [e1, n1] = linea[k], [e2, n2] = linea[k + 1], pasos = Math.max(1, Math.ceil(Math.hypot(e2 - e1, n2 - n1) / 30));
      for (let s = 0; s < pasos; s++) out.push(P(e1 + ((e2 - e1) * s) / pasos, n1 + ((n2 - n1) * s) / pasos, sobre));
    }
    const [e, nn] = linea[linea.length - 1]; out.push(P(e, nn, sobre));
    return out;
  };
  for (const linea of T.caminos) world.add(polyline(sobreSuelo(linea, 1.5), inkLine));
  { const r = rotulo('Ruta Nacional 25', 1100, 300, 45, true); r.position.y = h(1100, -300) + 25; }
  { const r = rotulo('río Chubut', -700, -560, 50, true); r.position.y = h(-700, 560) + 25; }
  { const r = rotulo('hacia Las Plumas →', 1750, -450, 45, true); r.position.y = h(1750, 450) + 30; }

  /* ---------- Wikipedia's coordinate for the valley: a plain marker ---------- */
  const marca = new THREE.Group(), lineaMarca = c.linea();
  world.add(marca);
  {
    const W0: Punto = [0, -1202]; // −43.73667, −67.31111, from the grid's centre
    const base = P(W0[0], W0[1]);
    marca.add(outlined(new THREE.CylinderGeometry(7, 10, 70, 10).translate(base.x, base.y + 35, base.z), new THREE.MeshLambertMaterial({ color: 0xb04a3a }), lineaMarca));
    const r = rotulo('Valle de los Mártires (coordenadas de Wikipedia)', base.x, base.z, 32, true); r.position.y = base.y + 100;
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'valle', tipo: 'sector', nombre: 'El valle', linea: lineaValle, hits: [suelo], vuelo: { target: V(0, 20, -300), pos: V(600, 600, 2400) },
    ficha: () => `<div class="kicker">Paisaje</div><h1>El valle</h1>
  <p>El curso medio del río Chubut, entre el embalse Ameghino y el valle de Los Altares, a casi 180 km de Trelew. El río es muy sinuoso y lleva poca agua; en sus orillas hay playas de arena y sauces colorados, y a los lados se levantan paredes de roca a pique labradas por el viento y el agua.</p>
  <p>Las curvas de nivel van cada 10 m (más marcadas cada 50 m). La altura está a escala real, sin exagerar.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'rio', tipo: 'sector', nombre: 'Río Chubut', linea: lineaRio, hits: mallas(rio), vuelo: { target: V(0, 5, -600), pos: V(-500, 220, -50) },
    ficha: () => `<div class="kicker">Río</div><h1>Río Chubut</h1>
  <p>Según la tradición recogida en Wikipedia, John Daniel Evans escapó saltando con su caballo Malacara desde la barranca hacia el río. Ninguna fuente abierta dice en qué punto del valle fue, así que la vista no lo marca.</p>
  <p class="ph">Trazado del río: OpenStreetMap; el ancho dibujado es aproximado.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'marca', tipo: 'sector', nombre: 'Coordenadas del valle', linea: lineaMarca, hits: mallas(marca), vuelo: { target: V(0, 20, 1202), pos: V(250, 160, 1700) },
    ficha: () => `<div class="kicker">Ubicación aproximada</div><h1>Coordenadas del valle</h1>
  <p>Este punto es la coordenada con que Wikipedia ubica el Valle de los Mártires: señala el valle en general, no el lugar del ataque, que ninguna fuente abierta precisa.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá el valle, el río o el punto rojo.',
    vistas: {
      valle: { nombre: 'El valle', target: V(0, 20, -300), pos: V(500, 700, 2600) },
      rio: { nombre: 'Al ras del río', target: V(-300, 10, -650), pos: V(900, 160, 200) },
      planta: { nombre: 'Planta', target: V(0, 0, 0), pos: V(0, 8200, 1) }, // from above, north up
    },
    vistaInicial: 'valle',
    intro: { target: V(0, 20, 0), pos: V(1800, 1800, 3600) },
    limites: { x: [-2000, 2000], z: [-2000, 2000] }, distancia: [60, 9000], enfoque: { d: 600, h: 400 },
    inicio: () => `<div class="kicker">Lugar · meseta del Chubut, cerca de Las Plumas</div><h1>Valle de los Mártires</h1>
  <p>En galés, Dyffryn y Merthyron. En noviembre de 1883 John Daniel Evans encabezó un grupo que salió del valle inferior del Chubut hacia la cordillera, a explorar y buscar oro. A fines de febrero de 1884, junto al río que hoy se llama Gualjaina, se encontraron con hombres del cacique mapuche Foyel; tras una disputa, los cuatro exploradores emprendieron el regreso, perseguidos.</p>
  <p>El 4 de marzo de 1884 los emboscaron en este valle: murieron Richard B. Davies, John Parry y John Hughes. Evans se salvó porque su caballo, Malacara, saltó una cuesta empinada sobre un cañón de unos 4 metros que nadie se animó a cruzar detrás de él. Del episodio toman su nombre el valle y el departamento Mártires.</p>
  <h2>Cómo se lee</h2>
  <p>El relieve es un cuadrado de 4 × 4 km a escala real, armado con datos abiertos de elevación; el río y las rutas vienen de OpenStreetMap. El punto rojo es la coordenada de Wikipedia para el valle (ubicación aproximada). El lugar exacto del ataque no está en ninguna fuente abierta y no se marca.</p>
  ${FUENTE}`,
  };
}
