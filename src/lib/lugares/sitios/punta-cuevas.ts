/**
 * Punta Cuevas · Puerto Madryn: where the Mimosa's settlers landed in 1865.
 * Local frame: x = East, z = South (no rotation), origin 80 m east and 25 m south of the park's OSM point.
 * This place builds its own ground, because the cliff is the place: the foot of the cliff is the landward
 * edge of OpenStreetMap's rock shelf, the waterline is OSM's coastline, and behind the cliff the ground
 * rises to the Terrain Tiles heights. The height of the cliff along its foot, the caves, the fences, the
 * stair and the shape of the monuments come from Wikimedia Commons photos: all approximate.
 * Museum footprint, roads, lawn and every point feature from OpenStreetMap. No cemetery.
 */
import * as THREE from 'three';
import { AGUA_MANSA } from '../olas';
import { mar } from '../mar';
import { fondeo, type Fondeo } from '../fondeo';
import { colorear } from '../../barcos/mimosa';
import { aEN, marco, desdeArriba, sur, inside, alturaEn, rng, distanciaA } from '../geo';
import type { AguaDeBallenas } from '../ballenas';
import { dibujarGales } from '../bandera-gales';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/punta-cuevas.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const CM = (archivo: string, txt: string) => A(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(archivo.replace(/ /g, '_'))}`, txt);

/* The foot of the cliff, south to north along the west shore, round the tip and east (land on the right),
   each point with the height of the cliff there. First the inner edge of the beach (a low berm), then the
   landward edge of the rock shelf (OSM way 906696809). Heights: photos, approximate. */
const PIE: [number, number, number][] = [
  [-10.1, -276.3, 1], [-6.2, -248.4, 1], [-1.4, -235.8, 1], [3.7, -227.4, 1], [0.1, -201.0, 1], [-0.4, -158.2, 1], [0.7, -121.8, 1], [0.7, -98.1, 1.2], [-0.5, -77.0, 1.8],
  [2.9, -66.8, 2.2], [6.5, -54.2, 2.5], [5.6, -48.0, 2.5], [4.7, -39.1, 2.5], [7.7, -27.4, 2.5], [7.9, -22.5, 2.5], [10.7, -17.0, 2.5], [11.0, -13.3, 2.5], [7.5, -7.7, 2.8],
  [4.3, 15.9, 4], [-1.0, 19.2, 5], [-3.5, 24.8, 6], [-4.1, 31.1, 7], [2.3, 36.1, 8], [14.7, 36.1, 8.5], [27.6, 41.4, 9], [36.7, 43.7, 9.5], [45.6, 41.1, 9.5], [58.5, 43.7, 10],
  [82.3, 50.6, 10], [90.3, 47.5, 10], [92.6, 43.5, 10], [107.0, 42.3, 9.5], [118.6, 42.6, 9], [129.2, 47.1, 8], [136.2, 47.1, 7], [152.1, 42.8, 6], [158.9, 37.7, 5],
  [169.8, 30.9, 4.5], [179.1, 27.2, 4], [182.2, 27.5, 3.5], [186.0, 28.4, 3.5], [193.0, 26.9, 3.5], [196.0, 22.8, 3.5], [201.8, 16.5, 3.2], [209.8, 6.9, 3], [214.0, 0.5, 3],
  [223.6, -4.2, 3], [237.2, -9.0, 3], [248.5, -8.7, 3], [259.7, -5.3, 3], [269.3, -4.5, 3], [280.5, -8.4, 3], [285.8, -13.7, 3], [293.6, -23.1, 3], [304.0, -39.4, 3],
  [313.3, -47.5, 3], [323.9, -59.5, 3], [342.1, -85.7, 3],
];
const TIERRA: EN[] = [...PIE.map(([e, n]): EN => [e, n]), [342.1, -300], [-10.1, -300]];
/** The Monumento al Indio Tehuelche (OSM node 3202808408) and the height of the hill top in the height grid. */
const INDIO: [number, number] = [181.4, -2.2], CIMA = 20.5;
const ORILLA = 0.3; // the rock shelf and the beach, just above the water

/** The nearest point of the cliff foot: its distance, the cliff height there, the point and the way the sea lies. */
function pie(e: number, n: number) {
  let mejor = { d: Infinity, h: 0, e: 0, n: 0, mE: 0, mN: 0 };
  for (let i = 0; i < PIE.length - 1; i++) {
    const [aE, aN, aH] = PIE[i], [bE, bN, bH] = PIE[i + 1], dE = bE - aE, dN = bN - aN, l2 = dE * dE + dN * dN;
    const t = Math.min(1, Math.max(0, ((e - aE) * dE + (n - aN) * dN) / l2)), pE = aE + dE * t, pN = aN + dN * t, d = Math.hypot(e - pE, n - pN);
    if (d < mejor.d) { const l = Math.sqrt(l2); mejor = { d, h: aH + (bH - aH) * t, e: pE, n: pN, mE: -dN / l, mN: dE / l }; }
  }
  return mejor;
}
const suave = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** Ground height: the shore outside the cliff foot; inside, the cliff top rising to the open heights over 35 m. */
// OSM coastline: land on the left of the line's direction
const costa: EN[] = [[298.2, -8.6], [287.2, 1.2], [266.4, 12.8], [249.0, 15.9], [236.9, 14.9], [227.3, 18.3], [218.4, 17.0], [213.7, 26.7], [205.0, 29.5], [178.9, 32.0], [161.5, 44.9], [149.0, 44.5], [139.0, 46.5], [140.0, 51.9], [136.3, 55.7], [116.3, 53.3], [104.4, 53.8], [87.7, 49.5], [82.6, 52.0], [74.2, 49.9], [73.7, 57.4], [66.8, 57.3], [63.4, 49.9], [58.0, 53.5], [50.2, 53.3], [44.8, 48.8], [40.4, 49.7], [37.5, 56.6], [28.1, 49.2], [21.9, 41.5], [13.2, 38.0], [10.3, 45.6], [7.1, 42.2], [-2.8, 44.4], [-8.2, 57.5], [-13.9, 54.3], [-16.8, 48.9], [-11.7, 19.5], [-3.4, -11.0], [-2.3, -21.5], [-6.5, -43.4], [-18.5, -71.5], [-20.5, -97.6], [-18.3, -133.8], [-15.3, -166.9], [-15.3, -193.4], [-18.3, -212.1], [-24.5, -233.0], [-26.4, -272.6], [-27.3, -295.3]];

/**
 * Where the Mimosa anchored and where her boats came ashore, in 1865. Unknown: see #475. Set both, with their source, to
 * show the ship, her boats and the distance; while null nothing of it is built. Metres east and north in this place's frame.
 */
export const FONDEO_MIMOSA: { fondeo: EN; desembarco: EN; fuente: string } | null = null;
/** How far the sea reaches: 420 m, or well past the ship when she is out there (at least 1,300 m). */
const LEJOS = FONDEO_MIMOSA ? Math.max(1300, 1.5 * Math.hypot(...FONDEO_MIMOSA.fondeo)) : 420;
const MAR: EN[] = [...costa, [-LEJOS, -295.3], [-LEJOS, LEJOS], [LEJOS, LEJOS], [LEJOS, -8.6]]; // the sea, tinted, with the short swell of the gulf

/** The gulf for the whale (ballenas.ts), in the scene's x and z: wet inside the sea's outline, and metres to the waterline. */
/** Conjunto with the ship in it: from the side of the line point–ship nearer the usual Conjunto, so both are in frame. */
export function encuadrar(f: Fondeo, punta: THREE.Vector3, antes: THREE.Vector3) {
  const b = f.barco.ship.position, mitad = punta.clone().lerp(b, 0.5), lejos = punta.distanceTo(b);
  const lado = new THREE.Vector3(-(b.z - punta.z), 0, b.x - punta.x).normalize();
  if (lado.dot(antes.clone().sub(mitad)) < 0) lado.negate();
  return { target: mitad, pos: mitad.clone().addScaledVector(lado, lejos * 1.3).setY(lejos * 0.6) }; // a 30° lens: the whole line fits a wide screen at 1.3 times its length; a phone pans
}
/** The target may wander over the point and out to the ship. */
export function alcance(f: Fondeo): { x: [number, number]; z: [number, number]; y: [number, number] } {
  const b = f.barco.ship.position;
  return { x: [Math.min(-150, b.x - 80), Math.max(280, b.x + 80)], z: [Math.min(-140, b.z - 80), Math.max(290, b.z + 80)], y: [0, 26] };
}

/** How far the camera may pull back with the ship on: Conjunto stands about 1.43 times her distance from the middle of the line. */
export const alejarHasta = (distancia: number) => Math.max(1400, 1.5 * distancia);
/** Her colours by the camera's distance to her: true within 60 m (the deck view), pale beyond 160 m. */
export const colorDeCerca = (d: number) => (d < 60 ? 1 : d > 160 ? 0 : (160 - d) / 100);

/** The ship at anchor, once built: the whale keeps away from her and her boats. */
let barcoFondeado: Fondeo | null = null;

export function aguaPuntaCuevas(): AguaDeBallenas {
  const L = marco(0, [-80, -25]), aqui = aEN(0, [-80, -25]), esquinas = MAR.map(L);
  return {
    moja: (x, z) => inside(aqui([x, z]), MAR),
    orilla: (x, z) => distanciaA(aqui([x, z]), costa),
    y: 0.1,
    evitar: () => barcoFondeado?.evitar() ?? [],
    caja: [[Math.min(...esquinas.map((p) => p[0])), Math.max(...esquinas.map((p) => p[0]))], [Math.min(...esquinas.map((p) => p[1])), Math.max(...esquinas.map((p) => p[1]))]],
  };
}

export function alturaPuntaCuevas(e: number, n: number): number {
  if (!inside([e, n], TIERRA)) return ORILLA;
  const p = pie(e, n);
  // the height grid is coarse (about 30 m) and puts the hill's top some 30 m west of the Indio, who stands on it:
  // around the monument the ground is raised to that top, blending back over 14 to 46 m
  const alto = alturaEn(terreno, e, n), k = 1 - suave((Math.hypot(e - INDIO[0], n - INDIO[1]) - 14) / 32);
  return p.h + Math.max(0, alto + Math.max(0, CIMA - alto) * k - p.h) * suave(p.d / 35);
}

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, glassMat, outlined, polyline, rotulo, flagTex, mallas, objeto, FUENTES, camera } = c;
  const L = marco(0, [-80, -25]);
  const Y = alturaPuntaCuevas;
  const P = (e: number, n: number, dy = 0) => { const [x, z] = L([e, n]); return V(x, Y(e, n) + dy, z); };
  const azar = rng(1865), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Punta_Cuevas_(Chubut)', 'Punta Cuevas (Chubut)')}», «${A('https://es.wikipedia.org/wiki/Museo_del_Desembarco', 'Museo del Desembarco')}», «${A('https://es.wikipedia.org/wiki/Puerto_Madryn', 'Puerto Madryn')}» y «${A('https://es.wikipedia.org/wiki/Velero_Mimosa', 'Velero Mimosa')}» (CC BY-SA 4.0), resumidos`,
    `costa, restinga, pie de la barranca, edificios, caminos y monumentos: ${A('https://www.openstreetmap.org/node/3202808367', 'OpenStreetMap')} (ODbL)`,
    `alturas tierra adentro: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `forma de la barranca, las cuevas, los cercos y los monumentos: fotos de Gastón Cuello (${CM('Bandera de Argentina - Punta Cuevas, Chubut (1).JPG', 'la punta')}, ${CM('Cuevas de los galeses (110).JPG', 'las cuevas')}, ${CM('Cuevas de los galeses (150).JPG', 'la escalera')}, ${CM('Cueva de los galeses, Chubut (84).JPG', 'el cerco')}, ${CM('Monumento al desembarco galés, Punta Cuevas, Y Wladfa 01.JPG', 'el monumento')}, ${CM('Museo del Desembarco galés (107).JPG', 'el museo')}; CC BY-SA 4.0) y de ToviaNoSe (${CM('Monumento Indio Tehuelche en el Parque Histórico Punta Cueva.jpg', 'el Tehuelche')}; CC BY-SA 4.0), en Wikimedia Commons`,
  ]);

  /* ---------- the sea, the rock shelf and the beach ---------- */
  const plano = (en: EN[], color: number, y: number) => {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(en.map(L).map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color })); m.position.y = y; world.add(m); return m; // each layer at its own height, well apart: layers a few millimetres apart flicker from far away
  };
  const agua = mar({ olas: AGUA_MANSA, tintas: [0xcfdcde, 0xd9e3e4, 0xe3eaea], trazo: 0xa9bfc3, forma: {
    geo: new THREE.ShapeGeometry(new THREE.Shape(MAR.map(L).map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), y: 0.1, moja: (x, z) => inside(aEN(0, [-80, -25])([x, z]), MAR), centro: L([80, 90]), orilla: costa.map(L) } });
  world.add(agua.grupo);
  plano([...costa, [342, -300], [342, -8.6]], 0xdfe0d2, 0.19); // the shelf the tide uncovers (restinga)
  plano([[-0.5, -77], [0.7, -98.1], [0.7, -121.8], [-0.4, -158.2], [0.1, -201], [3.7, -227.4], [-1.4, -235.8], [-6.2, -248.4], [-10.1, -276.3], [-11.3, -295.3], [-27.3, -295.3], [-26.4, -272.6], [-24.5, -233], [-18.3, -212.1], [-15.3, -193.4], [-15.3, -166.9], [-18.3, -133.8], [-20.5, -97.6], [-20.5, -84.4]], 0xece3cd, 0.27); // the beach of bahía Galeses
  world.add(polyline(costa.map(L).map(([x, z]) => V(x, 0.21, z)), inkLine)); // the waterline

  /* ---------- the ground behind the cliff: a grid cut along the cliff foot ---------- */
  const loma: THREE.Object3D[] = [];
  const barranca = new THREE.Group(), barrancaLine = c.linea();
  let dibujado: (e: number, n: number) => number | null = () => null; // the height of the drawn ground, away from the cliff edge
  world.add(barranca);
  {
    const E0 = -24, N0 = -294, PASO = 3, NI = Math.floor((339 - E0) / PASO) + 1, NJ = Math.floor((63 - N0) / PASO) + 1;
    const pos = new Float32Array(NI * NJ * 3), dentro = new Uint8Array(NI * NJ), usado = new Uint8Array(NI * NJ);
    for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) {
      let e = E0 + i * PASO, n = N0 + j * PASO, y: number;
      const k = j * NI + i;
      if (inside([e, n], TIERRA)) { dentro[k] = 1; y = Y(e, n); }
      else { const p = pie(e, n); e = p.e; n = p.n; y = p.h; } // an outside corner is pulled onto the cliff edge
      const [x, z] = L([e, n]); pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    }
    dibujado = (e, n) => {
      const u = (e - E0) / PASO, v = (n - N0) / PASO, i = Math.floor(u), j = Math.floor(v), a = j * NI + i, fu = u - i, fv = v - j;
      if (i < 0 || j < 0 || i >= NI - 1 || j >= NJ - 1 || ![a, a + 1, a + NI, a + NI + 1].every((k) => dentro[k])) return null;
      const [ya, yb, yd, ye] = [a, a + 1, a + NI, a + NI + 1].map((k) => pos[k * 3 + 1]); // the cell's two triangles meet along b-d
      return fu + fv <= 1 ? ya + (yb - ya) * fu + (yd - ya) * fv : ye + (yd - ye) * (1 - fu) + (yb - ye) * (1 - fv);
    };
    const idx: number[] = [];
    for (let j = 0; j < NJ - 1; j++) for (let i = 0; i < NI - 1; i++) {
      const a = j * NI + i, b = a + 1, d = a + NI, e = d + 1;
      if (!(dentro[a] || dentro[b] || dentro[d] || dentro[e])) continue;
      idx.push(a, b, d, b, e, d); usado[a] = usado[b] = usado[d] = usado[e] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    // shade baked from the slope, as on the other places with ground: light from the north-west
    const nor = geo.getAttribute('normal'), col = new Float32Array(NI * NJ * 3), luz = new THREE.Vector3(-0.45, 0.8, -0.4).normalize();
    const claro = new THREE.Color(0xf1ecdf), oscuro = new THREE.Color(0xc9bfa8), tinta = new THREE.Color();
    for (let k = 0; k < NI * NJ; k++) {
      const s = Math.min(1, Math.max(0, (nor.getX(k) * luz.x + nor.getY(k) * luz.y + nor.getZ(k) * luz.z) / luz.y));
      tinta.copy(claro).lerp(oscuro, Math.min(1, (1 - s) * 6)); col[k * 3] = tinta.r; col[k * 3 + 1] = tinta.g; col[k * 3 + 2] = tinta.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const suelo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
    world.add(suelo); loma.push(suelo);
    // contour lines every 2 m, cut through the triangles; every fifth one inked
    const fina: THREE.Vector3[] = [], gruesa: THREE.Vector3[] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const v = [0, 1, 2].map((q) => V(pos[idx[t + q] * 3], pos[idx[t + q] * 3 + 1], pos[idx[t + q] * 3 + 2]));
      const lo = Math.min(v[0].y, v[1].y, v[2].y), hi = Math.max(v[0].y, v[1].y, v[2].y);
      for (let nv = Math.ceil(lo / 2) * 2; nv < hi; nv += 2) {
        if (nv < 4) continue;
        const cr: THREE.Vector3[] = [];
        for (let q = 0; q < 3; q++) { const a = v[q], b = v[(q + 1) % 3]; if ((a.y < nv) !== (b.y < nv)) cr.push(a.clone().lerp(b, (nv - a.y) / (b.y - a.y)).setY(nv + 0.04)); }
        if (cr.length === 2) (nv % 10 === 0 ? gruesa : fina).push(cr[0], cr[1]);
      }
    }
    const curva = (p: THREE.Vector3[], color: number, opacity: number) => world.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color, transparent: true, opacity })));
    curva(fina, 0x8c949a, 0.35); curva(gruesa, 0x4d5557, 0.5);
    // the cut sides of the block, south and east, down to the shore
    const lado: number[] = [], borde = (a: number, b: number) => {
      if (!usado[a] || !usado[b]) return;
      const A3 = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], B3 = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
      lado.push(...A3, ...B3, B3[0], ORILLA, B3[2], ...A3, B3[0], ORILLA, B3[2], A3[0], ORILLA, A3[2]);
    };
    for (let i = 0; i < NI - 1; i++) borde(i, i + 1);
    for (let j = 0; j < NJ - 1; j++) borde(j * NI + NI - 1, (j + 1) * NI + NI - 1);
    const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lado), 3));
    world.add(new THREE.Mesh(gl, new THREE.MeshBasicMaterial({ color: 0xe2dccd, side: THREE.DoubleSide })));
  }

  /* ---------- the cliff face: white soft rock, a darker crust on top, pitted ---------- */
  const talud = (h: number) => 0.22 * h + 0.3; // how far the foot stands out from the top
  /** A point of the cliff foot line by its distance along it, with the cliff height and the seaward direction (in x, z). */
  const largo: number[] = [0];
  for (let i = 1; i < PIE.length; i++) largo.push(largo[i - 1] + Math.hypot(PIE[i][0] - PIE[i - 1][0], PIE[i][1] - PIE[i - 1][1]));
  const enPie = (s: number) => {
    let i = 1; while (i < PIE.length - 1 && largo[i] < s) i++;
    const t = (s - largo[i - 1]) / (largo[i] - largo[i - 1]), a = PIE[i - 1], b = PIE[i], l = largo[i] - largo[i - 1];
    const e = a[0] + (b[0] - a[0]) * t, n = a[1] + (b[1] - a[1]) * t, h = a[2] + (b[2] - a[2]) * t, mE = -(b[1] - a[1]) / l, mN = (b[0] - a[0]) / l;
    const [x, z] = L([e, n]);
    return { e, n, h, x, z, mx: mE, mz: -mN, tx: (b[0] - a[0]) / l, tz: -(b[1] - a[1]) / l };
  };
  const sDe = (e: number, n: number) => { // distance along the line of the point nearest to (e, n)
    let m = Infinity, s = 0;
    for (let i = 0; i < PIE.length - 1; i++) {
      const [aE, aN] = PIE[i], [bE, bN] = PIE[i + 1], dE = bE - aE, dN = bN - aN, l2 = dE * dE + dN * dN;
      const t = Math.min(1, Math.max(0, ((e - aE) * dE + (n - aN) * dN) / l2)), d = Math.hypot(e - aE - dE * t, n - aN - dN * t);
      if (d < m) { m = d; s = largo[i] + Math.sqrt(l2) * t; }
    }
    return s;
  };
  {
    const cara: number[] = [], costra: number[] = [], arriba: THREE.Vector3[] = [], abajo: THREE.Vector3[] = [], hoyos: THREE.Vector3[] = [];
    const total = largo[largo.length - 1], N = Math.ceil(total / 2.5);
    let antes: { t: THREE.Vector3; f: THREE.Vector3; k: THREE.Vector3; ko: THREE.Vector3 } | null = null;
    for (let q = 0; q <= N; q++) {
      const p = enPie((total * q) / N), o = talud(p.h);
      const t = V(p.x, p.h, p.z), f = V(p.x + p.mx * o, ORILLA, p.z + p.mz * o);
      const ck = Math.min(0.6, p.h * 0.18), k = t.clone().lerp(f, ck / p.h), ko = k.clone().add(V(p.mx * 0.18, 0, p.mz * 0.18)), to = t.clone().add(V(p.mx * 0.18, 0, p.mz * 0.18));
      arriba.push(to); abajo.push(f);
      if (antes) {
        const a = antes;
        cara.push(...a.k.toArray(), ...k.toArray(), ...f.toArray(), ...a.k.toArray(), ...f.toArray(), ...a.f.toArray());
        costra.push(...a.t.clone().add(V(p.mx * 0.18, 0, p.mz * 0.18)).toArray(), ...to.toArray(), ...ko.toArray(), ...a.t.clone().add(V(p.mx * 0.18, 0, p.mz * 0.18)).toArray(), ...ko.toArray(), ...a.ko.toArray());
        costra.push(...a.t.toArray(), ...t.toArray(), ...to.toArray()); // the lip
        if (p.h > 3) for (let r = 0; r < 2; r++) { // pits and hollows in the soft rock
          const u = 0.25 + azar() * 0.6, w = azar(), c0 = a.k.clone().lerp(k, w).lerp(a.f.clone().lerp(f, w), u), rad = 0.12 + azar() * 0.3;
          const ux = V(p.tx, 0, p.tz), uy = f.clone().sub(k).normalize(), fuera = V(p.mx, 0.25, p.mz).multiplyScalar(0.05);
          for (let g = 0; g < 6; g++) {
            const a0 = (g / 6) * Math.PI * 2, a1 = ((g + 1) / 6) * Math.PI * 2;
            hoyos.push(c0.clone().addScaledVector(ux, rad * Math.cos(a0)).addScaledVector(uy, rad * 0.7 * Math.sin(a0)).add(fuera), c0.clone().addScaledVector(ux, rad * Math.cos(a1)).addScaledVector(uy, rad * 0.7 * Math.sin(a1)).add(fuera));
          }
        }
      }
      antes = { t, f, k, ko };
    }
    const malla = (v: number[], color: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); barranca.add(m); return m; };
    malla(cara, 0xfbf9f1); malla(costra, 0xb9a988);
    barranca.add(polyline(arriba, barrancaLine)); barranca.add(polyline(abajo, softLine));
    barranca.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hoyos), new THREE.LineBasicMaterial({ color: 0x9aa0a0 })));
  }
  /** A cave mouth lying on the cliff face, at the point of the foot nearest to (e, n). */
  const oscuroMat = new THREE.MeshBasicMaterial({ color: 0x4d5557, side: THREE.DoubleSide });
  const boca = (grupo: THREE.Group, linea: THREE.LineBasicMaterial, e: number, n: number, w: number, h: number, alto = 0) => {
    const p = enPie(sDe(e, n)), o = talud(p.h), s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.absellipse(0, 0, w / 2, h, 0, Math.PI, false);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 10), oscuroMat)); g.add(polyline(s.getPoints(10), linea, true));
    g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(p.mx, p.mz); g.rotation.x = -Math.atan2(o, p.h - ORILLA);
    const sube = alto / p.h;
    g.position.set(p.x + p.mx * (o * (1 - sube) + 0.12), ORILLA + alto, p.z + p.mz * (o * (1 - sube) + 0.12));
    grupo.add(g);
    return p;
  };
  // the sea caves: the big arches at the tip (photos) and the two cave mouths OpenStreetMap marks
  for (const [e, n, w, h] of [[62, 44, 6, 4.2], [76, 49, 4.5, 3.4], [98, 43, 6.5, 4.4], [114, 42.5, 4, 3], [0.8, 29.8, 4, 3], [26.4, 38.0, 4.6, 3.4]] as [number, number, number, number][]) boca(barranca, barrancaLine, e, n, w, h);
  { // a round window worn through the rock beside one of them
    const p = enPie(sDe(88, 49)), o = talud(p.h), g = new THREE.Group(), s = new THREE.Shape(); s.absarc(0, 0, 0.6, 0, Math.PI * 2, false);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 10), oscuroMat)); g.add(polyline(s.getPoints(10), barrancaLine, true));
    g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(p.mx, p.mz); g.rotation.x = -Math.atan2(o, p.h - ORILLA);
    g.position.set(p.x + p.mx * (o * 0.55 + 0.12), ORILLA + p.h * 0.45, p.z + p.mz * (o * 0.55 + 0.12)); barranca.add(g);
  }
  // rounded, pitted boulders fallen on the shelf (illustrative in number and place)
  const piedra = new THREE.MeshLambertMaterial({ color: 0xe6e2d3 });
  for (const [e, n] of [[56, 47], [70, 52], [84, 53], [93, 49], [104, 47], [120, 46], [20, 40], [-6, 34], [-9, 22], [1, -20], [0, -46]] as EN[]) {
    const p = enPie(sDe(e, n)), r = 0.7 + azar() * 1.3, d = talud(p.h) + 2 + azar() * 4;
    const g = outlined(new THREE.IcosahedronGeometry(r, 1).scale(1.3, 0.6, 1), piedra, softLine, 28);
    g.position.set(p.x + p.mx * d, ORILLA + r * 0.3, p.z + p.mz * d); g.rotation.y = azar() * 3; barranca.add(g);
  }
  { // scrub on the cliff top (illustrative)
    const matas: THREE.Vector3[] = [];
    for (let k = 0; k < 420; k++) {
      const e = -10 + azar() * 240, n = -110 + azar() * 165;
      if (!inside([e, n], TIERRA)) continue;
      const b = P(e, n), r = 0.4 + azar() * 0.5;
      b.y = dibujado(e, n) ?? b.y; // on the ground as drawn: its 3 m grid cuts across the steps of the real one
      for (const a of [-0.7, 0, 0.7]) matas.push(b, b.clone().add(V(Math.sin(a) * r, r, 0)));
    }
    world.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(matas), new THREE.LineBasicMaterial({ color: 0x8d8a6c, transparent: true, opacity: 0.7 })));
  }

  /* ---------- the caves the settlers dug: low wide hollows in the rock band of the west shore, fenced ---------- */
  const cuevas = new THREE.Group(), cuevasLine = c.linea(), oxido = new THREE.LineBasicMaterial({ color: 0x9a5b3c });
  world.add(cuevas);
  for (const [n, w] of [[-52, 5], [-44, 4.2], [-34, 5.6], [-24, 4.6], [-15, 5]] as EN[]) boca(cuevas, cuevasLine, 6, n, w, 1.5);
  {
    const s0 = sDe(6.5, -58), s1 = sDe(8, -9);
    for (let s = s0, antes: THREE.Vector3 | null = null; s <= s1; s += 1.5) { // iron bars along the foot, a wire on top
      const p = enPie(s), d = talud(p.h) + 2.2, b = V(p.x + p.mx * d, ORILLA, p.z + p.mz * d), t = b.clone().setY(ORILLA + 1.8);
      cuevas.add(polyline([b, t], oxido));
      if (antes) { cuevas.add(polyline([antes, t], oxido)); cuevas.add(polyline([antes.clone().setY(ORILLA + 0.9), t.clone().setY(ORILLA + 0.9)], oxido)); }
      antes = t;
    }
    const p = enPie(sDe(6, -40)), d = talud(p.h) + 3.2; // an information sign on its post
    const cartel = outlined(new THREE.BoxGeometry(0.05, 0.6, 0.9), wallMat, cuevasLine); cartel.position.set(p.x + p.mx * d, ORILLA + 1.6, p.z + p.mz * d); cuevas.add(cartel);
    cuevas.add(polyline([V(p.x + p.mx * d, ORILLA, p.z + p.mz * d), V(p.x + p.mx * d, ORILLA + 1.3, p.z + p.mz * d)], cuevasLine));
  }
  { // the walk along the top of the rock band, behind posts and a chain
    const camino: THREE.Vector3[] = [], cadena: THREE.Vector3[] = [];
    for (let s = sDe(4, -62); s <= sDe(4.3, 15.9); s += 3) {
      const p = enPie(s), en = (d: number): EN => [p.e - (p.mx) * d, p.n + p.mz * d];
      const [pe, pn] = en(1.2), b = P(pe, pn), t = b.clone().add(V(0, 0.9, 0));
      cuevas.add(polyline([b, t], cuevasLine));
      if (cadena.length) { const a = cadena[cadena.length - 1]; cadena.push(a.clone().lerp(t, 0.5).add(V(0, -0.25, 0))); }
      cadena.push(t);
      const [ce, cn] = en(3.4); camino.push(P(ce, cn, 0.06));
    }
    cuevas.add(polyline(cadena, cuevasLine));
    for (const d of [-0.8, 0.8]) world.add(polyline(camino.map((v) => v.clone().add(V(d, 0, 0))), softLine));
  }
  const escalera = new THREE.Group();
  { // the timber stair down to the shore, at the north end of the caves
    const p = enPie(sDe(7.5, -4)), o = talud(p.h), madera = new THREE.MeshLambertMaterial({ color: 0xc9b48f }), pasos = 9, corre = o + 2.6;
    for (let k = 0; k < pasos; k++) {
      const f = (k + 0.5) / pasos, d = -1 + f * (corre + 1), y = p.h + 0.1 - f * (p.h - ORILLA);
      const esc = outlined(new THREE.BoxGeometry(0.55, 0.1, 1.5), madera, cuevasLine); esc.position.set(p.x + p.mx * d, y, p.z + p.mz * d); esc.rotation.y = Math.atan2(p.mx, p.mz) + Math.PI / 2; escalera.add(esc);
    }
    for (const lat of [-0.8, 0.8]) {
      const a = V(p.x - p.mx + p.tx * lat, p.h + 1.1, p.z - p.mz + p.tz * lat), b = V(p.x + p.mx * corre + p.tx * lat, ORILLA + 1.1, p.z + p.mz * corre + p.tz * lat);
      escalera.add(polyline([a.clone().setY(p.h + 0.1), a, b, b.clone().setY(ORILLA)], cuevasLine));
      escalera.add(polyline([a.clone().lerp(b, 0.5), a.clone().lerp(b, 0.5).add(V(0, -1.1, 0))], cuevasLine));
    }
    cuevas.add(escalera);
  }

  /* ---------- the museum (opened 2001), from its OSM footprint: two floors, a roof terrace, a mast ---------- */
  const museo = new THREE.Group(), museoLine = c.linea();
  world.add(museo);
  {
    const huella: EN[] = [[18.3, -95.0], [20.7, -75.6], [16.4, -75.1], [16.6, -71.9], [10.1, -71.1], [9.7, -75.0], [8.1, -75.4], [5.7, -76.6], [4.6, -78.7], [4.7, -81.1], [6.0, -83.2], [7.9, -84.3], [7.3, -89.0], [2.2, -88.9], [2.1, -94.5], [4.7, -96.8], [6.7, -101.9], [9.5, -102.0], [14.9, -97.6], [15.1, -94.5]];
    const y0 = Y(11, -86), alto = 6.3, pts = huella.map(L);
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const cuerpo = outlined(new THREE.ExtrudeGeometry(s, { depth: y0 + alto - ORILLA, bevelEnabled: false }).rotateX(-Math.PI / 2), wallMat, museoLine); cuerpo.position.y = ORILLA; museo.add(cuerpo);
    const borde = pts.map(([x, z]) => V(x, y0 + alto + 0.9, z)); // the rail of the roof terrace
    museo.add(polyline(borde, museoLine, true));
    for (const v of borde) museo.add(polyline([v.clone().setY(y0 + alto), v], museoLine));
    for (const y of [y0 + 3.15]) museo.add(polyline(pts.map(([x, z]) => V(x, y, z)), softLine, true)); // the floor line
    const [bx, bz] = L([12.5, -87]);
    const mirador = outlined(new THREE.BoxGeometry(5, 2.4, 6), wallMat, museoLine); mirador.position.set(bx, y0 + alto + 1.2, bz); museo.add(mirador);
    museo.add(polyline([V(bx, y0 + alto + 2.4, bz), V(bx, y0 + alto + 9, bz)], museoLine)); // the mast and its stays
    for (const [dx, dz] of [[4, 3], [-4, 3], [0, -5]]) museo.add(polyline([V(bx, y0 + alto + 8, bz), V(bx + dx, y0 + alto, bz + dz)], softLine));
    // the glazed, rounded bay that looks at the beach (the bulge of the footprint)
    const bahia = ([[8.1, -75.4], [5.7, -76.6], [4.6, -78.7], [4.7, -81.1], [6.0, -83.2], [7.9, -84.3]] as EN[]).map(L);
    for (let k = 0; k < bahia.length - 1; k++) {
      const [ax, az] = bahia[k], [bx2, bz2] = bahia[k + 1], g = new THREE.BufferGeometry().setFromPoints([V(ax, y0 + 0.9, az), V(bx2, y0 + 0.9, bz2), V(bx2, y0 + 2.7, bz2), V(ax, y0 + 0.9, az), V(bx2, y0 + 2.7, bz2), V(ax, y0 + 2.7, az)]);
      const v = new THREE.Mesh(g, glassMat); v.position.x = -0.06; museo.add(v);
      museo.add(polyline([V(ax - 0.07, y0 + 0.9, az), V(ax - 0.07, y0 + 2.7, az), V(bx2 - 0.07, y0 + 2.7, bz2), V(bx2 - 0.07, y0 + 0.9, bz2)], museoLine, true));
    }
    const r = rotulo('Museo del Desembarco', bx, bz, 1.6, true); r.position.y = y0 + alto + 10.2;
  }

  /* ---------- the landing monument: a red granite stele with the 153 names, and a dragon ---------- */
  const monLine = c.linea(), monumentos = new THREE.Group();
  world.add(monumentos);
  {
    const b = P(45.3, -28.3), granito = new THREE.MeshLambertMaterial({ color: 0xa8634c });
    const losa = outlined(new THREE.BoxGeometry(2.5, 0.25, 2.5), baseMat, monLine); losa.position.set(b.x, b.y + 0.125, b.z); monumentos.add(losa);
    const estela = outlined(new THREE.BoxGeometry(1.0, 1.8, 0.5), granito, monLine); estela.position.set(b.x, b.y + 1.15, b.z); monumentos.add(estela);
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.3), new THREE.MeshBasicMaterial({ color: 0x2a2d2f })); placa.position.set(b.x, b.y + 1.2, b.z - 0.26); placa.rotation.y = Math.PI; monumentos.add(placa);
    for (let k = 0; k < 9; k++) monumentos.add(polyline([V(b.x - 0.32, b.y + 0.7 + k * 0.12, b.z - 0.27), V(b.x + 0.32, b.y + 0.7 + k * 0.12, b.z - 0.27)], new THREE.LineBasicMaterial({ color: 0xcfc7b5 }))); // the lines of names
    const marco2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: 0xefe6d2 })); marco2.position.set(b.x, b.y + 1.4, b.z + 0.26); monumentos.add(marco2);
    const dragon = new THREE.Mesh(new THREE.CircleGeometry(0.24, 5), new THREE.MeshBasicMaterial({ color: 0xc8102e })); dragon.position.set(b.x, b.y + 1.4, b.z + 0.27); monumentos.add(dragon);
    const bloque = outlined(new THREE.BoxGeometry(1.0, 0.9, 0.4), granito, monLine); bloque.position.set(b.x + 2.6, b.y + 0.45, b.z + 0.6); bloque.rotation.y = 0.4; monumentos.add(bloque); // the lower block with Berwyn's words on the flag
  }

  /* ---------- «el Indio»: Perlotti's Tehuelche archer on his cairn, on the top of the hill ---------- */
  const tehuelche = new THREE.Group(), tehLine = c.linea(), TE: EN = INDIO;
  world.add(tehuelche);
  {
    const cesped: EN[] = [[181.9, -9.6], [179.3, -8.1], [176.9, -6.6], [162.9, 8.2], [163.3, 9.0], [182.5, 2.9], [184.6, 2.0], [187.0, 0.7], [189.7, -1.1], [191.8, -3.2], [192.5, -5.6], [192.1, -8.0], [191.0, -9.5], [188.7, -10.7], [185.4, -10.4]];
    world.add(polyline(cesped.map(([e, n]) => P(e, n, 0.07)), softLine, true));
    const b = P(TE[0], TE[1]), roca = new THREE.MeshLambertMaterial({ color: 0xcdc3ad }), bronce = new THREE.MeshLambertMaterial({ color: 0x4b463c });
    const en = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rz = 0, rx = 0) => { const o = outlined(g, m, tehLine, 30); o.position.set(b.x + x, b.y + y, b.z + z); o.rotation.z = rz; o.rotation.x = rx; tehuelche.add(o); return o; };
    const HC = 4.5; // the cairn of piled stones (height from a photo, approximate)
    en(new THREE.CylinderGeometry(0.95, 2.3, HC, 9, 4), roca, 0, HC / 2, 0);
    const LADO = (2 * Math.PI) / 9; // the cairn has nine flat sides: a stone is drawn on them, not on the circle round them
    const enMojon = (a: number, y: number) => { const g = (((Math.PI / 2 - a) % LADO) + LADO) % LADO, r = ((2.3 - (1.35 * y) / HC) * Math.cos(LADO / 2)) / Math.cos(g - LADO / 2) + 0.03; return V(b.x + r * Math.cos(a), b.y + y, b.z + r * Math.sin(a)); };
    for (let k = 0; k < 46; k++) { // its stones
      const a = azar() * Math.PI * 2, f = azar(), y = f * HC, w = (0.25 + azar() * 0.3) / (2.3 - 1.35 * f);
      tehuelche.add(polyline([[-1, 0], [-0.4, 0.22], [0.5, 0.2], [1, 0]].map(([u, dy]) => enMojon(a + u * w, Math.min(HC, y + dy))), softLine));
    }
    // the figure, about 3.2 m: standing, looking out to the gulf (north), a long bow in the left hand
    en(new THREE.CylinderGeometry(0.75, 0.9, 0.2, 8), bronce, 0, HC + 0.1, 0);
    for (const s of [-1, 1]) en(new THREE.CylinderGeometry(0.15, 0.12, 1.45, 6), bronce, s * 0.22, HC + 0.92, 0, s * 0.06);
    en(new THREE.CylinderGeometry(0.42, 0.34, 0.55, 7), bronce, 0, HC + 1.75, 0); // the cloak at the hips
    en(new THREE.CylinderGeometry(0.4, 0.3, 0.95, 7), bronce, 0, HC + 2.4, 0); // the chest
    en(new THREE.SphereGeometry(0.21, 8, 6), bronce, 0, HC + 3.12, 0);
    en(new THREE.CylinderGeometry(0.24, 0.22, 0.1, 8), bronce, 0, HC + 3.22, 0); // the headband
    for (const a of [-0.5, 0, 0.5]) en(new THREE.ConeGeometry(0.05, 0.4, 4), bronce, Math.sin(a) * 0.14, HC + 3.45, 0.12, -a * 0.6); // and its feathers
    en(new THREE.CylinderGeometry(0.09, 0.08, 1.05, 5), bronce, -0.52, HC + 2.35, 0, -0.18); // right arm, down
    en(new THREE.CylinderGeometry(0.09, 0.08, 0.9, 5), bronce, 0.62, HC + 2.45, -0.15, 0.75); // left arm, out, holding the bow
    const arco: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) { const u = k / 12 - 0.5; arco.push(V(b.x + 0.98 + 0.28 * Math.cos(u * Math.PI), b.y + HC + 2.0 + u * 2.7, b.z - 0.3)); }
    const arcoMat = new THREE.LineBasicMaterial({ color: 0x4b463c });
    tehuelche.add(polyline(arco, arcoMat)); tehuelche.add(polyline([arco[0], arco[12]], arcoMat));
    const r = rotulo('el Indio', b.x, b.z, 1.8, true); r.position.y = b.y + HC + 5;
  }

  /* ---------- the viewpoint at the tip: three poles, the sign of the city ---------- */
  const mirador = new THREE.Group(), mirLine = c.linea();
  world.add(mirador);
  const banderas: THREE.Mesh[] = [];
  {
    const argentina = flagTex((k, w, h) => { k.fillStyle = '#74acdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3); k.fillStyle = '#f6b40e'; k.beginPath(); k.arc(w / 2, h / 2, 17, 0, Math.PI * 2); k.fill(); });
    const gales = flagTex(dibujarGales, 600, 360);
    // the Mapuche-Tehuelche flag of Chubut: blue, white and yellow bands, a blue arrowhead on the white (Commons, public domain)
    const tehuelcheF = flagTex((k, w, h) => { k.fillStyle = '#0000cc'; k.fillRect(0, 0, w, h / 3); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3); k.fillStyle = '#ffcc00'; k.fillRect(0, (2 * h) / 3, w, h / 3); k.fillStyle = '#0000cc'; k.beginPath(); k.moveTo(w * 0.66, h / 2); k.lineTo(w * 0.41, h * 0.38); k.quadraticCurveTo(w * 0.45, h * 0.46, w * 0.35, h * 0.43); k.quadraticCurveTo(w * 0.39, h / 2, w * 0.35, h * 0.57); k.quadraticCurveTo(w * 0.45, h * 0.54, w * 0.41, h * 0.62); k.closePath(); k.fill(); });
    // OSM: Argentina, Wales, Aonikenk-Mapuche
    for (const [E, N, tex, alto, ancho] of [[92.7, 17.5, argentina, 12, 3.2], [90.4, 15.2, gales, 7, 1.8], [95.9, 19.3, tehuelcheF, 7, 1.8]] as [number, number, THREE.Texture | null, number, number][]) {
      const b = P(E, N);
      const palo = outlined(new THREE.CylinderGeometry(0.07, 0.1, alto, 6), wallMat, mirLine); palo.position.set(b.x, b.y + alto / 2, b.z); mirador.add(palo);
      if (!tex) continue;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho * 0.64), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      f.position.set(b.x + ancho / 2, b.y + alto - ancho * 0.36, b.z); world.add(f); banderas.push(f);
    }
    const s = P(100.2, 23.9); // the «Puerto Madryn» letters
    const letras = outlined(new THREE.BoxGeometry(9, 1.3, 0.35), wallMat, mirLine); letras.position.set(s.x, s.y + 0.85, s.z); letras.rotation.y = -0.5; mirador.add(letras);
    const r = rotulo('PUERTO MADRYN', s.x, s.z, 0.9); r.position.y = s.y + 2.2;
  }

  /* ---------- roads, the promenade, the neighbours ---------- */
  const tendido = (en: EN[], dy = 0.07) => { // a path laid on the ground, a point every 4 m
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < en.length - 1; i++) { const [aE, aN] = en[i], [bE, bN] = en[i + 1], k = Math.max(1, Math.ceil(Math.hypot(bE - aE, bN - aN) / 4)); for (let q = 0; q < k; q++) out.push(P(aE + ((bE - aE) * q) / k, aN + ((bN - aN) * q) / k, dy)); }
    const u = en[en.length - 1]; out.push(P(u[0], u[1], dy));
    return out;
  };
  const calle = (en: EN[], w: number, mat: THREE.LineBasicMaterial = inkLine) => {
    for (const s of [-1, 1]) {
      const lado: EN[] = en.map(([e, n], i) => { const [aE, aN] = en[Math.max(0, i - 1)], [bE, bN] = en[Math.min(en.length - 1, i + 1)], l = Math.hypot(bE - aE, bN - aN) || 1; return [e - ((bN - aN) / l) * (w / 2) * s, n + ((bE - aE) / l) * (w / 2) * s]; });
      world.add(polyline(tendido(lado), mat));
    }
  };
  calle([[17.4, -256.2], [22.8, -193.4], [24.2, -113.6], [28.5, -89.4], [34.0, -74.2], [43.4, -59.1], [76.7, -22.0], [112.0, 9.8], [126.9, 18.3], [137.0, 19.4], [149.6, 16.4]], 8); // Boulevard Brown
  calle([[149.6, 16.4], [162.3, 2.4], [170.8, -5.7], [176.4, -10.2], [182.2, -12.9], [188.6, -13.4], [193.0, -13.6], [197.1, -12.7], [199.5, -10.9]], 6); // its loop round the Indio
  calle([[199.5, -10.9], [199.2, -6.8], [197.0, -3.1], [193.0, 1.3], [186.7, 5.1], [180.0, 7.0], [162.7, 12.1], [149.6, 16.4]], 6);
  calle([[199.5, -10.9], [207.9, -16.0], [237.7, -30.7], [277.8, -50.4], [311.8, -78.6], [330, -93.7]], 8);
  calle([[76.7, -22.0], [90.6, -31.7], [127.5, -54.0]], 4, softLine); // the way into the camp site
  calle([[108.3, 19.3], [116.8, 25.5], [133.2, 27.5], [149.2, 27.8], [167.9, 20.0], [183.4, 11.4], [208.6, -5.8], [241.3, -22.8], [259.5, -11.6], [276.0, -13.8], [311.0, -56.2]], 3, softLine); // the promenade above the retaining wall
  world.add(polyline(tendido([[154.9, 2.1], [168.1, -10.4], [179.1, -17.3], [197.0, -23.6], [234.4, -39.7], [269.0, -58.2], [321.7, -101.9], [280.6, -290], [59.5, -148.9], [39.3, -136.8], [37.9, -126.4], [33.0, -121.8], [36.2, -94.7], [38.5, -85.2], [48.7, -66.8], [78.4, -34.0], [104.9, -7.4], [119.5, 4.4], [154.9, 2.1]]), softLine)); // the ACA camp site
  const cartela = (txt: string, e: number, n: number, size = 2, dy = 0.4, op = 0.7) => { const b = P(e, n); const r = rotulo(txt, b.x, b.z, size, true); r.position.y = b.y + dy; r.material.opacity = op; return r; };
  cartela('camping del ACA', 150, -90, 2.4);
  cartela('Boulevard Almirante Brown', 40, -150, 2.2);
  cartela('bahía Galeses', -55, -120, 3, 0.4, 0.6);
  cartela('golfo Nuevo', -30, 110, 4, 0.4, 0.6);
  cartela('El Golfito', 250, 60, 3, 0.4, 0.6);
  cartela('restinga', 110, 62, 1.6, 0.5, 0.6);
  for (const [txt, e, n] of [['ermita', 22.3, -65.4], ['Monumento a los Guardavidas', 200.6, 1.2]] as [string, number, number][]) { // small markers (OSM): position only
    const b = P(e, n), m = outlined(new THREE.BoxGeometry(0.5, 1.2, 0.5), baseMat, inkLine); m.position.set(b.x, b.y + 0.6, b.z); world.add(m);
    cartela(txt, e, n, 1.1, 2);
  }

  /* ---------- what can be touched, and its texts ---------- */
  const pt = (e: number, n: number, y: number) => { const [x, z] = L([e, n]); return V(x, y, z); };
  objeto({
    id: 'barranca', tipo: 'sector', nombre: 'La barranca y las cuevas del mar', linea: barrancaLine, hits: mallas(barranca), vuelo: { target: pt(85, 42, 5), pos: pt(70, 105, 9) },
    ficha: () => `<div class="kicker">Sector</div><h1>La barranca y las cuevas del mar</h1>
  <p>La punta debe su nombre a los huecos naturales que el mar abrió en la roca blanda y blanca de la barranca. En el extremo la pared es más alta, con grandes arcos al pie y bloques redondeados caídos sobre la restinga, la plataforma de roca que la marea baja deja al descubierto.</p>
  <p>Aquí estuvo el primer asentamiento galés de la Patagonia: tras desembarcar del velero <i>Mimosa</i> el 28 de julio de 1865, los 153 colonos encontraron unas pocas chozas de madera, levantadas junto al mar para dar algo de reparo a las mujeres y a los chicos. Pasaron ahí las primeras semanas, antes de seguir hacia el valle del Chubut, donde fundaron Rawson el 15 de septiembre de ese año. Eran 56 adultos casados, 33 hombres solteros o viudos, 12 mujeres solteras y 52 niños.</p>
  <p>Una carta náutica británica de 1876, del H.M.S. <i>Volage</i>, llama «Cave Bluff» al alto de la punta y le anota 85 pies, unos 26 metros.</p>
  ${FUENTE}<p class="fuente">Las chozas: ${A('https://cy.wikisource.org/wiki/Hanes_y_Wladfa_Gymreig_yn_Patagonia/Y_Glaniad_a%27r_Byw_yn_Porth_Madryn', 'Abraham Matthews, 1894')}, que desembarcó ese día, y el relato de otro pasajero en ${A('/prensa/y-drafod/1919-10-24/#a7', 'Y Drafod, 24 de octubre de 1919')}. La carta de 1876: ${CM('British map of Punta Cuevas, ca.1876.jpg', 'Wikimedia Commons')} (dominio público).</p>`,
  });
  objeto({
    id: 'cuevas', tipo: 'sector', nombre: 'Las cuevas de los galeses', linea: cuevasLine, hits: mallas(cuevas), vuelo: { target: pt(6, -32, 1.5), pos: pt(-32, -40, 7) },
    ficha: () => `<div class="kicker">Parque Histórico Punta Cuevas</div><h1>Las cuevas de los galeses</h1>
  <p>Las cuevas naturales se inundan con la marea alta. La tradición del lugar cuenta que los colonos cavaron otras y vivieron en ellas unos días; Abraham Matthews y el pasajero que contó el viaje en 1919, que estuvieron ahí, no hablan de cuevas, sino de chozas de madera junto al mar. Son huecos bajos y anchos en la banda de roca de la costa oeste, a la altura de la playa.</p>
  <p>Las que quedan están protegidas por el Parque Histórico: un cerco de hierros al pie, carteles, una pasarela con postes y cadena por arriba y una escalera de madera que baja a la playa. El mar las sigue desgastando.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'museo', tipo: 'edificio', nombre: 'Museo del Desembarco', linea: museoLine, hits: mallas(museo), vuelo: { target: pt(11, -86, 5), pos: pt(-35, -70, 14) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Museo del Desembarco</h1>
  <dl class="datos"><dt>Inauguración</dt><dd>25 de mayo de 2001</dd><dt>Dirección</dt><dd>Boulevard Brown 3777</dd></dl>
  <p>Cuenta la historia del desembarco de los 153 colonos galeses del <i>Mimosa</i>, sus antecedentes y el desarrollo posterior de la colonia. Está sobre la playa de la bahía Galeses, con un frente vidriado y redondeado que mira al mar, una terraza y un mástil.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'monumento-galeses', tipo: 'monumento', nombre: 'Monumento al desembarco', linea: monLine, hits: mallas(monumentos), vuelo: { target: pt(45.3, -28.3, Y(45.3, -28.3) + 1), pos: pt(52, -44, Y(45.3, -28.3) + 5) },
    ficha: () => `<div class="kicker">Monumento</div><h1>Monumento al desembarco galés</h1>
  <p>Una estela de granito rojizo sobre una losa. En una cara, una placa negra con los nombres de los 153 colonos, bajo la leyenda de que el 28 de julio de 1865 desembarcaron aquí, para quedarse; en otra, el dragón rojo de Gales.</p>
  <p>Al lado, un bloque más bajo lleva el comentario de Richard Jones Berwyn sobre la bandera de la colonia en Punta Cuevas. En el mismo conjunto, una placa del 28 de julio de 2001, de la Comunidad Mapuche-Tehuelche Pu Fotüm Mapu y la Municipalidad, recuerda a los antiguos pobladores tehuelches.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'tehuelche', tipo: 'monumento', nombre: 'El Indio (Monumento al Indio Tehuelche)', linea: tehLine, hits: mallas(tehuelche), vuelo: { target: pt(TE[0], TE[1], Y(...TE) + 5), pos: pt(TE[0] + 8, TE[1] + 22, Y(...TE) + 9) },
    ficha: () => `<div class="kicker">Monumento</div><h1>El Indio</h1>
  <dl class="datos"><dt>Nombre</dt><dd>Monumento al Indio Tehuelche</dd><dt>Escultor</dt><dd>Luis Perlotti</dd><dt>Año</dt><dd>1965</dd></dl>
  <p>En lo alto de la loma, dentro de la vuelta del boulevard: un tehuelche de pie con su arco, sobre un pilar de piedras apiladas. La piedra basal se puso el 28 de julio de 1965, en el Centenario del desembarco galés, y la estatua en noviembre de ese año. Recuerda a quienes ya vivían aquí y con quienes los colonos trataron desde el principio.</p>
  <p>Por él la punta también se llama Punta del Indio. Es monumento municipal (ordenanza 2822/98) y Bien de interés artístico e histórico nacional (decreto 769/2019). OpenStreetMap lo nombra «Monumento al Indio Aonikenk», por el nombre propio de ese pueblo.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'mirador', tipo: 'sector', nombre: 'El mirador y las banderas', linea: mirLine, hits: mallas(mirador), vuelo: { target: pt(93, 18, Y(93, 18) + 5), pos: pt(120, -8, Y(93, 18) + 12) },
    ficha: () => `<div class="kicker">Sector</div><h1>El mirador y las banderas</h1>
  <p>En lo alto de la punta, sobre la barranca: donde los galeses izaron su bandera hoy flamea una argentina, en el mástil más alto. OpenStreetMap anota a sus lados la bandera de Gales y la bandera Aonikenk-Mapuche, y junto a ellas el mirador y el cartel con el nombre de la ciudad.</p>
  <p>La bandera mapuche-tehuelche, azul, blanca y amarilla con una punta de flecha, la creó Julio Antieco en 1987; las comunidades la adoptaron en Trevelin en 1991 y la provincia la reconoció por la ley 4072, en 1995, como símbolo de las comunidades aborígenes del Chubut.</p>
  ${FUENTE}<p class="fuente">La bandera mapuche-tehuelche: ${A('https://es.wikipedia.org/wiki/Bandera_mapuche', 'Wikipedia en español, «Bandera mapuche»')} (CC BY-SA 4.0) y ${CM('Tehuelche flag.svg', 'Wikimedia Commons')} (dominio público).</p>`,
  });

  /* ---------- the Mimosa at anchor: built only once FONDEO_MIMOSA is known (#475) ---------- */
  barcoFondeado = null;
  const F = FONDEO_MIMOSA;
  if (F) {
    const f = fondeo({ fondeo: L(F.fondeo), desembarco: L(F.desembarco), y: 0.1, quieto });
    barcoFondeado = f; world.add(f.grupo);
    const metros = Math.round(f.distancia / 50) * 50;
    // the page works out the address (language, base) at build time: paths.ts would bring i18n into the scene's bundle
    const barcos = (typeof document !== 'undefined' && document.querySelector<HTMLElement>('[data-barcos]')?.dataset.barcos) || '/barcos/mimosa/';
    objeto({
      id: 'mimosa', tipo: 'monumento', nombre: 'El Mimosa, fondeado', linea: c.linea(), hits: mallas(f.barco.ship), vuelo: { target: f.cubierta.target.clone(), pos: f.cubierta.pos.clone() },
      ficha: () => `<div class="kicker">Barco · reconstrucción</div><h1>El <i>Mimosa</i>, fondeado</h1>
  <dl class="datos"><dt>Llegó</dt><dd>golfo Nuevo, 28 de julio de 1865</dd><dt>Viaje</dt><dd>61 días desde Liverpool</dd><dt>Pasajeros</dt><dd>153</dd><dt>Distancia</dt><dd>unos ${metros} m (aproximada)</dd></dl>
  <p>El velero fondeó en la bahía y los colonos bajaron a tierra en los botes del barco, en varios viajes. Dónde fondeó exactamente y dónde tocaron tierra los botes no se sabe con certeza: el barco, los botes y la línea están en un lugar aproximado.</p>
  <p>Los botes son ilustrativos: no se sabe cuántos eran, y aquí reman mucho más rápido que en la realidad, un cruce cada minuto y medio.</p>
  <p><a href="${barcos}">Ver el barco por dentro →</a></p>
  ${FUENTE}<p class="fuente">Dónde fondeó: ${F.fuente}</p>`,
    });
  }

  const yM = Y(93, 18);
  const FRENTE = { target: pt(88, 30, 6), pos: pt(60, 135, 16) };
  return {
    eje: 0, mar: aguaPuntaCuevas(), ambiente: { zona: 'costa', centro: L([110, -45]), radio: 125, suelos: loma, altura: (x, z) => { const [e, n] = aEN(0, [-80, -25])([x, z]); return inside([e, n], TIERRA) && pie(e, n).d > 2.5 ? Y(e, n) : null; } },
    toca: 'Tocá la barranca, las cuevas, el museo, el Indio o un monumento.',
    vistas: {
      frente: FRENTE,
      conjunto: barcoFondeado ? encuadrar(barcoFondeado, pt(95, -20, yM), pt(-70, 190, 150)) : { target: pt(95, -20, yM), pos: pt(-70, 190, 150) },
      planta: desdeArriba(L([95, -30]), 520, sur()),
    },
    intro: { target: pt(70, 10, 6), pos: pt(-180, 200, 90) },
    limites: barcoFondeado ? alcance(barcoFondeado) : { x: [-150, 280], z: [-140, 290], y: [0, 26] }, distancia: [8, barcoFondeado ? alejarHasta(barcoFondeado.distancia) : 620], enfoque: { d: 25, h: 14 },
    animar: () => {
      const t = performance.now() / 1000;
      if (!quieto) agua.mover(t);
      for (const f of banderas) f.lookAt(camera.position.x, f.position.y, camera.position.z);
      if (barcoFondeado) {
        barcoFondeado.mover(t);
        barcoFondeado.medida.visible = camera.position.distanceTo(FRENTE.pos) > 5; // in Frente the line would cut across the cliff
        const cerca = camera.position.distanceTo(barcoFondeado.barco.ship.position); // her true colours come back as one comes aboard
        colorear(barcoFondeado.barco, colorDeCerca(cerca));
      }
    },
    vivos: [...banderas, agua.grupo, ...(barcoFondeado ? [barcoFondeado.grupo] : [])],
    inicio: () => `<div class="kicker">Lugar · Puerto Madryn, Chubut</div><h1>Punta Cuevas</h1>
  <p>Cabo del golfo Nuevo al sur de Puerto Madryn (en galés, Penrhyn yr Ogofâu). Aquí desembarcaron del velero <i>Mimosa</i> los colonos galeses el 28 de julio de 1865, y aquí estuvo su primer asentamiento, en unas chozas de madera junto al mar. Hoy es el Parque Histórico Punta Cuevas, con el Museo del Desembarco.</p>
  <p>Al oeste queda la bahía Galeses; al este, El Golfito. En lo alto de la loma está «el Indio», el monumento al tehuelche de 1965.</p>
  ${FUENTE}`,
  };
}
