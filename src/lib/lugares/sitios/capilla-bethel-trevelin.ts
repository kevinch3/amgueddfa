/**
 * Capilla Bethel · Trevelin.
 * Local frame: x = the nave's axis towards the front (NE, 49.4° from East), z = towards SE, the
 * origin at the chapel's centre. Footprint from OpenStreetMap (way 1194044943, 14.3 × 8.2 m),
 * the plot from its religious land use (way 1247478876), streets from OSM; heights, the front and
 * the windows estimated from photos (Wikimedia Commons, 2014 and about 1915). No cemetery.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/capilla-bethel-trevelin.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, SL, ext, house, chevron, opening, plaque, place, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const aLocal = marco(49.4, [3.19, -2.73]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Capilla_Bethel_(Trevelin)', 'Capilla Bethel (Trevelin)')}» (CC BY-SA 4.0), resumido`,
    `planta y predio: ${A('https://www.openstreetmap.org/way/1194044943', 'OpenStreetMap')} (ODbL)`,
    `formas: fotos de Wikimedia Commons, ${A('https://commons.wikimedia.org/wiki/File:Capilla_galesa.jpg', '2014')} (CC BY-SA 3.0) y ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel_Trevelin_ca.1915.jpg', 'hacia 1915')} (dominio público)`,
  ]);

  /* ---------- the chapel (finished 1910): one brick nave, front to the NE ---------- */
  const capilla = new THREE.Group();
  world.add(capilla);
  const linea = c.linea();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat) => { const o = outlined(geo, mat, linea); capilla.add(o); return o; };
  const N = { L: 14.3, W: 8.2, eave: 4.2, ridge: 0 };
  N.ridge = N.eave + (SL * N.W) / 2;
  const x0 = -N.L / 2, x1 = N.L / 2;
  {
    const alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
    add(alongX(ext(house(N.W, N.eave, N.ridge), N.L)).translate(x0, 0, 0));
    add(alongX(ext(chevron(N.W, N.eave, N.ridge, 0.35), N.L + 0.5)).translate(x0 - 0.25, 0.03, 0), roofMat);
    const b = add(new THREE.BoxGeometry(N.L + 0.06, 1.0, N.W + 0.06), baseMat); b.position.y = 0.5; // tall grey concrete plinth
    for (const [x, z] of [[x0, -N.W / 2], [x0, N.W / 2], [x1, -N.W / 2], [x1, N.W / 2]]) { const k = add(new THREE.BoxGeometry(0.5, N.eave - 1.0, 0.5)); k.position.set(x - Math.sign(x) * 0.15, 1.0 + (N.eave - 1.0) / 2, z - Math.sign(z) * 0.15); } // brick corner pilasters
    // the front bay: two pilasters up to the eave, with a brick band across the gable
    for (const z of [-1.5, 1.5]) { const p = add(new THREE.BoxGeometry(0.22, N.eave - 1.0, 0.45)); p.position.set(x1 + 0.11, 1.0 + (N.eave - 1.0) / 2, z); }
    for (const y of [N.eave - 0.15, N.eave + 0.05]) capilla.add(polyline([V(x1 + 0.04, y, -N.W / 2), V(x1 + 0.04, y, N.W / 2)], linea)); // brick dentil band
    capilla.add(polyline([V(x1 + 0.1, N.ridge + 0.15, 0), V(x1 + 0.1, N.ridge + 0.85, 0)], linea)); // finial
    // steps up to the door
    ([[1.5, 0.33], [1.0, 0.66], [0.5, 1.0]] as const).forEach(([d, y]) => { const s = add(new THREE.BoxGeometry(d, 0.33, 3.0), baseMat); s.position.set(x1 + d / 2, y - 0.165, 0); });
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const pon = (o: THREE.Object3D, f: Parameters<typeof place>[2], u: number, y: number) => place(capilla, o, f, u, y);
    const frente = { axis: 'x', at: x1, sign: 1 } as const;
    pon(ab({ w: 1.6, h: 2.5, kind: 'rect', door: true }), frente, 0, 1.0); // wooden double door
    pon(ab({ w: 1.6, h: 0.55, kind: 'rect' }), frente, 0, 3.55); // glazed transom
    { const t = add(new THREE.BoxGeometry(0.5, 0.08, 1.9)); t.position.set(x1 + 0.25, 3.5, 0); } // small canopy
    { // brick segmental arch above, with a lamp
      const g = new THREE.Group(), pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.2 + 0.6 * i / 10); pts.push({ x: 1.3 * Math.cos(a) / Math.cos(Math.PI * 0.3) * 0.85, y: 4.15 + 0.5 * Math.sin(a) }); }
      g.add(polyline(pts, linea)); pon(g, frente, 0, 0);
      const l = add(new THREE.BoxGeometry(0.2, 0.3, 0.2)); l.position.set(x1 + 0.15, 4.35, 0);
    }
    pon(plaque(linea), frente, 0, 5.4);
    const SE = { axis: 'z', at: N.W / 2, sign: 1 } as const, NO = { axis: 'z', at: -N.W / 2, sign: -1 } as const;
    for (const x of [-2.6, 0.6, 3.8]) pon(ab({ w: 0.75, h: 2.4, kind: 'rect' }), SE, x, 1.5);
    pon(ab({ w: 0.95, h: 2.3, kind: 'rect', door: true }), SE, -5.6, 1.0); // the side door at the back
    for (const x of [-4.6, -1.4, 1.8, 5.0]) pon(ab({ w: 0.75, h: 2.4, kind: 'rect' }), NO, -x, 1.5);
  }
  { // the boulder by the front steps (photos)
    const r = outlined(new THREE.DodecahedronGeometry(0.9, 0), baseMat, inkLine); r.scale.set(1.5, 0.7, 1.1); r.position.set(x1 + 2.2, 0.5, -2.6); world.add(r);
  }

  /* ---------- the ground ---------- */
  const predio = ([[-37.6, 66.4], [89.2, 67.2], [93.2, 63.2], [93.9, -53.2], [90.0, -57.2], [-36.8, -58.1], [-40.8, -54.1], [-41.6, 62.4]] as [number, number][]).map(aLocal);
  world.add(polyline(predio.map(([x, z]) => V(x, 0.03, z)), softLine, true)); // the plot (OSM land use) with its footway
  const huella = (en: [number, number][]) => world.add(polyline(en.map(aLocal).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  huella([[-11.2, 47.9], [-18.0, 39.3], [-25.1, 44.8], [-18.4, 53.4]]); // other buildings on the plot (OSM)
  huella([[63.1, 7.9], [84.9, 7.8], [84.7, -53.8], [62.9, -53.7]]);
  senda(([[39.8, 76.6], [39.9, 67.2], [40.0, 59.4], [22.1, 59.4], [10.6, 55.5], [2.1, 49.9]] as [number, number][]).map(aLocal), 3); // drive from calle Primera Junta (OSM)
  senda([aLocal([2.1, 49.9]), [x1 + 1.2, 0]], 1.6); // path to the front, approximate
  const calles: [string, [number, number][]][] = [
    ['calle Primera Junta', [[-120, 75.5], [-49.3, 76.1], [39.8, 76.6], [140, 77.2]]],
    ['calle Cacique Nahuel-Pan', [[-120, -70.0], [-48.3, -69.7], [104.0, -68.8], [140, -68.6]]],
    ['calle Río Corintos', [[102.3, 120], [103.1, 77.0], [104.0, -68.8], [104.5, -110]]],
  ];
  for (const [nombre, en] of calles) {
    const pts = en.map(aLocal);
    senda(pts, 8, inkLine);
    const [a, b] = [pts[1], pts[2]];
    const r = rotulo(nombre, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.2, true); r.position.y = 0.3; r.material.opacity = 0.7;
  }
  { const [x, z] = aLocal([-23, 1.5]); arbol(x, z, 12); } // the big tree west of the chapel (aerial imagery), approximate

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Bethel', linea, hits: mallas(capilla), vuelo: { target: V(0, 3, 0), pos: V(26, 7, 14) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Bethel</h1>
  <dl class="datos"><dt>Primera capilla</dt><dd>1897, de madera y paja, cerca del río Percy</dd>
  <dt>Edificio actual</dt><dd>de ladrillo, terminado en 1910</dd>
  <dt>Planta</dt><dd>una sola nave de unos 14 × 8 m (OpenStreetMap), con un estrado y el púlpito del pastor; detrás está el vestry, la dependencia para el culto</dd></dl>
  <h2>Historia</h2>
  <p>Fue la primera capilla que levantaron los galeses en el valle 16 de Octubre. La de 1897 era una construcción sencilla de madera y paja junto al río Percy; el edificio de ladrillo que sigue en pie se levantó enfrente y se terminó en 1910.</p>
  <p>En Wikimedia Commons hay fotos antiguas de dominio público: la primera capilla ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel_Trevelin_ca.1897.jpg', 'hacia 1897')} y el edificio de ladrillo ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel,_Trevelin_ca.1910.jpg', 'hacia 1910')} y ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel_Trevelin_ca.1915.jpg', 'hacia 1915')}.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  const [pcx, pcz] = aLocal([26, 4]); // the plot's middle
  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(0, 3.5, 0), pos: V(34, 5, 12) },
      lateral: { nombre: 'Lateral', target: V(0, 3, 0), pos: V(-4, 8, 34) },
      planta: { nombre: 'Planta', ...desdeArriba([(pcx) / 2, (pcz) / 2], 205, sur(49.4)) },
    },
    relieve: { datos: terreno, eje: 49.4, d: [3.19, -2.73], lado: 8000 },
    vistaInicial: 'frente',
    intro: { target: V(0, 4, 0), pos: V(70, 18, 40) },
    limites: { x: [-90, 130], z: [-90, 110] }, distancia: [10, 210], enfoque: { d: 20, h: 18 },
    inicio: () => `<div class="kicker">Lugar · Trevelin, Chubut</div><h1>Capilla Bethel</h1>
  <p>La capilla galesa de Trevelin, en el valle 16 de Octubre, al pie de la cordillera. La primera, de 1897, era de madera y paja; el edificio de ladrillo actual se terminó en 1910.</p>
  <p>Con la de Esquel, es una de las capillas galesas fuera del valle inferior del Chubut.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla para ver su historia. La planta, el predio y las calles vienen de OpenStreetMap; las alturas, el frente y las ventanas se estimaron a partir de fotos. El árbol y el camino a la puerta tienen ubicación aproximada.</p>
  ${FUENTE}`,
  };
}
