/**
 * Capilla Salem (1912), La Angostura, west of Gaiman.
 * Local frame: x = towards Avenida Fontana (NW, 134.8° from East), z = 90° to its right (NE); the origin at
 * the OpenStreetMap point (node 2531698047), which has no outline and sits by the avenue. The chapel is
 * drawn a few metres back from the road, its gable towards it: position, size and facing approximate,
 * shape from a Commons photo. The avenue, a road, the canal and the school grounds from OpenStreetMap.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, polyline, outlined, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c);
  const L = marco(134.8);
  const FUENTE = FUENTES([
    `constructores y materiales: nota del punto en ${A('https://www.openstreetmap.org/node/2531698047', 'OpenStreetMap')} (ODbL)`,
    `año y congregación: Wikipedia, «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo:Capillas galesas en el valle inferior del río Chubut')}»`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:Capilla_Salem,_Gaiman,_Chubut.jpg', 'foto del Ministerio de Cultura de la Nación')} en Wikimedia Commons (CC BY-SA 2.0)`,
  ]);

  /* ---------- the chapel: all corrugated zinc sheet, gable towards the road ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  capilla.position.x = -12; world.add(capilla);
  const W = 7, ALERO = 4.0, LARGO = 13;
  const CU = 6.1, cinc = D.mat(0xc9cdcc), marron = D.mat(0x9a7466), blanco = D.mat(0xf4f1ea), vidrio = D.mat(0xa9bcc6), onda = new THREE.LineBasicMaterial({ color: 0xa3a9a9 });
  const { x0, x1 } = nave(c, capilla, linea, { largo: LARGO, ancho: W, alero: ALERO, cumbrera: CU, zocalo: 0.15, muro: cinc, techo: D.mat(0xd6d9d8), zocaloMat: D.mat(D.PIEDRA) });
  D.costillas(capilla, x0, x1, W, ALERO, CU, 0.3, 0.5);
  // a sash window: brown frame, white sashes, glass. `eje` says which wall it is on
  const ventana = (eje: 'x' | 'z', at: number, u: number, sg: number) => {
    const caja = (w: number, h: number, d: number, m: THREE.Material, l = softLine) => { const o = outlined(eje === 'x' ? new THREE.BoxGeometry(d, h, w) : new THREE.BoxGeometry(w, h, d), m, l); o.position.set(eje === 'x' ? at + sg * d / 2 : u, 1.1 + 0.8, eje === 'x' ? u : at + sg * d / 2); capilla.add(o); return o; };
    caja(1.0, 1.75, 0.06, marron, linea); caja(0.8, 1.55, 0.1, blanco); caja(0.66, 1.41, 0.13, vidrio);
    caja(0.8, 0.07, 0.15, blanco); caja(0.05, 1.41, 0.15, blanco);
  };
  for (const z of [-2.3, 2.3]) ventana('x', x1, z, 1); // the gable towards the road: a window each side of the door
  for (const sg of [1, -1]) for (const x of [-3.8, 0.4, 4.4]) ventana('z', (sg * W) / 2, x, sg); // three windows a side
  { // the door, with its glazed panels and a small hood; over it the «Salem» board and a lamp
    const f = x1;
    capilla.add(outlined(new THREE.BoxGeometry(0.08, 2.35, 1.25).translate(f + 0.04, 1.3, 0), marron, linea));
    for (const z of [-0.28, 0.28]) { capilla.add(outlined(new THREE.BoxGeometry(0.11, 0.95, 0.24).translate(f + 0.05, 1.75, z), blanco, softLine)); capilla.add(outlined(new THREE.BoxGeometry(0.11, 0.45, 0.24).translate(f + 0.05, 0.7, z), blanco, softLine)); }
    capilla.add(outlined(new THREE.BoxGeometry(0.4, 0.08, 1.5).translate(f + 0.2, 2.55, 0), marron, linea));
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d')!;
    g.fillStyle = '#6b5148'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#f4f1ea'; g.font = 'bold 72px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SALEM', 128, 68);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const car = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ map: t })); car.rotation.y = Math.PI / 2; car.position.set(f + 0.05, 3.45, 0); capilla.add(car);
    capilla.add(outlined(new THREE.BoxGeometry(0.2, 0.16, 0.16).translate(f + 0.12, 4.05, 0), D.mat(0xe9e6dc), softLine));
  }
  // the corrugation, as vertical lines on every wall
  for (const sg of [1, -1]) for (let x = x0 + 0.5; x < x1 - 0.2; x += 0.5) capilla.add(polyline([V(x, 0.2, sg * (W / 2 + 0.02)), V(x, ALERO - 0.1, sg * (W / 2 + 0.02))], onda));
  for (const [x, sg] of [[x1, 1], [x0, -1]] as const) for (let z = -W / 2 + 0.5; z < W / 2 - 0.2; z += 0.5) capilla.add(polyline([V(x + sg * 0.02, 0.2, z), V(x + sg * 0.02, ALERO + (CU - ALERO) * (1 - Math.abs(z) / (W / 2)) - 0.1, z)], onda));
  { // the scalloped board under the front verge, a finial on the ridge, a downpipe at each front corner
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 28; k++) { const z = -W / 2 - 0.2 + (k * (W + 0.4)) / 28, y = ALERO + (CU - ALERO) * (1 - Math.abs(z) / (W / 2)); pts.push(V(x1 + 0.32, y - (k % 2 ? 0.2 : 0.05), z)); }
    capilla.add(polyline(pts, linea));
    capilla.add(outlined(new THREE.CylinderGeometry(0.02, 0.04, 0.5, 5).translate(x1 + 0.28, CU + 0.3, 0), cinc, softLine));
    for (const sg of [1, -1]) capilla.add(outlined(new THREE.CylinderGeometry(0.05, 0.05, ALERO - 0.1, 6).translate(x1 - 0.12, (ALERO - 0.1) / 2, sg * (W / 2 + 0.08)), blanco, softLine));
  }

  /* ---------- round it: the concrete walk, grass, a willow (photo; places approximate) ---------- */
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, -26, -2.5, -11, 11, D.plano(D.CESPED), 0.04);
  D.paño(predio, x1 - 12, x1 - 10.6, -W / 2 - 1.3, W / 2 + 1.3, D.plano(0xe2dfd6), 0.07);
  for (const sg of [1, -1]) D.paño(predio, x0 - 12, x1 - 12, sg > 0 ? W / 2 : -W / 2 - 1.3, sg > 0 ? W / 2 + 1.3 : -W / 2, D.plano(0xe2dfd6), 0.07);
  D.copa(predio, -3.5, -10, 1.3, 0xb9c79a, 1.1);
  for (const [x, z] of [[-25, 7], [-24, -6], [-21, 10]]) D.copa(predio, x, z, 1.0, 0xc4cf9f, 1.6);

  /* ---------- around (OpenStreetMap) ---------- */
  senda(([[-54.3, -48.8], [-53.5, -48.1], [28.4, 33.2]] as Punto[]).map(L), 8, inkLine);
  { const [x, z] = L([0, 6]); const r = rotulo('Avenida Fontana', x + 5, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-54.3, -48.8], [-103.1, 2.1]] as Punto[]).map(L), 6, inkLine);
  { const [x, z] = L([-80, -18]); const r = rotulo('calle Ciento Cuatro', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-110.7, 127.1], [-92.3, 47.3], [-81.7, 1.5], [-53.5, -48.1], [-35.6, -79.6], [-38.3, -92.7], [-131.8, -175.1]] as Punto[]).map(L), 4, softLine);
  { const [x, z] = L([-70, -25]); const r = rotulo('canal comunero La Angostura', x, z - 8, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  const escuela = ([[1.7, 6.4], [57.9, -45.6], [86.3, -21.4], [28.4, 33.2], [1.7, 6.4]] as Punto[]).map(L);
  world.add(polyline(escuela.map(([x, z]) => V(x, 0.05, z)), softLine));
  { const [x, z] = L([44, -6]); const r = rotulo('Escuela Provincial N° 130', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }

  /* ---------- what can be touched, and its texts ---------- */
  const fx = x1 - 12;
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Salem', linea, hits: mallas(capilla), vuelo: { target: V(fx, 2.5, 0), pos: V(fx + 17, 3.5, 7) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Salem</h1>
  <dl class="datos"><dt>Edificada</dt><dd>1912</dd><dt>Constructor</dt><dd>Derfel Roberts, ayudado por James Rowland y su hijo Ioan</dd>
  <dt>Materiales</dt><dd>chapa de cinc por fuera; pisos, paredes y cielorrasos de madera por dentro</dd>
  <dt>Congregación</dt><dd>protestante independiente</dd></dl>
  <p>Según la nota de OpenStreetMap, es la única capilla del valle hecha toda de chapa de cinc. En el frente, sobre la puerta, un cartel dice «Salem».</p>
  <p>Paredes y techo de chapa acanalada gris; ventanas de guillotina blancas con marco marrón, dos en el frente y tres por costado; puerta marrón con paños de vidrio bajo un pequeño alero; una tabla festoneada bajo el borde del techo, y una vereda de hormigón alrededor.</p>
  <p class="ph">OpenStreetMap marca solo un punto junto a la avenida: ubicación, medidas y orientación aproximadas, con el hastial hacia la avenida. La forma sigue una foto de 2017.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(fx, 2.5, 0), pos: V(fx + 17, 3.5, 7) },
      costado: { nombre: 'Costado', target: V(-12, 2.5, 0), pos: V(-4, 5, 26) },
      entorno: { nombre: 'La escuela y el canal', target: V(-20, 0, -10), pos: V(70, 70, 60) },
      planta: { nombre: 'Planta', ...desdeArriba([-20, -10], 210, sur(134.8)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(-12, 2.5, 0), pos: V(20, 18, 28) },
    limites: { x: [-150, 150], z: [-150, 150] }, distancia: [4, 300], enfoque: { d: 18, h: 5 },
    inicio: () => `<div class="kicker">Lugar · La Angostura, Chubut</div><h1>Capilla Salem</h1>
  <p>Capilla rural de 1912 en La Angostura, al oeste de Gaiman, hecha toda de chapa de cinc.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. El punto, la avenida, el canal y la escuela vienen de OpenStreetMap; la forma, de una foto de Wikimedia Commons. Ubicación, medidas y orientación aproximadas.</p>
  ${FUENTE}`,
  };
}
