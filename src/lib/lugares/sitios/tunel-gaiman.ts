/**
 * Túnel de Gaiman: the curved brick railway tunnel of the Ferrocarril Central del Chubut (1914).
 * Local frame: x = East, z = South, origin at the centre of a 700 × 700 m height grid (Terrain Tiles on AWS
 * Open Data, made by scripts/lugares_terreno.py), y = metres above its lowest point, true scale. The
 * tunnel follows its OpenStreetMap line (way 945058529), drawn through a see-through hill; its floor runs
 * straight between the two portals' ground heights (approximate). Each portal is drawn from a Commons photo
 * of the entrance (approximate). No cemetery.
 */
import * as THREE from 'three';
import { alturaEn, curvas, type Punto, type Terreno, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import datos from '../terrenos/tunel-gaiman.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
// OpenStreetMap way 945058529 in metres East/North of the grid's centre (−43.28730, −65.49629)
const TRAZA: Punto[] = [[0, 0], [12.9, -26.3], [35.3, -59.1], [60.7, -83.0], [104.8, -114.5], [152.9, -138.1], [213.3, -160.9], [227.6, -165.8]]
  .map(([e, n]) => [e - 112.7, n + 82.7] as Punto);

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, baseMat, outlined, polyline, roundArch, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const T = datos as unknown as Terreno & { caminos: Punto[][] };
  const h = (e: number, n: number) => alturaEn(T, e, n);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/T%C3%BAnel_de_Gaiman', 'Túnel de Gaiman')}» (CC BY-SA 4.0), resumido`,
    `trazado del túnel y calles: ${A('https://www.openstreetmap.org/way/945058529', 'OpenStreetMap')} (ODbL); relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data)`,
    `forma de la boca: ${A('https://commons.wikimedia.org/wiki/File:Gaiman-tunnel-entrance.jpg', 'foto de sironitomas en Wikimedia Commons')} (CC BY-SA 3.0)`,
  ]);

  /* ---------- the barda: a see-through shaded mesh with contours every 5 m ---------- */
  const n = T.alturas.length;
  const geo = new THREE.PlaneGeometry(T.lado, T.lado, n - 1, n - 1).rotateX(-Math.PI / 2); // rows north → south
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < pos.count; k++) pos.setY(k, T.alturas[Math.floor(k / n)][k % n]);
  geo.computeVertexNormals();
  const suelo = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xe6d9bf, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }));
  const barda = new THREE.Group(); // scenery only: clicks go through it to the tunnel
  barda.add(suelo); world.add(barda);
  for (let nivel = 5; nivel <= 40; nivel += 5) {
    const pts: THREE.Vector3[] = [];
    for (const [[e1, n1], [e2, n2]] of curvas(T, nivel)) pts.push(V(e1, nivel + 0.2, -n1), V(e2, nivel + 0.2, -n2));
    barda.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), nivel % 10 === 0 ? inkLine : softLine));
  }
  for (const linea of T.caminos) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < linea.length - 1; k++) {
      const [e1, n1] = linea[k], [e2, n2] = linea[k + 1], pasos = Math.max(1, Math.ceil(Math.hypot(e2 - e1, n2 - n1) / 10));
      for (let s = 0; s <= pasos; s++) { const e = e1 + ((e2 - e1) * s) / pasos, nn = n1 + ((n2 - n1) * s) / pasos; pts.push(V(e, h(e, nn) + 0.6, -nn)); }
    }
    world.add(polyline(pts, inkLine));
  }

  /* ---------- the tunnel: a brick tube along the OSM line, with its track ---------- */
  const [e0, n0] = TRAZA[0], [e1, n1] = TRAZA[TRAZA.length - 1];
  const y0 = h(e0, n0), y1 = h(e1, n1);
  const largos = TRAZA.map((_, k) => TRAZA.slice(0, k + 1).reduce((s, p, i, a) => (i ? s + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0), 0));
  const total = largos[largos.length - 1];
  const piso = (k: number) => y0 + ((y1 - y0) * largos[k]) / total;
  const tunel = new THREE.Group(), lineaT = c.linea();
  world.add(tunel);
  const eje = new THREE.CatmullRomCurve3(TRAZA.map(([e, nn], k) => V(e, piso(k) + 2.6, -nn)));
  const ladrillo = new THREE.MeshLambertMaterial({ color: 0xb8735a, transparent: true, opacity: 0.85 });
  tunel.add(outlined(new THREE.TubeGeometry(eje, 80, 2.6, 10, false), ladrillo, lineaT, 40));
  for (const lado of [-0.72, 0.72]) { // the track kept inside
    const pts = eje.getSpacedPoints(80).map((p, k, a) => {
      const q = a[Math.min(k + 1, a.length - 1)], r = a[Math.max(k - 1, 0)], dx = q.x - r.x, dz = q.z - r.z, l = Math.hypot(dx, dz) || 1;
      return V(p.x - (dz / l) * lado, p.y - 2.45, p.z + (dx / l) * lado);
    });
    tunel.add(polyline(pts, inkLine));
  }

  /* ---------- the two brick portals (photo of the entrance; both drawn alike) ---------- */
  const portal = (e: number, nn: number, fuera: Punto) => {
    const g = new THREE.Group(), add = (geo2: THREE.BufferGeometry, mat: THREE.Material) => g.add(outlined(geo2, mat, lineaT));
    const muro = new THREE.MeshLambertMaterial({ color: 0xc28a6c });
    add(new THREE.BoxGeometry(16, 8.2, 1.2).translate(0, 4.1, -0.6), muro);
    for (const x of [-4.6, 4.6]) add(new THREE.BoxGeometry(1.8, 9.2, 1.6).translate(x, 4.6, -0.4), muro); // pilasters
    add(new THREE.BoxGeometry(16.4, 0.45, 1.5).translate(0, 5.9, -0.45), baseMat); // stone band
    add(new THREE.BoxGeometry(16.4, 0.35, 1.5).translate(0, 8.35, -0.45), baseMat); // coping
    add(new THREE.BoxGeometry(5.2, 1.6, 0.12).translate(0, 7.0, 0.08), baseMat); // the F.C.C.C. 1914 plaque
    const arco = roundArch(5.2, 5.8), boca = new THREE.Mesh(new THREE.ShapeGeometry(arco, 8), new THREE.MeshBasicMaterial({ color: 0x3a2e28 })); // the dark mouth
    boca.position.z = 0.03; g.add(boca, polyline(arco.getPoints(8), lineaT, true));
    const moldura = polyline(roundArch(5.6, 6.0).getPoints(8), lineaT, true); moldura.position.z = 0.04; g.add(moldura);
    const [x, z] = [e, -nn], [fe, fn] = fuera, l = Math.hypot(fe, fn);
    g.position.set(x, h(e, nn), z);
    g.rotation.y = Math.atan2(fe / l, -fn / l);
    tunel.add(g);
    return { x, z, y: h(e, nn), dx: fe / l, dz: -fn / l };
  };
  const oeste = portal(e0, n0, [TRAZA[0][0] - TRAZA[1][0], TRAZA[0][1] - TRAZA[1][1]]);
  const este = portal(e1, n1, [e1 - TRAZA[TRAZA.length - 2][0], n1 - TRAZA[TRAZA.length - 2][1]]);
  { const r = rotulo('boca oeste', oeste.x + oeste.dx * 6, oeste.z + oeste.dz * 6, 3, true); r.position.y = oeste.y + 13; }
  { const r = rotulo('boca este', este.x + este.dx * 6, este.z + este.dz * 6, 3, true); r.position.y = este.y + 13; }
  { // the old station, now the Museo Histórico Regional (OpenStreetMap point)
    const [e, nn] = [339.6, -166], m = V(e, h(e, nn), -nn);
    world.add(outlined(new THREE.CylinderGeometry(2, 2.5, 10, 8).translate(m.x, m.y + 5, m.z), new THREE.MeshLambertMaterial({ color: 0xb04a3a }), softLine));
    const r = rotulo('vieja estación (Museo Histórico Regional)', m.x - 30, m.z, 7, true); r.position.y = m.y + 16;
  }

  /* ---------- what can be touched, and its texts ---------- */
  const vista = (p: typeof este, d: number, alto: number) => ({ target: V(p.x, p.y + 4, p.z), pos: V(p.x + p.dx * d + p.dz * d * 0.25, p.y + alto, p.z + p.dz * d - p.dx * d * 0.25) });
  objeto({
    id: 'tunel', tipo: 'monumento', nombre: 'El túnel', linea: lineaT, hits: mallas(tunel), vuelo: vista(este, 30, 9),
    ficha: () => `<div class="kicker">Obra ferroviaria</div><h1>Túnel del Ferrocarril Central del Chubut</h1>
  <dl class="datos"><dt>Construido</dt><dd>1914</dd><dt>Largo</dt><dd>282 m según Wikipedia (unos 290 m el trazado de OpenStreetMap), en curva</dd>
  <dt>Material</dt><dd>ladrillo</dd><dt>Trenes</dt><dd>hasta 1961</dd></dl>
  <h2>Historia</h2>
  <p>El plan original llevaba las vías por la falda de las lomas, a través del pueblo, que quedaba apretado entre el río y las bardas. Gaiman se opuso, y el Ferrocarril Central del Chubut cruzó la barda con este túnel para seguir hasta Dolavon. Para entrar, la traza se cambió desde antes de la estación, que quedó fuera de ruta: los trenes debían retroceder para llegar a ella.</p>
  <p>Lo empezaron mineros de las minas de carbón del sur de Gales, llegados con promesas de tierras que resultaron casi desiertas; muchos dejaron la obra y la siguieron obreros polacos. Los durmientes eran de quebracho. En 1960 los trenes debían cruzarlo a no más de 15 km/h. La línea se cerró en 1961.</p>
  <p>Conserva vías y once refugios donde los peatones se resguardaban al pasar el tren. Desde 2015 tiene once módulos audiovisuales en español, galés e inglés sobre la historia del ferrocarril.</p>
  <p class="ph">El recorrido sigue OpenStreetMap; la altura del piso dentro del túnel y la forma de las bocas son aproximadas.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá el túnel.',
    vistas: {
      este: { nombre: 'Boca este', ...vista(este, 32, 8) },
      oeste: { nombre: 'Boca oeste', ...vista(oeste, 32, 8) },
      recorrido: { nombre: 'Recorrido', target: V(0, 12, 0), pos: V(-280, 380, 540) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 900, sur()) },
    },
    vistaInicial: 'este',
    intro: { target: V(0, 12, 0), pos: V(-220, 200, 380) },
    limites: { x: [-350, 350], z: [-350, 350], y: [0, 40] }, distancia: [5, 1200], enfoque: { d: 40, h: 14 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Túnel de Gaiman</h1>
  <p>Un túnel curvo de ladrillo, de 282 metros, que el Ferrocarril Central del Chubut abrió en 1914 para cruzar la barda y seguir hacia Dolavon. Lo empezaron mineros galeses del carbón. Hoy es un paseo con las viejas vías y paneles sobre la historia del ferrocarril.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el túnel. El recorrido sigue OpenStreetMap. El túnel atraviesa una lengua de la barda que baja hacia el pueblo: el relieve viene de datos abiertos de elevación, a escala real, con curvas de nivel cada 5 m (más marcadas cada 10 m), y se ve transparente para mostrar el túnel. Esos datos tienen una cuadrícula de unos 20 m, así que suavizan las formas. Las bocas se dibujaron a partir de una foto (aproximadas).</p>
  ${FUENTE}`,
  };
}
