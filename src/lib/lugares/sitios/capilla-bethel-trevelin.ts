/**
 * Capilla Bethel · Trevelin.
 * Local frame: x = the nave's axis towards the front (NE, 49.4° from East), z = towards SE, the
 * origin at the chapel's centre. Footprint from OpenStreetMap (way 1194044943, 14.3 × 8.2 m),
 * the plot from its religious land use (way 1247478876), streets from OSM; heights, the front and
 * the windows estimated from photos (Wikimedia Commons, 2014 and about 1915). No cemetery.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur } from '../geo';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/capilla-bethel-trevelin.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, baseMat, outlined, polyline, ext, house, chevron, opening, place, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c);
  const aLocal = marco(49.4, [3.19, -2.73]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Capilla_Bethel_(Trevelin)', 'Capilla Bethel (Trevelin)')}» (CC BY-SA 4.0), resumido`,
    `planta y predio: ${A('https://www.openstreetmap.org/way/1194044943', 'OpenStreetMap')} (ODbL)`,
    `escultura: Cholila Online, «${A('https://cholilaonline.ar/2015/05/sesquicentenario-buzzi-reconocio.html', 'Sesquicentenario: Buzzi reconoció a mujeres de la colectividad galesa e inauguró imponente escultura en Trevelin')}» (1 de mayo de 2015), resumido`,
    `formas: fotos de Wikimedia Commons, ${A('https://commons.wikimedia.org/wiki/File:Capilla_galesa.jpg', '2014')} (CC BY-SA 3.0) y ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel_Trevelin_ca.1915.jpg', 'hacia 1915')} (dominio público)`,
  ]);

  /* ---------- the chapel (finished 1910): one brick nave, front to the NE ---------- */
  const capilla = new THREE.Group();
  world.add(capilla);
  const linea = c.linea();
  const ladrillo = D.mat(0xe2b49c), tejado = D.mat(0xdf8f84), junta = new THREE.LineBasicMaterial({ color: 0xbd8c76 }), marron = D.mat(0x9a7466); // brick, a red iron roof (2014 photo)
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = ladrillo) => { const o = outlined(geo, mat, linea); capilla.add(o); return o; };
  // plan from OpenStreetMap; the heights, measured on photos against the plan: eave about 4 m, the roof rising about 2.2 m, a plinth of about 0.8 m
  const N = { L: 14.3, W: 8.2, eave: 4.0, ridge: 0 }, PL = 0.8, VS = [-1.75, 0.95, 3.75], VN = [-4.45, -1.75, 0.95, 3.75], PX = -5.2; // window and side-door places along the nave
  N.ridge = N.eave + (0.54 * N.W) / 2;
  const x0 = -N.L / 2, x1 = N.L / 2;
  {
    const alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
    add(alongX(ext(house(N.W, N.eave, N.ridge), N.L)).translate(x0, 0, 0));
    add(alongX(ext(chevron(N.W, N.eave, N.ridge, 0.35), N.L + 0.5)).translate(x0 - 0.25, 0.03, 0), tejado);
    D.costillas(capilla, x0 - 0.25, x1 + 0.25, N.W, N.eave, N.ridge, 0.35, 0.6);
    const b = add(new THREE.BoxGeometry(N.L + 0.06, PL, N.W + 0.06), D.mat(0xcbd3b6)); b.position.y = PL / 2; // tall plinth, painted pale green
    add(new THREE.BoxGeometry(N.L + 0.1, 0.12, N.W + 0.1), D.mat(0xcf8f80)).position.y = PL + 0.04; // the red band over it
    add(alongX(ext(house(N.W - 0.04, N.eave, N.ridge - 0.02), 0.025)).translate(x1, 0, 0), D.mat(0xf3dfca)); // the front is paler than the sides
    for (const [x, z] of [[x0, -N.W / 2], [x0, N.W / 2], [x1, -N.W / 2], [x1, N.W / 2]]) { const k = add(new THREE.BoxGeometry(0.5, N.eave - PL, 0.5)); k.position.set(x - Math.sign(x) * 0.15, PL + (N.eave - PL) / 2, z - Math.sign(z) * 0.15); } // brick corner pilasters
    // the front bay: two pilasters up to the eave, with a brick band across the gable
    for (const z of [-1.05, 1.05]) { const p = add(new THREE.BoxGeometry(0.22, N.eave - PL, 0.45)); p.position.set(x1 + 0.11, PL + (N.eave - PL) / 2, z); }
    for (const y of [N.eave - 0.15, N.eave + 0.05]) capilla.add(polyline([V(x1 + 0.04, y, -N.W / 2), V(x1 + 0.04, y, N.W / 2)], linea)); // brick dentil band
    capilla.add(polyline([V(x1 + 0.1, N.ridge + 0.15, 0), V(x1 + 0.1, N.ridge + 0.85, 0)], linea)); // finial
    // steps up to the door
    ([[1.2, 1], [0.8, 2], [0.4, 3]] as const).forEach(([d, k]) => { const s = add(new THREE.BoxGeometry(d, PL / 3, 2.4), baseMat); s.position.set(x1 + d / 2, ((k - 0.5) * PL) / 3, 0); });
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const pon = (o: THREE.Object3D, f: Parameters<typeof place>[2], u: number, y: number) => place(capilla, o, f, u, y);
    const frente = { axis: 'x', at: x1, sign: 1 } as const;
    pon(ab({ w: 1.4, h: 2.3, kind: 'rect', door: true }), frente, 0, PL); // wooden double door
    pon(ab({ w: 1.4, h: 0.4, kind: 'rect' }), frente, 0, PL + 2.4); // glazed transom
    { const t = add(new THREE.BoxGeometry(0.4, 0.07, 1.7)); t.position.set(x1 + 0.2, PL + 2.35, 0); } // small canopy
    { // brick segmental arch above, with a lamp
      const g = new THREE.Group(), pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.2 + 0.6 * i / 10); pts.push({ x: 1.3 * Math.cos(a) / Math.cos(Math.PI * 0.3) * 0.62, y: PL + 2.55 + 0.38 * Math.sin(a) }); }
      g.add(polyline(pts, linea)); pon(g, frente, 0, 0);
      const l = add(new THREE.BoxGeometry(0.2, 0.3, 0.2)); l.position.set(x1 + 0.15, N.eave + 0.4, 0);
    }
    const SE = { axis: 'z', at: N.W / 2, sign: 1 } as const, NO = { axis: 'z', at: -N.W / 2, sign: -1 } as const;
    for (const x of VS) pon(ab({ w: 0.9, h: 1.9, kind: 'rect' }), SE, x, 1.6);
    pon(ab({ w: 0.9, h: 2.1, kind: 'rect', door: true }), SE, PX, 0.05); // the side door at the back, at ground level: it cuts through the plinth
    for (const x of VN) pon(ab({ w: 0.9, h: 1.9, kind: 'rect' }), NO, -x, 1.6);
    const blanco = D.mat(0xf6f3ec);
    for (const x of VS) D.panel(capilla, SE, x, 0.74, 1.68, 1.74, blanco, softLine, 1, 3); // white sashes
    for (const x of VN) D.panel(capilla, NO, x, 0.74, 1.68, 1.74, blanco, softLine, 0, 8); // white shutters, closed
    for (const sg of [1, -1]) add(new THREE.CylinderGeometry(0.05, 0.05, N.eave - PL, 6), D.mat(0xd9dcdc)).position.set(x1 - 0.5, PL + (N.eave - PL) / 2, sg * (N.W / 2 + 0.09)); // downpipes
    add(new THREE.BoxGeometry(0.05, 0.42, 0.55), D.mat(0xe9c9a4)).position.set(x1 + 0.07, 2.1, -1.8); // the small board beside the door
    for (const z of [-0.62, 0.62]) add(new THREE.BoxGeometry(0.16, 2.3, 0.12)).position.set(PX + z * 0.95, 1.15, N.W / 2 + 0.06); // the side door's brick surround
    // brown frames and sills round the windows, a small round vent in the gable, hinted brick courses
    const marco2 = (x: number, sg: number) => { for (const [w, h, y] of [[1.2, 0.1, 3.55], [1.2, 0.1, 1.55]] as const) add(new THREE.BoxGeometry(w, h, 0.12), marron).position.set(x, y, sg * (N.W / 2 + 0.05)); for (const dx of [-0.5, 0.5]) add(new THREE.BoxGeometry(0.1, 2.0, 0.1), marron).position.set(x + dx, 2.55, sg * (N.W / 2 + 0.04)); };
    for (const x of VS) marco2(x, 1);
    for (const x of VN) marco2(x, -1);
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12).rotateZ(Math.PI / 2), D.mat(0xf3efe6)).position.set(x1 + 0.05, N.eave + 1.0, 0);
    D.hiladas(capilla, SE, x0 + 0.4, x1 - 0.4, PL + 0.2, N.eave - 0.2, 170, junta, 5, [...VS.map((x) => [x, 1.3, 1.5, 3.6] as [number, number, number, number]), [PX, 1.3, 0, 2.4]]);
    D.hiladas(capilla, NO, x0 + 0.4, x1 - 0.4, PL + 0.2, N.eave - 0.2, 170, junta, 9, VN.map((x) => [x, 1.3, 1.5, 3.6] as [number, number, number, number]));
    D.hiladas(capilla, frente, -N.W / 2 + 0.4, N.W / 2 - 0.4, PL + 0.2, N.ridge, 120, junta, 12, [[0, 2.6, PL, 3.9]], (u) => N.eave + (N.ridge - N.eave) * (1 - Math.abs(u) / (N.W / 2)));
    D.hiladas(capilla, { axis: 'x', at: x0, sign: -1 }, -N.W / 2 + 0.4, N.W / 2 - 0.4, PL + 0.2, N.ridge, 120, junta, 15, [], (u) => N.eave + (N.ridge - N.eave) * (1 - Math.abs(u) / (N.W / 2)));
  }
  { // the big dark rock beside the way in, a few metres from the steps (photos; place approximate)
    const r = outlined(new THREE.IcosahedronGeometry(1, 1), D.mat(0xa39c93), softLine); r.scale.set(1.1, 0.55, 0.85); r.rotation.y = 0.6; r.position.set(x1 + 5.5, 0.4, -5.5); world.add(r);
  }

  /* ---------- round the chapel: rough grass, the poplars behind, tufts (2014 photo; places approximate) ---------- */
  const campo = new THREE.Group(); world.add(campo);
  D.paño(campo, x0 - 14, x1 + 12, -16, 16, D.plano(0xe1e3c6), 0.04);
  const escultura = new THREE.Group(), lineaE = c.linea();
  const pino = (x: number, z: number, k: number) => { // a pine: trunk and three stacked cones
    campo.add(outlined(new THREE.CylinderGeometry(0.14 * k, 0.2 * k, 1.6 * k, 6).translate(x, 0.8 * k, z), D.mat(0xb7a592), softLine));
    [[1.9, 3.2, 2.6], [1.5, 2.8, 4.4], [1.0, 2.4, 6.0]].forEach(([r, h, y]) => campo.add(outlined(new THREE.ConeGeometry(r * k, h * k, 8).translate(x, y * k, z), D.mat(0xa3b697), softLine)));
  };
  for (const [x, z, k] of [[x1 - 1, -13, 1.2], [x1 + 3.5, -15, 1.35], [x1 - 5, -16, 1.1], [x1 + 7, -19, 1.25], [x1 + 1, -20, 1.0]]) pino(x, z, k); // the pines beside the front
  for (let i = 0; i < 4; i++) D.copa(campo, x0 - 6 + i * 3.2, -24 - (i % 2) * 2, 0.7 + (i % 3) * 0.08, 0xc9d3a6, 3.6); // poplars further back
  D.paño(campo, x1 + 0.4, x1 + 2.2, -15, -1.5, D.plano(0xe2dfd6), 0.07); // the concrete walk that reaches the front from the side
  { // the steel sculpture in the field in front (place approximate): a polished blade with a harp's strings in its
    // hollow, a dark openwork spike and a ring of dark plates, on a flagstone slab with two plaques
    const e = escultura; e.position.set(x1 + 52, 0, -22); e.rotation.y = -0.5; world.add(e);
    const acero = D.mat(0xdfe4e8), oscuro = D.mat(0x5a5f63), ea = (g: THREE.BufferGeometry, m: THREE.Material) => e.add(outlined(g, m, lineaE));
    ea(new THREE.BoxGeometry(2.8, 0.12, 2.8).translate(0, 0.06, 0), D.mat(D.PIEDRA));
    for (const [x, z] of [[-0.6, 0.9], [0.8, -0.3]]) ea(new THREE.BoxGeometry(1.0, 0.02, 0.45).translate(x, 0.13, z), D.mat(0xf6f3ec));
    const hoja = new THREE.Shape(); hoja.moveTo(0, 0); hoja.lineTo(0.6, 0); hoja.quadraticCurveTo(0.95, 1.8, 0.78, 3.3); hoja.quadraticCurveTo(0.35, 2.6, -0.12, 2.1); hoja.absarc(-0.12, 1.55, 0.55, Math.PI / 2, -Math.PI / 2, true); hoja.lineTo(0, 0);
    ea(new THREE.ExtrudeGeometry(hoja, { depth: 0.1, bevelEnabled: false, curveSegments: 14 }).translate(0, 0.12, -0.05), acero);
    for (const x of [-0.02, 0.1, 0.22, 0.34]) e.add(polyline([V(x, 1.15, 0), V(x + 0.05, 2.02 + x * 0.3, 0)], softLine)); // the strings
    ea(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.28, 0), new THREE.Vector2(-0.16, 0), new THREE.Vector2(-0.2, 1.9), new THREE.Vector2(-0.62, 3.05), new THREE.Vector2(-0.5, 1.9)]), { depth: 0.04, bevelEnabled: false }).translate(0, 0.12, -0.02), oscuro);
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, pl = outlined(new THREE.BoxGeometry(0.3, 0.24, 0.05), oscuro, lineaE); pl.position.set(-0.42 + Math.cos(a) * 0.36, 1.6 + Math.sin(a) * 0.36, 0.06); pl.rotation.z = a; e.add(pl); }
  }
  { // hints of snow on the field (illustrative): a few thin, uneven patches
    let q = 23; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }, nieve = D.plano(0xfbfbf8);
    for (const [cx, cz, r] of [[x1 + 14, 9, 4.5], [x1 + 24, -6, 6], [x1 + 9, -9, 3], [x0 - 8, 10, 5], [2, 13, 3.5], [x1 + 34, 8, 5], [x1 + 40, -14, 4], [-3, -12, 3], [x1 + 18, 20, 4]]) {
      const pts: [number, number][] = []; for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2, rr = r * (0.55 + al() * 0.6); pts.push([cx + Math.cos(a) * rr * 1.5, cz + Math.sin(a) * rr * 0.7]); }
      D.parche(campo, pts, nieve, 0.06);
    }
  }
  { let q = 17; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let k = 0; k < 40; k++) { const x = x0 - 12 + al() * 44, z = -15 + al() * 30; if (Math.abs(x) < N.L / 2 + 2.5 && Math.abs(z) < N.W / 2 + 2.5) continue; if (x > x1 && Math.abs(z) < 2.5) continue; D.mata(campo, x, z, 0.2 + al() * 0.25, k % 2 ? 0xd3cf9f : 0xc2c999); } }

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
  <dt>Medidas</dt><dd>planta de unos 14 × 8 m (OpenStreetMap); unos 4 m al alero y 6 m a la cumbrera, sobre un zócalo de unos 0,8 m (estimadas sobre fotos)</dd>
  <dt>Interior</dt><dd>una sola nave, con un estrado y el púlpito del pastor; detrás está el vestry, la dependencia para el culto</dd></dl>
  <h2>Historia</h2>
  <p>Fue la primera capilla que levantaron los galeses en el valle 16 de Octubre. La de 1897 era una construcción sencilla de madera y paja junto al río Percy; el edificio de ladrillo que sigue en pie se levantó enfrente y se terminó en 1910.</p>
  <p>En Wikimedia Commons hay fotos antiguas de dominio público: la primera capilla ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel_Trevelin_ca.1897.jpg', 'hacia 1897')} y el edificio de ladrillo ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel,_Trevelin_ca.1910.jpg', 'hacia 1910')} y ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel_Trevelin_ca.1915.jpg', 'hacia 1915')}.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  objeto({
    id: 'escultura', tipo: 'monumento', nombre: '«Latidos del Tiempo»', linea: lineaE, hits: mallas(escultura), vuelo: { target: V(x1 + 50, 1.9, -21), pos: V(x1 + 62, 2.8, -27) },
    ficha: () => `<div class="kicker">Escultura</div><h1>«Latidos del Tiempo»</h1>
  <dl class="datos"><dt>Autor</dt><dd>Sergio Owen</dd><dt>Inaugurada</dt><dd>2015, en la capilla Bethel</dd>
  <dt>Motivo</dt><dd>una de las diez esculturas emplazadas en Chubut por el sesquicentenario de la llegada de los colonos galeses</dd></dl>
  <p>La inauguró el gobernador de la provincia en un acto en la capilla, en el que también se reconoció a mujeres de la colectividad galesa.</p>
  <p>Es de metal: una hoja pulida con las cuerdas de un arpa en su hueco, una pieza oscura calada y un anillo de placas, sobre una base de lajas con dos placas.</p>
  <p class="ph">La nota no describe la obra: que la escultura dibujada es esa se deduce del lugar. La forma se tomó de fotos y está simplificada; su ubicación en el campo es aproximada.</p>
  ${FUENTE}`,
  });

  const [pcx, pcz] = aLocal([26, 4]); // the plot's middle
  return {
    toca: 'Tocá la capilla o la escultura.',
    vistas: {
      frente: { nombre: 'Frente', target: V(0, 3.5, 0), pos: V(34, 5, 12) },
      escultura: { nombre: 'La escultura', target: V(x1 + 50, 1.9, -21), pos: V(x1 + 62, 2.8, -27) },
      lateral: { nombre: 'Lateral', target: V(0, 3, 0), pos: V(-4, 8, 34) },
      planta: { nombre: 'Planta', ...desdeArriba([(pcx) / 2, (pcz) / 2], 205, sur(49.4)) },
    },
    relieve: { datos: terreno, eje: 49.4, d: [3.19, -2.73], lado: 8000, nieve: 65, sinVista: true },
    vistaInicial: 'frente',
    intro: { target: V(0, 4, 0), pos: V(70, 18, 40) },
    limites: { x: [-90, 130], z: [-90, 110] }, distancia: [10, 210], enfoque: { d: 20, h: 18 },
    inicio: () => `<div class="kicker">Lugar · Trevelin, Chubut</div><h1>Capilla Bethel</h1>
  <p>La capilla galesa de Trevelin, en el valle 16 de Octubre, al pie de la cordillera. La primera, de 1897, era de madera y paja; el edificio de ladrillo actual se terminó en 1910.</p>
  <p>Con la de Esquel, es una de las capillas galesas fuera del valle inferior del Chubut.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla para ver su historia. La planta, el predio y las calles vienen de OpenStreetMap; las alturas, el frente, las ventanas, los colores (ladrillo a la vista, techo de chapa roja) , los pinos, los álamos y la escultura «Latidos del Tiempo» del campo de enfrente se tomaron de fotos (ubicación aproximada). Las manchas de nieve del campo y de las alturas son ilustrativas. El árbol y el camino a la puerta tienen ubicación aproximada.</p>
  ${FUENTE}`,
  };
}
