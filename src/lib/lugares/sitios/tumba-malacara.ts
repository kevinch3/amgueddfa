/**
 * Tumba de Malacara · Trevelin: the grave of John Daniel Evans's horse.
 * Local frame: x = East, z = South, the origin at the grave (OpenStreetMap node 1684103937). The museum
 * building, the lane, fences and the plot come from OpenStreetMap. No cemetery.
 *
 * Measure check: there is NO yardstick here. No open photo of the grave was found; its look was read from a
 * visitor's picture that is not open and is not reproduced. What that picture settles: the inscription is
 * cut in capitals inside a ruled rectangle on the face of a dark boulder overgrown with ivy; beside it, to
 * the right, a smaller stone leans back and carries a dark plaque; ferns and broad-leaved plants grow round
 * them. The sizes are a guess that fits the lettering (a panel about 1.2 × 0.95 m for nine lines of
 * hand-height capitals, on a rock about 2.1 m wide and 1.4 m tall), and which way the rock faces is unknown
 * (drawn towards the lane). The wooden sign, the conifers and the planting are illustrative.
 */
import * as THREE from 'three';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { piezas } from '../piezas';
import { desdeArriba, sur } from '../geo';
import terreno from '../terrenos/tumba-malacara.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: EN): [number, number] => [e, -n];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, outlined, polyline, senda, rotulo, mallas, objeto, FUENTES } = c;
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
    add(roca.translate(0, 0.2, 0), new THREE.MeshLambertMaterial({ color: 0xcbc7be, flatShading: true }));
    // the inscription, cut in capitals inside a ruled rectangle (wording: OpenStreetMap)
    const cv = document.createElement('canvas'); cv.width = 600; cv.height = 470;
    const g = cv.getContext('2d')!; g.fillStyle = '#85817a'; g.fillRect(0, 0, 600, 470); g.strokeStyle = '#f4f1ea'; g.lineWidth = 6; g.strokeRect(8, 8, 584, 454);
    g.fillStyle = '#f4f1ea'; g.font = '600 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['AQUI YACEN LOS', 'RESTOS DE MI CABALLO', 'EL MALACARA QUE ME', 'SALVO LA VIDA EN EL ATA', 'QUE DE LOS INDIOS EN EL VA', 'LLE DE LOS MARTIRES EL 4', '3 84 AL REGRESARME', 'DE LA CORDILLERA', 'R I P    JOHN D EVANS'].forEach((t, k) => g.fillText(t, 300, 44 + k * 48, 560));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.94), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); panel.position.set(-0.1, 0.78, 0.335); tumba.add(panel);
    // the smaller stone beside it, leaning back, with its dark plaque
    const losa = add(new THREE.BoxGeometry(0.8, 0.62, 0.16), new THREE.MeshLambertMaterial({ color: 0xcfcbc2 })); losa.rotation.x = -0.5; losa.position.set(1.5, 0.36, 0.35);
    const placa = add(new THREE.BoxGeometry(0.6, 0.44, 0.03), new THREE.MeshLambertMaterial({ color: 0x6b6a66 })); placa.rotation.x = -0.5; placa.position.set(1.5, 0.4, 0.44);
  }
  const P = piezas(c);
  { // ivy over the rock, ferns and broad leaves round it (illustrative)
    for (const [k, [x, y, z, e]] of ([[-0.6, 1.22, -0.45, 0.55], [0.3, 1.26, -0.5, 0.6], [0.95, 1.0, -0.35, 0.5], [-1.1, 0.8, -0.3, 0.45], [0.1, 0.95, -0.85, 0.7]] as number[][]).entries()) P.poner(tumba, P.mata(k), x, y, z, k, e);
    for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 1.7 + (k % 4) * 0.45; if (Math.sin(a) > 0.2 && Math.abs(Math.cos(a) * r) < 1.6) continue; P.poner(tumba, k % 3 ? P.pasto(k) : P.mata(k + 1), Math.cos(a) * r, 0, Math.sin(a) * r, k, k % 3 ? 1.6 : 0.45); }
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
  for (const [k, [x, z, a]] of ([[5, -6, 11], [-9, 13, 13], [8, 6, 9], [-14, -12, 14], [12, -16, 12]] as [number, number, number][]).entries()) P.poner(world, P.pino(k), x, 0, z, k, a); // conifers of the garden, illustrative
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
  ${FUENTE}`,
  });
  objeto({
    id: 'museo', tipo: 'edificio', nombre: 'Museo Cartref Taid', linea: lineaM, hits: mallas(museo), vuelo: { target: V(-44, 2, -12), pos: V(-20, 14, 10) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Museo Cartref Taid</h1>
  <p>OpenStreetMap registra junto a la tumba el Museo Cartref Taid. La planta del edificio viene de ese mapa; su altura y su techo no están en ninguna fuente abierta y se dibujaron como un volumen simple.</p>
  ${FUENTE}`,
  });

  return {
    ambiente: { zona: 'cordillera' },
    toca: 'Tocá la tumba o el museo.',
    vistas: {
      frente: { target: V(0, 0.8, 0.3), pos: V(-5.2, 1.7, 1.2) },
      planta: desdeArriba([-20, -5], 150, sur()),
    },
    relieve: { datos: terreno, eje: 0, lado: 1000 },
    intro: { target: V(-10, 1, -5), pos: V(25, 30, 45) },
    limites: { x: [-140, 120], z: [-140, 120] }, distancia: [3, 260], enfoque: { d: 8, h: 5 },
    inicio: () => `<div class="kicker">Lugar · Trevelin, Chubut</div><h1>Tumba de Malacara</h1>
  <p>La tumba del caballo que salvó a John Daniel Evans en el Valle de los Mártires, en 1884. Evans lo enterró en Trevelin en 1909, bajo una piedra con una inscripción, que hoy es uno de los atractivos del pueblo.</p>
  ${FUENTE}`,
  };
}
