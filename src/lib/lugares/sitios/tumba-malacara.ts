/**
 * Tumba de Malacara · Trevelin: the grave of John Daniel Evans's horse.
 * Local frame: x = East, z = South, the origin at the grave (OpenStreetMap node 1684103937). The museum
 * building, the lane, fences and the plot come from OpenStreetMap; the rock, the plaque, the sign and the
 * garden are drawn from photos (sizes and which way the rock faces are approximate). No cemetery.
 */
import * as THREE from 'three';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { desdeArriba, sur } from '../geo';
import terreno from '../terrenos/tumba-malacara.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: EN): [number, number] => [e, -n];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Malacara_(caballo)', 'Malacara (caballo)')}» (CC BY-SA 4.0), resumido`,
    `ubicación, inscripción, museo y entorno: ${A('https://www.openstreetmap.org/node/1684103937', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the grave: a big rock with the painted inscription, and a plaque on a low slab ---------- */
  const tumba = new THREE.Group(), linea = c.linea();
  world.add(tumba);
  tumba.rotation.y = -Math.PI / 2; // the inscription (local +z) faces west, towards the lane (approximate)
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = baseMat) => { const o = outlined(geo, mat, linea, 30); tumba.add(o); return o; };
  {
    const roca = new THREE.DodecahedronGeometry(1, 1);
    const p = roca.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) { // flatten the front so the inscription has a face, and squash it into a slab-like boulder
      const x = p.getX(k) * 1.05, y = Math.max(p.getY(k), -0.55) * 0.75 + 0.45, z = Math.min(p.getZ(k), 0.55) * 0.55;
      p.setXYZ(k, x, y, z);
    }
    roca.computeVertexNormals();
    add(roca.translate(0, 0.2, 0));
    // the painted lettering, as ruled lines on the face
    for (let r = 0; r < 7; r++) { const y = 1.15 - r * 0.13, w = r === 6 ? 0.35 : 0.75; tumba.add(polyline([V(-w, y, 0.33), V(w, y, 0.33)], inkLine)); }
    const losa = add(new THREE.BoxGeometry(0.9, 0.35, 0.6).translate(1.45, 0.18, 0.15), wallMat); losa.rotation.x = 0; // low slab
    add(new THREE.BoxGeometry(0.62, 0.04, 0.42).translate(1.45, 0.38, 0.15), roofMat); // the dark plaque on it
  }
  // the wooden sign on a post, a few metres off
  const cartel = new THREE.Group(), lineaC = c.linea();
  world.add(cartel); cartel.position.set(-2.4, 0, -3.6);
  for (const [geo, mat] of [
    [new THREE.CylinderGeometry(0.12, 0.15, 3.2, 8).translate(0, 1.6, 0), baseMat],
    [new THREE.BoxGeometry(1.5, 0.28, 0.05).translate(0.1, 1.85, 0.15), wallMat],
    [new THREE.BoxGeometry(1.4, 0.28, 0.05).translate(0.05, 1.45, 0.15), wallMat],
  ] as [THREE.BufferGeometry, THREE.Material][]) cartel.add(outlined(geo, mat, lineaC));
  cartel.rotation.y = -Math.PI / 2; // boards face west, like the rock

  /* ---------- the museum building, the lane, fences, garden ---------- */
  const museo = new THREE.Group(), lineaM = c.linea();
  world.add(museo);
  {
    const planta: EN[] = [[-36.1, 3.8], [-48.6, -1.0], [-54.3, 13.6], [-45.0, 17.1], [-46.7, 21.5], [-35.8, 25.7], [-33.3, 19.3], [-41.0, 16.3]];
    const sh = new THREE.Shape(planta.map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 3.6, bevelEnabled: false }).rotateX(-Math.PI / 2);
    museo.add(outlined(geo, wallMat, lineaM));
    const r = rotulo('Museo Cartref Taid', -44, -12, 2.2, true); r.position.y = 6;
  }
  senda(([[-19.4, 18.2], [-1.9, -18.5], [-2.2, -23.0], [-3.4, -26.8], [-34.7, -63.8]] as EN[]).map(L), 3); // the lane (OSM service road)
  senda(([[-1.9, -18.5], [17.3, -32.4], [23.5, -34.3], [29.5, -29.3], [42.8, 2.6]] as EN[]).map(L), 3);
  for (const f of [
    [[-57.7, -33.4], [-41.8, -21.7], [-90.3, 27.8]],
    [[112.8, 66.3], [96.9, 82.0], [29.2, 148.4], [-90.3, 27.8]],
  ] as EN[][]) world.add(polyline(f.map(L).map(([x, z]) => V(x, 0.6, z)), softLine)); // fences (OSM)
  for (const [x, z, a] of [[5, -6, 11], [-9, 13, 13], [8, 6, 9], [-14, -12, 14], [12, -16, 12]] as [number, number, number][]) arbol(x, z, a); // conifers of the garden, illustrative
  const calle = (([[-130.4, -5.2], [-120.8, 2.4], [-49.9, 75.6], [2.6, 129.8]] as EN[]).map(L));
  senda(calle, 10, inkLine);
  { const r = rotulo('avenida 9 de Julio', -95, -45, 2.6, true); r.position.y = 0.3; r.material.opacity = 0.7; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'tumba', tipo: 'monumento', nombre: 'Tumba de Malacara', linea, hits: mallas(tumba), vuelo: { target: V(0, 0.8, 0), pos: V(-5, 2.2, 1.5) },
    ficha: () => `<div class="kicker">Tumba</div><h1>Tumba de Malacara</h1>
  <dl class="datos"><dt>Caballo</dt><dd>Malacara (c. 1878–1909)</dd><dt>Su jinete</dt><dd>John Daniel Evans</dd></dl>
  <p>Malacara murió en 1909, con 31 años. John Daniel Evans lo enterró aquí, en Trevelin, y escribió sobre la piedra:</p>
  <blockquote>«Aquí yacen los restos de mi caballo Malacara, que me salvó la vida en el Ataque de los indios en el Valle de los Mártires 03/04/1884 al regresarme de la cordillera. RIP, John Daniel Evans»</blockquote>
  <p>Era el caballo con que Evans escapó en 1884, en el Valle de los Mártires, saltando una cuesta empinada sobre un cañón que sus perseguidores no se animaron a cruzar.</p>
  <p class="ph">La piedra, la placa y el cartel se dibujaron a partir de fotos: tamaños y orientación aproximados.</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'museo', tipo: 'edificio', nombre: 'Museo Cartref Taid', linea: lineaM, hits: mallas(museo), vuelo: { target: V(-44, 2, -12), pos: V(-20, 14, 10) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Museo Cartref Taid</h1>
  <p>OpenStreetMap registra junto a la tumba el Museo Cartref Taid. La planta del edificio viene de ese mapa; su altura y su techo no están en ninguna fuente abierta y se dibujaron como un volumen simple.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la tumba o el museo.',
    vistas: {
      tumba: { nombre: 'La tumba', target: V(0, 0.8, 0), pos: V(-6.5, 2.6, 2.5) },
      jardin: { nombre: 'El jardín', target: V(-18, 1, -6), pos: V(14, 18, 30) },
      planta: { nombre: 'Planta', ...desdeArriba([-20, -5], 150, sur()) },
    },
    relieve: { datos: terreno, eje: 0, lado: 1000 },
    vistaInicial: 'tumba',
    intro: { target: V(-10, 1, -5), pos: V(25, 30, 45) },
    limites: { x: [-140, 120], z: [-140, 120] }, distancia: [3, 260], enfoque: { d: 8, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Trevelin, Chubut</div><h1>Tumba de Malacara</h1>
  <p>La tumba del caballo que salvó a John Daniel Evans en el Valle de los Mártires, en 1884. Evans lo enterró en Trevelin en 1909, bajo una piedra con una inscripción, que hoy es uno de los atractivos del pueblo.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la tumba o el museo. La ubicación de la tumba, el texto de la inscripción, el museo, el camino y los cercos vienen de OpenStreetMap. La piedra y el cartel se dibujaron a partir de fotos; los árboles son ilustrativos (ubicación aproximada).</p>
  ${FUENTE}`,
  };
}
