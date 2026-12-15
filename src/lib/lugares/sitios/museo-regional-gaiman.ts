/**
 * Museo Histórico Regional · Gaiman, in the old railway station.
 * Local frame: x = along calle 28 de Julio (14° from East), z = away from the street (SSE), the origin at
 * the museum (OpenStreetMap node 2557858598). OpenStreetMap has no outline for the station: its size and
 * form (brick, a green iron gable roof, the veranda on posts along the street) come from a Commons photo
 * and are approximate. The street, the railway shed and the neighbouring buildings come from OSM.
 * No cemetery.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/museo-regional-gaiman.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, ext, house, chevron, opening, place, senda, rotulo, arbol, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(14.1, [0, 0]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Museo_hist%C3%B3rico_regional_de_Gaiman', 'Museo histórico regional de Gaiman')}» (CC BY-SA 4.0), resumido`,
    `ubicación, calle y edificios vecinos: ${A('https://www.openstreetmap.org/node/2557858598', 'OpenStreetMap')} (ODbL)`,
    `forma del edificio: ${A('https://commons.wikimedia.org/wiki/File:Estaci%C3%B3n-Gaiman-FCGR.jpg', 'foto de Gustavo9089 en Wikimedia Commons')} (CC BY-SA 3.0)`,
  ]);

  /* ---------- the station: brick walls, a green iron gable roof, a veranda along the street ---------- */
  const estacion = new THREE.Group(), linea = c.linea();
  world.add(estacion);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat) => { const o = outlined(geo, mat, linea); estacion.add(o); return o; };
  const E = { L: 16, W: 7, eave: 3.0, ridge: 4.7 }; // approximate (photo)
  const x0 = -E.L / 2, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
  add(alongX(ext(house(E.W, E.eave, E.ridge), E.L)).translate(x0, 0, 0));
  add(alongX(ext(chevron(E.W, E.eave, E.ridge, 0.3), E.L + 0.5)).translate(x0 - 0.25, 0.03, 0), roofMat);
  { // the veranda: a lean-to roof on posts, with its fringe
    const z1 = -E.W / 2, z2 = z1 - 2.6, y1 = E.eave - 0.15, y2 = 2.55, xa = x0 - 0.6, xb = x0 + E.L - 1.2;
    const g = new THREE.BufferGeometry().setFromPoints([V(xa, y1, z1), V(xb, y1, z1), V(xb, y2, z2), V(xa, y1, z1), V(xb, y2, z2), V(xa, y2, z2)]);
    g.computeVertexNormals();
    const techo = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: (roofMat as THREE.MeshLambertMaterial).color, side: THREE.DoubleSide })); estacion.add(techo);
    estacion.add(polyline([V(xa, y1, z1), V(xb, y1, z1), V(xb, y2, z2), V(xa, y2, z2), V(xa, y1, z1)], linea));
    const fleco: THREE.Vector3[] = [];
    for (let x = xa; x <= xb; x += 0.25) fleco.push(V(x, y2 - ((Math.round((x - xa) / 0.25) % 2) ? 0.18 : 0.02), z2 - 0.01));
    estacion.add(polyline(fleco, softLine));
    for (let x = xa + 0.3; x <= xb; x += (xb - xa - 0.6) / 4) add(new THREE.BoxGeometry(0.16, y2, 0.16).translate(x, y2 / 2, z2 + 0.1), baseMat);
    add(new THREE.BoxGeometry(xb - xa, 0.15, 2.8).translate((xa + xb) / 2, 0.075, z1 - 1.4), baseMat); // the platform-like sidewalk under it
  }
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const frente = { axis: 'z', at: -E.W / 2, sign: -1 } as const, lado = { axis: 'x', at: E.L / 2, sign: 1 } as const;
    for (const [u, door] of [[5.6, false], [1.6, true], [-1.6, false], [-5.4, true]] as [number, boolean][]) place(estacion, ab(door ? { w: 1.0, h: 2.2, kind: 'rect', door: true } : { w: 1.1, h: 1.5, kind: 'rect' }), frente, u, door ? 0.15 : 0.9);
    place(estacion, ab({ w: 0.8, h: 1.4, kind: 'rect' }), lado, 0, 1.0);
  }

  /* ---------- around it ---------- */
  const huella = (en: EN[], alto = 0, g?: THREE.Group, ln?: THREE.LineBasicMaterial) => {
    const pts = en.map(L);
    if (!alto) { world.add(polyline(pts.map(([x, z]) => V(x, 0.03, z)), softLine, true)); return; }
    const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    g!.add(outlined(new THREE.ExtrudeGeometry(sh, { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2), wallMat, ln!));
  };
  const galpon = new THREE.Group(), lineaG = c.linea(); world.add(galpon);
  huella([[-69.6, -12.6], [-27.8, -2.7], [-24.8, -15.0], [-66.6, -24.9]], 5, galpon, lineaG); // Galpón del Ferrocarril (OSM, historic)
  { const [x, z] = L([-47, -14]); const r = rotulo('Galpón del Ferrocarril', x, z, 1.8, true); r.position.y = 7; }
  for (const h of [
    [[9.9, -64.1], [33.0, -58.3], [42.2, -93.6], [19.0, -99.5]],
    [[37.1, -58.2], [61.5, -51.7], [65.3, -65.4], [70.1, -83.3], [70.9, -86.3], [46.4, -92.8]],
    [[-29.5, -24.7], [-35.1, -32.7], [-26.4, -38.8], [-20.8, -30.9]],
  ] as EN[][]) huella(h);
  senda(([[-133.8, -21.6], [-22.1, 5.5], [-15.1, 7.2], [99.8, 36.2]] as EN[]).map(L), 9, inkLine);
  { const [x, z] = L([45, 25]); const r = rotulo('calle 28 de Julio', x, z, 2, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  for (const [e, n] of [[-14, 2], [-16, -8], [13, 6], [6, -14]] as EN[]) { const [x, z] = L([e, n]); arbol(x, z, 11); } // trees, illustrative

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'estacion', tipo: 'edificio', nombre: 'La vieja estación', linea, hits: mallas(estacion), vuelo: { target: V(0, 2.2, -1), pos: V(13, 8, -26) },
    ficha: () => `<div class="kicker">Edificio</div><h1>La vieja estación</h1>
  <dl class="datos"><dt>Fue</dt><dd>estación del Ferrocarril Central del Chubut</dd><dt>Museo aquí desde</dt><dd>fines de 1966</dd>
  <dt>Colección</dt><dd>más de 3000 objetos y documentos</dd></dl>
  <h2>El museo</h2>
  <p>El museo se inauguró el 22 de octubre de 1960, por iniciativa del director de Cultura de la provincia, el profesor Virgilio Zampini, en el edificio del Colegio Camwy. Cuando el Ferrocarril Central del Chubut dejó de funcionar, en 1961, la estación pasó a la provincia, que la cedió a la municipalidad; ésta la prestó a la Asociación Galesa de Educación y Cultura Camwy, que mudó allí el museo a fines de 1966.</p>
  <p>Guarda fotografías de los primeros pobladores, los planos oficiales de la colonia de 1886 con sus proyectos de canales, títulos de la Compañía Mercantil del Chubut, muebles y restos de la casa de Lewis Jones destruida por la inundación de 1899, sillas y coronas bárdicas de los Eisteddfod, objetos de impresión del periódico Y Drafod, el libro de actas del Tribunal de Justicia de la colonia y cálices de las capillas del siglo XIX. Tiene hemeroteca y una biblioteca con libros en galés.</p>
  <p class="ph">El mapa abierto no tiene la planta de la estación: tamaño y forma se tomaron de una foto (ubicación aproximada).</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'galpon', tipo: 'edificio', nombre: 'Galpón del Ferrocarril', linea: lineaG, hits: mallas(galpon), vuelo: { target: V(L([-47, -14])[0], 2, L([-47, -14])[1]), pos: V(-30, 18, -40) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Galpón del Ferrocarril</h1>
  <p>OpenStreetMap registra junto a la estación el viejo galpón del ferrocarril, marcado como edificio histórico. Su planta viene de ese mapa; la altura se dibujó a ojo, como un volumen simple.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la estación o el galpón.',
    vistas: {
      frente: { nombre: 'Desde la calle', target: V(0, 2.2, -1), pos: V(15, 9, -30) },
      conjunto: { nombre: 'Con el galpón', target: V(-20, 1, 0), pos: V(25, 35, -60) },
      planta: { nombre: 'Planta', ...desdeArriba([-15, 10], 160, sur(14.1)) },
    },
    relieve: { datos: terreno, eje: 14.1, lado: 900 },
    vistaInicial: 'frente',
    intro: { target: V(-10, 2, 0), pos: V(40, 35, -70) },
    limites: { x: [-120, 120], z: [-60, 140] }, distancia: [6, 300], enfoque: { d: 20, h: 9 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Museo Histórico Regional</h1>
  <p>También llamado Museo Regional Galés: el museo de la municipalidad de Gaiman, sostenido también por la Asociación Galesa de Educación y Cultura Camwy, funciona desde 1966 en la vieja estación del Ferrocarril Central del Chubut. Reúne la historia de Gaiman y de la colonia galesa.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la estación o el galpón. La ubicación, la calle y los edificios vecinos vienen de OpenStreetMap; la forma de la estación, de una foto de Wikimedia Commons. Los árboles son ilustrativos.</p>
  ${FUENTE}`,
  };
}
