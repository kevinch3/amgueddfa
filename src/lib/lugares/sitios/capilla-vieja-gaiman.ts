/**
 * Capilla Vieja and Capilla Bethel Nueva · Gaiman: two chapels on one plot, one view.
 * Local frame: x = the old chapel's long axis towards NE (35.6° from East), z = towards SE, the
 * origin at its west corner. Footprints from OpenStreetMap (old chapel: way 357539854, an L;
 * new chapel: way 357539853, drawn here at the 12 × 19 m Wikipedia gives); heights, doors and
 * windows estimated from photos. Brick, rendered plinths, iron roofs, downpipes, the turret, the aprons,
 * the lawn and the trees follow Commons photos (approximate). No cemetery: the engine draws no squares.
 */
import * as THREE from 'three';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { desdeArriba } from '../geo';
import { detalles } from '../detalle';
import terreno from '../terrenos/capilla-vieja-gaiman.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, polyline, SL, ext, house, chevron, opening, plaque, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c), wallMat = D.mat(0xe2b49d), roofMat = D.mat(D.CHAPA), baseMat = D.mat(0xead6c8), gris = D.mat(0xb7bdbf), junta = new THREE.LineBasicMaterial({ color: 0xbf907a }); // brick, iron, the rendered plinth
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Capilla_Bethel', 'Capilla Bethel')}» y «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo: Capillas galesas en el valle inferior del río Chubut')}» (CC BY-SA 4.0), resumidos`,
    `Interpatagonia, «${A('https://www.interpatagonia.com/gaiman/capillas-gaiman.html', 'Capillas de Gaiman')}»`,
    `plantas: OpenStreetMap, ${A('https://www.openstreetmap.org/way/357539854', 'capilla vieja')} y ${A('https://www.openstreetmap.org/way/357539853', 'capilla nueva')} (ODbL)`,
    `formas: fotos de Wikimedia Commons, ${A('https://commons.wikimedia.org/wiki/File:Capel_Bethel.jpg', '1')}, ${A('https://commons.wikimedia.org/wiki/File:Capilla_Bethel,_Gaiman,_Chubut.jpg', '2')} y ${A('https://commons.wikimedia.org/wiki/File:Gaiman_1994_02.jpg', '3')} (CC BY-SA)`,
  ]);
  const P = 0.35; // gable wall thickness

  /* ---------- the old chapel (1880): a long low hall and a wing towards the new one ---------- */
  const vieja = new THREE.Group();
  world.add(vieja);
  const viejaLine = c.linea();
  const addV = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat) => { const o = outlined(geo, mat, viejaLine); vieja.add(o); return o; };
  const H = { L: 24, W: 8.9, eave: 3.2, ridge: 0, zc: 4.45 };
  H.ridge = H.eave + (SL * H.W) / 2;
  const ALA = { x0: 4.2, x1: 12.0, z0: H.W, z1: 18.2, eave: 3.2, ridge: 0, xc: 8.1, W: 7.8 };
  ALA.ridge = ALA.eave + (SL * ALA.W) / 2;
  {
    const alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
    addV(alongX(ext(house(H.W, H.eave, H.ridge), H.L)).translate(0, 0, H.zc));
    addV(alongX(ext(chevron(H.W, H.eave, H.ridge, 0.3), H.L + 0.4)).translate(-0.2, 0.03, H.zc), roofMat);
    const b = addV(new THREE.BoxGeometry(H.L + 0.04, 0.5, H.W + 0.04), baseMat); b.position.set(H.L / 2, 0.25, H.zc);
    addV(ext(house(ALA.W, ALA.eave, ALA.ridge), ALA.z1 - ALA.z0).translate(ALA.xc, 0, ALA.z0));
    const zIn = H.zc + (H.ridge - ALA.ridge) / SL; // where the wing's ridge meets the hall's roof
    addV(ext(chevron(ALA.W, ALA.eave, ALA.ridge, 0.3), ALA.z1 + 0.3 - zIn).translate(ALA.xc, 0.03, zIn), roofMat);
    const a = addV(new THREE.BoxGeometry(ALA.W + 0.04, 0.5, ALA.z1 - ALA.z0), baseMat); a.position.set(ALA.xc, 0.25, (ALA.z0 + ALA.z1) / 2);
    for (let x = 0.3; x < H.L; x += 0.6) for (const s of [-1, 1]) vieja.add(polyline([V(x, H.eave - 0.05, H.zc + s * (H.W / 2 + 0.3)), V(x, H.ridge + 0.05, H.zc)], softLine));
    D.hiladas(vieja, { axis: 'x', at: H.L, sign: 1 }, 0.4, H.W, 0.6, H.ridge, 110, junta, 8, [[H.zc, 1.6, 0, 3]], (u) => H.eave + (H.ridge - H.eave) * (1 - Math.abs(u - H.zc) / (H.W / 2)));
    D.hiladas(vieja, { axis: 'z', at: H.W, sign: 1 }, 12.2, H.L, 0.6, H.eave - 0.1, 90, junta, 12, [[14.2, 0.9, 1, 2.8], [19.2, 0.9, 1, 2.8], [21.9, 0.9, 1, 2.8], [16.7, 1.1, 0, 2.3]]);
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, viejaLine);
    const pon = (o: THREE.Object3D, f: Parameters<typeof place>[2], u: number, y: number) => place(vieja, o, f, u, y);
    const ventana = () => ab({ w: 0.8, h: 1.7 });
    const NE = { axis: 'x', at: H.L, sign: 1 } as const, SO = { axis: 'x', at: 0, sign: -1 } as const;
    const SE = { axis: 'z', at: H.W, sign: 1 } as const, NO = { axis: 'z', at: 0, sign: -1 } as const;
    pon(ab({ w: 1.2, h: 2.7, door: true }), NE, -H.zc, 0); // the old front, an arched door (photos)
    pon(ventana(), SO, H.zc, 1.0);
    for (const x of [2.2, 14.2, 19.2, 21.9]) pon(ventana(), SE, x, 1.0);
    pon(ab({ w: 1.0, h: 2.2, kind: 'rect', door: true }), SE, 16.7, 0);
    for (const x of [3, 7.5, 12, 16.5, 21]) pon(ventana(), NO, -x, 1.0);
    const alaSE = { axis: 'z', at: ALA.z1, sign: 1 } as const;
    pon(ab({ w: 1.0, h: 2.2, kind: 'rect', door: true }), alaSE, ALA.xc, 0);
    pon(ventana(), alaSE, ALA.xc + 2.3, 1.0);
    pon(ventana(), { axis: 'x', at: ALA.x1, sign: 1 }, -13.6, 1.0);
    pon(ventana(), { axis: 'x', at: ALA.x0, sign: -1 }, 13.6, 1.0);
  }

  /* ---------- Bethel Nueva (1912-1914): one hall of 12 × 19 m, neo-Gothic front to the ENE ---------- */
  const nueva = new THREE.Group();
  nueva.position.set(18.1, 0, 42.8); // the OSM outline's centre
  nueva.rotation.y = (-12.15 * Math.PI) / 180; // its axis, 12° from the old chapel's
  world.add(nueva);
  const nuevaLine = c.linea();
  const addN = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat) => { const o = outlined(geo, mat, nuevaLine); nueva.add(o); return o; };
  const N = { L: 19, W: 12, eave: 5.5, ridge: 0 };
  N.ridge = N.eave + (SL * N.W) / 2;
  {
    const x0 = -N.L / 2, x1 = N.L / 2, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2), frente0 = { axis: 'x', at: N.L / 2, sign: 1 } as const;
    addN(alongX(ext(house(N.W, N.eave, N.ridge), N.L)).translate(x0, 0, 0));
    addN(alongX(ext(chevron(N.W, N.eave, N.ridge, 0.35), N.L + 0.5)).translate(x0 - 0.25, 0.03, 0), roofMat);
    const b = addN(new THREE.BoxGeometry(N.L + 0.06, 0.8, N.W + 0.06), baseMat); b.position.y = 0.4;
    // ventilation turret on the ridge, towards the front (photos)
    const t = addN(new THREE.BoxGeometry(1.0, 1.0, 1.0), gris); t.position.set(4.5, N.ridge + 0.35, 0);
    const tp = addN(new THREE.ConeGeometry(0.8, 0.7, 4), gris); tp.position.set(4.5, N.ridge + 1.2, 0); tp.rotation.y = Math.PI / 4;
    D.costillas(nueva, x0, x1, N.W, N.eave, N.ridge, 0.35, 0.6);
    for (const s of [-1, 1]) for (const k of [-3, -1, 1, 3]) addN(new THREE.CylinderGeometry(0.06, 0.06, N.eave - 0.1, 6).translate(k * 3.1 + 0.33, (N.eave - 0.1) / 2, s * (N.W / 2 + 0.2)), gris); // downpipes beside the pilasters
    D.hiladas(nueva, frente0, -N.W / 2 + 0.4, N.W / 2, 0.9, N.ridge, 260, junta, 3, [[0, 3.4, 0, 8.2], [-3.4, 1.6, 1.3, 4.9], [3.4, 1.6, 1.3, 4.9]], (u) => N.eave + (N.ridge - N.eave) * (1 - Math.abs(u) / (N.W / 2)));
    D.hiladas(nueva, { axis: 'x', at: x0, sign: -1 }, -N.W / 2 + 0.4, N.W / 2, 0.9, N.ridge, 220, junta, 4, [[-2.6, 0.7, 2.2, 4.2], [2.6, 0.7, 2.2, 4.2]], (u) => N.eave + (N.ridge - N.eave) * (1 - Math.abs(u) / (N.W / 2)));
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, nuevaLine);
    const pon = (o: THREE.Object3D, f: Parameters<typeof place>[2], u: number, y: number) => place(nueva, o, f, u, y);
    const frente = { axis: 'x', at: x1, sign: 1 } as const;
    pon(ab({ w: 1.4, h: 3.5, kind: 'pointed', door: true }), frente, 0, 0);
    for (const u of [-3.4, 3.4]) pon(ab({ w: 1.3, h: 3.4, kind: 'pointed' }), frente, u, 1.3);
    pon(plaque(nuevaLine), frente, 0, 6.6); // «BETHEL»
    for (const u of [-2.6, 2.6]) pon(ab({ w: 0.7, h: 2.0, kind: 'rect' }), { axis: 'x', at: x0, sign: -1 }, u, 2.2); // two narrow windows in the back gable
    { // the tall pointed brick moulding around door and plaque
      const g = new THREE.Group(), s = new THREE.Shape(), w = 3.2, h = 8.0, r = w / 2, hs = h - 0.866 * w;
      s.moveTo(-r, 0); s.lineTo(-r, hs); s.absarc(r, hs, w, Math.PI, (2 * Math.PI) / 3, true); s.absarc(-r, hs, w, Math.PI / 3, 0, true); s.lineTo(r, 0);
      g.add(polyline(s.getPoints(8), nuevaLine));
      pon(g, frente, 0, 0);
    }
    for (const side of [{ axis: 'z', at: N.W / 2, sign: 1 } as const, { axis: 'z', at: -N.W / 2, sign: -1 } as const]) {
      for (let k = -2.5; k <= 2.5; k++) pon(ab({ w: 0.95, h: 2.6 }), side, k * 3.1, 1.6);
      for (let k = -3; k <= 3; k++) { // brick pilasters between the windows
        const pi = addN(new THREE.BoxGeometry(0.5, N.eave - 0.8, 0.14));
        pi.position.set(k * 3.1, 0.8 + (N.eave - 0.8) / 2, side.sign * (N.W / 2 + 0.07));
      }
    }
  }

  /* ---------- the ground ---------- */
  senda([[19.4, 22.7], [10.1, 25.7], [5.8, 32.0], [4.0, 39.8], [3.2, 54.7], [-1.5, 60.8], [-14.2, 63.8]], 3); // drive (OSM way 385990784)
  senda([[29.0, 45.5], [40, 47.8]], 1.8); // path to the new chapel's door
  const calle: [number, number][] = [[-10.9, 86.8], [-14.2, 63.8], [-15.1, 57.9], [-18.1, 39.0], [-28, -22], [-30, -35]]; // calle David Roberts (OSM way 332783320)
  senda(calle, 8, inkLine);
  { const r = rotulo('calle David Roberts', -26, -8, 1.1, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  // the ground of the plot, and its trees (photos): placed as an illustration, not surveyed
  const predio = new THREE.Group(); world.add(predio);
  D.paño(predio, -11, 48, -8, 66, D.plano(D.CESPED), 0.04);
  D.parche(predio, [[19.4, 21.2], [10, 24], [4.4, 31.5], [2.5, 39.8], [1.7, 54.2], [-2.3, 59.5], [-14.4, 62.3], [-14, 65.3], [-0.7, 62.1], [4.7, 55.2], [5.5, 39.8], [7.2, 32.5], [10.8, 27.3], [19.4, 24.2]], D.plano(D.RIPIO), 0.08); // the gravel drive
  { // the concrete apron before the new chapel's front, and the walk along its south side
    const g = new THREE.Group(); g.position.copy(nueva.position); g.rotation.y = nueva.rotation.y; predio.add(g);
    D.paño(g, N.L / 2, N.L / 2 + 5, -N.W / 2 - 1, N.W / 2 + 1.6, D.plano(0xe6e2d9), 0.1); D.paño(g, -N.L / 2, N.L / 2, N.W / 2, N.W / 2 + 1.6, D.plano(0xe6e2d9), 0.1);
  }
  for (let x = -2; x <= 30; x += 4) D.copa(predio, x, -8, 1.5, 0xc6d7a7, 2.4); // the poplars
  for (let z = 26; z <= 58; z += 4) D.copa(predio, -8, z, 1.5, 0xc6d7a7, 2.4);
  for (let x = 6; x <= 44; x += 5.5) D.copa(predio, x, 64, 1.4, 0xc6d7a7, 2.4);
  D.copa(predio, 33, 57, 2.6, 0xa9bd9c, 1.2); D.copa(predio, 6, 47, 2.4, 0xb9caa2, 1.1); // the big cypress by the front, and a eucalyptus behind
  world.add(polyline([V(-3, 0.02, -8), V(48, 0.02, -8), V(48, 0.02, 66), V(-11, 0.02, 66)], softLine)); // plot edge, approximate

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'vieja', tipo: 'edificio', nombre: 'Capilla Vieja (Bethel Vieja)', linea: viejaLine, hits: mallas(vieja),
    vuelo: { target: V(12, 2.5, 8), pos: V(48, 10, 20) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Vieja</h1>
  <dl class="datos"><dt>Construcción</dt><dd>1880</dd><dt>Congregación</dt><dd>Protestante Independiente</dd>
  <dt>Planta</dt><dd>en L: un salón de unos 24 × 9 m y un ala de unos 8 × 9 m hacia la capilla nueva (medidas sobre OpenStreetMap)</dd></dl>
  <h2>Historia</h2>
  <p>Fue la primera capilla Bethel de Gaiman. Según Interpatagonia, se levantó en un terreno donado por Elisa Evans de Williams.</p>
  <p>Tras el renacimiento religioso de 1906 la congregación construyó a su lado una capilla más grande, la Bethel Nueva, que la reemplazó. La vieja sigue en pie junto a ella.</p>
  ${FOTOS(2)}${FUENTE}`,
  });
  objeto({
    id: 'nueva', tipo: 'edificio', nombre: 'Capilla Bethel Nueva', linea: nuevaLine, hits: mallas(nueva),
    vuelo: { target: V(20, 4, 44), pos: V(62, 12, 52) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Bethel Nueva</h1>
  <dl class="datos"><dt>Construcción</dt><dd>1912-1914; inaugurada en 1914</dd><dt>Primer pastor</dt><dd>John Caering Evans</dd>
  <dt>Constructores</dt><dd>Jack Jones; carpintería de Llewelyn Griffiths y Egryn Evans</dd>
  <dt>Planta</dt><dd>un solo salón de 12 × 19 m y 5,50 m de altura, con lugar para 450 a 500 personas</dd>
  <dt>Congregación</dt><dd>Unión de Iglesias Cristianas Libres (Wikipedia); la lista de capillas la anota como Congregación Protestante Independiente</dd></dl>
  <h2>Historia</h2>
  <p>Nació del renacimiento religioso de 1906 y se levantó junto a la Capilla Vieja, en un terreno donado por Elisa Evans de Williams, para reemplazarla. Es la capilla más grande del valle inferior del Chubut.</p>
  <p>Su aire es neogótico: el arco ojival se repite en la puerta, en las ventanas del frente y en las molduras de ladrillo. Es de ladrillo a la vista sobre un zócalo revocado, con pilastras entre las ventanas, caños de bajada y techo de chapa con una torrecilla de ventilación; los marcos de las ventanas son rojos y la puerta, blanca. La rodean grandes álamos.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá una de las dos capillas.',
    vistas: {
      frente: { nombre: 'Frente', target: V(16, 3, 28), pos: V(88, 11, 54) }, // from the ENE: the new front, the old chapel behind on the right
      vieja: { nombre: 'Capilla Vieja', target: V(12, 2.5, 8), pos: V(54, 9, 18) }, // from the east: the arched door, the wing on the left
      planta: { nombre: 'Planta', ...desdeArriba([16, 30], 130, [-0.3, 0.4]) }, // from above, north up
    },
    relieve: { datos: terreno, eje: 35.6, lado: 900 },
    vistaInicial: 'frente',
    intro: { target: V(20, 5, 38), pos: V(110, 22, 70) },
    limites: { x: [-30, 60], z: [-20, 75] }, distancia: [10, 180], enfoque: { d: 20, h: 18 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Capilla Vieja y Bethel Nueva</h1>
  <p>En el mismo predio de Gaiman están las dos capillas Bethel. La Vieja es de 1880; la Nueva se levantó a su lado entre 1912 y 1914 para reemplazarla y es la capilla más grande del valle inferior del Chubut.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá una capilla para ver su historia. Las plantas vienen de OpenStreetMap; las alturas, puertas y ventanas se estimaron a partir de fotos. El ladrillo, los zócalos, los techos, las veredas y el césped siguen fotos de Wikimedia Commons. Los álamos, los otros árboles y el borde del predio son ilustrativos: su ubicación es aproximada.</p>
  ${FUENTE}`,
  };
}
