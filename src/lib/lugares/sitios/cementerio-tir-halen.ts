/**
 * Cementerio de Tir Halen · Veintiocho de Julio.
 * Local frame: x = the cemetery's long axis towards the entrance (NNW, towards the road),
 * z = towards the NE. Outline from OpenStreetMap (way 442751481, «Cementerio Tyr Halen»); the
 * entrance, the small building, the fenced square, the path and the trees are placed
 * approximately. There is no chapel beside the cemetery. Tombs are samples until real data arrives.
 */
import * as THREE from 'three';
import { marco, desdeArriba } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/cementerio-tir-halen.json';

const GATE_Z = -3, GATE_W = 3.6;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, outlined, polyline, opening, casita, arbol, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const aLocal = marco(109.45);
  const P = ([[-95.7, 66.6], [34.6, 108.4], [96.4, -66.6], [-32.5, -117.6]] as [number, number][]).map(aLocal);
  const FUENTE = FUENTES([
    `relieve: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a> (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    'Wikipedia en español, «<a href="https://es.wikipedia.org/wiki/Tyr_Halen" target="_blank" rel="noopener">Tyr Halen</a>» y «<a href="https://es.wikipedia.org/wiki/Veintiocho_de_Julio" target="_blank" rel="noopener">Veintiocho de Julio</a>» (CC BY-SA 4.0), resumidos',
    'contorno: <a href="https://www.openstreetmap.org/way/442751481" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)',
    'M. Pelegrin y C. Forgione, «Patrimonio fúnebre vivencial de cementerios galeses del valle inferior del Chubut», <i>Anuario de Investigación USAL</i> 3 (2016)',
    'entrada, casilla, senda y árboles: ubicación aproximada',
  ]);

  /* ---------- boundary, with the entrance on the road side ---------- */
  function muro(a: [number, number], b: [number, number], h = 1.8) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.1) return;
    const o = outlined(new THREE.BoxGeometry(L, h, 0.3), wallMat, inkLine);
    o.position.set((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2);
    o.rotation.y = -Math.atan2(dz, dx);
    world.add(o);
  }
  {
    const [W, N] = [P[0], P[1]], xEn = (z: number) => W[0] + ((N[0] - W[0]) * (z - W[1])) / (N[1] - W[1]); // the front runs from W to N
    const g0: [number, number] = [xEn(GATE_Z - GATE_W / 2), GATE_Z - GATE_W / 2], g1: [number, number] = [xEn(GATE_Z + GATE_W / 2), GATE_Z + GATE_W / 2];
    muro(W, g0); muro(g1, N); muro(P[1], P[2]); muro(P[2], P[3]); muro(P[3], P[0]);
    for (const g of [g0, g1]) { const o = outlined(new THREE.BoxGeometry(0.55, 2.3, 0.55), wallMat, inkLine); o.position.set(g[0], 1.15, g[1]); world.add(o); }
    const gx = (g0[0] + g1[0]) / 2; // barred gate
    world.add(polyline([V(gx, 1.6, g0[1]), V(gx, 1.6, g1[1])], inkLine));
    for (let k = 1; k < 12; k++) { const z = g0[1] + (k * GATE_W) / 12; world.add(polyline([V(gx, 0, z), V(gx, 1.6, z)], softLine)); }
  }

  /* ---------- small building by the entrance (about 8 × 4.5 m, with a smaller block beside it) ---------- */
  const casLine = c.linea(), casilla = new THREE.Group();
  world.add(casilla);
  casita(casilla, casLine, { x: 89.4, z: 7.4, largo: 8, ancho: 4.5, alero: 2.6, rot: Math.PI / 2 });
  { const b = outlined(new THREE.BoxGeometry(3.5, 2.4, 3.5), wallMat, casLine); b.position.set(89.4, 1.2, 13.3); casilla.add(b); }
  {
    const d = opening({ w: 1.0, h: 2.1, kind: 'rect', door: true }, casLine); d.position.set(87.1, 0, 7.4); d.rotation.y = -Math.PI / 2; casilla.add(d);
    for (const z of [5, 9.8]) { const w = opening({ w: 0.9, h: 0.9, kind: 'rect' }, casLine); w.position.set(87.1, 1.2, z); w.rotation.y = -Math.PI / 2; casilla.add(w); }
  }

  /* ---------- fenced square left of the entrance (about 12 m a side) ---------- */
  const recLine = c.linea(), recinto = new THREE.Group();
  world.add(recinto);
  {
    const cx = 80.5, cz = -10.8, h = 6, H = 1.2, q: [number, number][] = [[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]];
    recinto.add(polyline(q.map(([x, z]) => V(x, H, z)), recLine, true));
    recinto.add(polyline(q.map(([x, z]) => V(x, 0.03, z)), recLine, true));
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4];
      for (let k = 0; k < 6; k++) { const x = a[0] + ((b[0] - a[0]) * k) / 6, z = a[1] + ((b[1] - a[1]) * k) / 6; recinto.add(polyline([V(x, 0, z), V(x, H, z)], recLine)); }
    }
    // an invisible volume, so the whole square can be touched
    const vol = new THREE.Mesh(new THREE.BoxGeometry(2 * h, H, 2 * h), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    vol.position.set(cx, H / 2, cz);
    recinto.add(vol);
  }

  /* ---------- central path with cypresses, and trees along the south-west wall ---------- */
  senda([[96, GATE_Z], [-96, GATE_Z]], 3);
  for (let x = 82; x > -95; x -= 14) arbol(x, GATE_Z + 2.8, 7.5);
  for (let x = 84; x > -95; x -= 19) arbol(x, -65.5, 6.5);
  for (const x of [78, 60, 22]) arbol(x, 52, 7);

  /* ---------- the dirt road and the track to the west (OpenStreetMap) ---------- */
  {
    const xc = (z: number) => 101.9 - z * 0.0168;
    for (const s of [-3.5, 3.5]) world.add(polyline([V(xc(-170) + s, 0.02, -170), V(xc(240) + s, 0.02, 240)], softLine));
    const r = rotulo('camino de tierra', xc(48), 48, 1.6, true); r.position.y = 0.3; r.material.opacity = 0.7;
  }
  senda([[100, -82.6], [-95.7, -77.9]], 3);

  /* ---------- sign towards Capilla Bethel (Tir Halen), 2.4 km to the NW ---------- */
  const betLine = c.linea(), cartel = new THREE.Group();
  world.add(cartel);
  {
    const px = 97, pz = -13, ang = Math.atan2(-659.6, 2283.3); // bearing to the chapel in the local frame
    const post = outlined(new THREE.BoxGeometry(0.14, 2.7, 0.14), wallMat, betLine); post.position.set(px, 1.35, pz); cartel.add(post);
    const s = new THREE.Shape(); // an arrow-shaped board
    s.moveTo(0, -0.25); s.lineTo(1.7, -0.25); s.lineTo(2.05, 0); s.lineTo(1.7, 0.25); s.lineTo(0, 0.25); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }); geo.translate(0, 0, -0.03);
    const tabla = outlined(geo, wallMat, betLine); tabla.position.set(px, 2.3, pz); tabla.rotation.y = -ang; cartel.add(tabla);
    const r = rotulo('Capilla Bethel · 2,4 km', px, pz, 0.5); r.position.y = 3.0; r.material.opacity = 0.65;
    world.remove(r); cartel.add(r);
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'casilla', tipo: 'edificio', nombre: 'Casilla de la entrada', linea: casLine, hits: mallas(casilla), vuelo: { target: V(88, 2, 6), pos: V(116, 9, 24) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Casilla de la entrada</h1>
  <p>Construcción chica contra el cerco del frente, al lado del portón, con un cuerpo menor pegado.</p>
  <dl class="datos"><dt>Medidas</dt><dd>unos 8 × 4,5 m, aproximadas</dd><dt>Uso</dt><dd class="ph">[a completar]</dd><dt>Año</dt><dd class="ph">[a completar]</dd></dl>
  ${FOTOS(2)}${FUENTE}`,
  });
  objeto({
    id: 'recinto', tipo: 'sector', nombre: 'Recinto cercado', linea: recLine, hits: mallas(recinto), vuelo: { target: V(80, 1, -10), pos: V(104, 14, -24) },
    ficha: () => `<div class="kicker">Sector</div><h1>Recinto cercado</h1>
  <p>Un cuadrado cercado de unos 12 m de lado, a la izquierda de la entrada. Todavía no sabemos qué guarda.</p>
  <p class="ph">[¿Sector antiguo, panteón familiar, osario? Dato a completar con la comunidad.]</p>
  ${FOTOS(1)}${FUENTE}`,
  });
  objeto({
    id: 'bethel', tipo: 'cartel', nombre: 'Capilla Bethel (Tir Halen) · a 2,4 km', linea: betLine, hits: [...mallas(cartel), ...cartel.children.filter((o) => (o as THREE.Sprite).isSprite)], vuelo: { target: V(96, 2, -12), pos: V(113, 5, -5) },
    ficha: () => `<div class="kicker">Capilla cercana · a 2,4 km</div><h1>Capilla Bethel (Tir Halen)</h1>
  <p>No hay capilla junto al cementerio. La capilla galesa más cercana es Bethel, en el valle, a unos 2,4 km al noroeste.</p>
  <dl class="datos"><dt>Construcción</dt><dd>1901</dd><dt>Congregación</dt><dd>Protestantes Unidos del Valle</dd></dl>
  <p class="ph">[Cuando la capilla tenga su propia vista, este cartel lleva a ella.]</p>
  ${FOTOS(2)}${FUENTES(['Wikipedia en español, «<a href="https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut" target="_blank" rel="noopener">Capillas galesas en el valle inferior del río Chubut</a>» (CC BY-SA 4.0)'])}`,
  });

  return {
    toca: 'Tocá un cuadro, la entrada o el cartel.',
    cementerio: {
      poligono: P, celda: 12.5, filas: 'ABCDEFGHIJK', x1: 93, z0: -69.4, ncol: 15, nrow: 11, grilla: 'provisoria', rotulo: 4.5,
      semilla: 1901, densidad: (_cx, cz) => (cz < -3 ? 0.8 : 0.12), maxTumbas: 9, // most graves south-west of the path
      libre: (x, z) => Math.abs(z - GATE_Z) > 2.8 && !(x > 72 && x < 88 && z > -18.5 && z < -3) && !(x > 85 && z > 3 && z < 16), // path, fenced square, building
    },
    vistas: {
      entrada: { nombre: 'Entrada', target: V(86, 3, -2), pos: V(128, 5, -18) }, // standing on the road, facing the entrance
      cementerio: { nombre: 'Cementerio', target: V(-5, 0, -5), pos: V(-215, 150, -165) },
      planta: { nombre: 'Planta', ...desdeArriba([-3, 0], 430, [1, 0]) }, // from above, the entrance at the bottom
    },
    relieve: { datos: terreno, eje: 109.45, lado: 1000 },
    vistaInicial: 'entrada',
    intro: { target: V(88, 3, 6), pos: V(175, 14, 70) },
    limites: { x: [-110, 125], z: [-95, 95] }, distancia: [12, 480], enfoque: { d: 30, h: 34 },
    inicio: () => `<div class="kicker">Lugar · 28 de Julio, Chubut</div><h1>Cementerio de Tir Halen</h1>
  <p>Es el cementerio de Veintiocho de Julio, en Tir Halen, la zona rural del extremo oeste del valle inferior del Chubut. En galés el nombre quiere decir «tierra salada», por el salitre del suelo; en el siglo XIX ahí terminaba la colonia galesa.</p>
  <p>Está en el borde del valle, donde empieza la barda, con un cerco alrededor y la entrada sobre un camino de tierra. Un equipo de la Universidad del Salvador relevó sus lápidas y epitafios galeses, junto con los de Moriah y Dolavon.</p>
  <p>No tiene capilla al lado: la más cercana es Bethel (Tir Halen), en el valle, a unos 2,4 km.</p>
  <h2>Cómo se lee</h2>
  <p><b>1.</b> El cementerio está dividido en cuadros de 12,5 × 12,5 m: una letra por fila (la A contra el cerco del suroeste) y un número por columna, desde la entrada. Es una grilla provisoria, hasta conocer el plano del cementerio si lo hay.</p>
  <p><b>2.</b> Los cuadros dorados tienen tumbas registradas. Por ahora son tumbas de ejemplo.</p>
  <p><b>3.</b> Tocá un cuadro para acercarte y ver quiénes están ahí, sus fotos y su historia. La casilla, el recinto cercado y el cartel a la capilla Bethel también se pueden tocar.</p>
  ${FUENTE}`,
  };
}
