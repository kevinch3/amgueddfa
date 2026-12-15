/**
 * Capilla Tabernacl · Belgrano 341, Trelew: the oldest building standing in the town (1889).
 * Local frame: x = the nave's axis towards the front (NE, 23.8° from East), z = towards the SE, the origin at
 * the nave's centre. The nave and the block behind it (the vestry and the 1986 extension) are the
 * OpenStreetMap outline (way 767477975); heights, the front and the windows come from Commons photos
 * (approximate): red-painted brick over a white plinth, white pointed surrounds round a timber door and
 * plain windows, the flag, the plaques, and the railing on the pavement. Streets and neighbouring outlines
 * from OpenStreetMap; the neighbours stay as outlines. No cemetery.
 */
import * as THREE from 'three';
import { marco, type Punto, desdeArriba, sur } from '../geo';
import { nave } from '../capilla';
import { detalles } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, pointedArch, opening, plaque, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const D = detalles(c), rojo = D.mat(0xdc9383), blanco = D.mat(0xf7f5ef), junta = new THREE.LineBasicMaterial({ color: 0xb87565 });
  const L = marco(23.8, [-6.66, 0.05]);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Capilla_Tabernacl', 'Capilla Tabernacl')}» (CC BY-SA 4.0), resumido`,
    `planta y calles: ${A('https://www.openstreetmap.org/way/767477975', 'OpenStreetMap')} (ODbL)`,
    `forma del frente: ${A('https://commons.wikimedia.org/wiki/Category:Capilla_Tabernacl', 'fotos de Gastón Cuello en Wikimedia Commons')} (CC BY-SA 3.0 y 4.0)`,
  ]);

  /* ---------- the nave (21.5 × 10.3 m, OSM): brick, iron gable roof, a white plinth band ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const { x1, cumbrera } = nave(c, capilla, linea, { largo: 21.5, ancho: 10.3, alero: 4.6, zocalo: 1.1, muro: rojo, techo: D.mat(D.CHAPA), zocaloMat: blanco });
  D.costillas(capilla, -21.5 / 2, x1, 10.3, 4.6, cumbrera, 0.3, 0.6);
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const frente = { axis: 'x', at: x1, sign: 1 } as const;
    const marcoBlanco = (w: number, h: number) => { const g = new THREE.Group(), m = outlined(new THREE.ShapeGeometry(pointedArch(w, h), 6), blanco, linea); m.position.z = -0.03; g.add(m); return g; }; // the white pointed surround
    place(capilla, marcoBlanco(2.1, 3.9), frente, 0, 0); place(capilla, ab({ w: 1.5, h: 2.6, kind: 'rect', door: true }), frente, 0, 0); // a timber door under a white tympanum
    for (const u of [-3.1, 3.1]) { place(capilla, marcoBlanco(1.4, 2.9), frente, u, 1.1); place(capilla, ab({ w: 0.95, h: 1.7, kind: 'rect' }), frente, u, 1.2); }
    { // the Welsh flag on a staff between the door and the window: white over green as it hangs, the dragon a red mark
      const g = new THREE.Group(); g.add(outlined(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 5).translate(0, 1.3, 0), baseMat, linea));
      g.add(outlined(new THREE.BoxGeometry(0.04, 1.5, 0.32).translate(0.02, 1.8, -0.18), blanco, softLine)); g.add(outlined(new THREE.BoxGeometry(0.04, 1.5, 0.32).translate(0.02, 1.8, -0.5), D.mat(0x6fae7c), softLine)); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.3).translate(0.02, 1.8, -0.34), D.mat(0xc9483f)));
      g.position.set(x1 + 0.1, 2.2, -1.75); g.rotation.z = -0.3; capilla.add(g);
    }
    D.hiladas(capilla, frente, -10.3 / 2 + 0.3, 10.3 / 2, 1.2, cumbrera, 230, junta, 3, [[0, 2.3, 0, 4.0], [-3.1, 1.6, 1.1, 4.0], [3.1, 1.6, 1.1, 4.0]], (u) => 4.6 + (cumbrera - 4.6) * (1 - Math.abs(u) / (10.3 / 2)));
    place(capilla, plaque(linea), frente, 0, 5.3); // «Tabernacl AD 1889»
    for (const u of [1.6, 2.2]) place(capilla, plaque(linea), frente, u, 2.0);
    const lampara = outlined(new THREE.SphereGeometry(0.16, 8, 6), baseMat, linea); lampara.position.set(x1 + 0.15, 5.85, 0); capilla.add(lampara);
    capilla.add(polyline([V(x1 + 0.08, cumbrera - 0.3, 0), V(x1 + 0.08, cumbrera + 0.5, 0)], linea));
    for (const s of [1, -1] as const) {
      const cara = { axis: 'z', at: s * 10.3 / 2, sign: s } as const;
      D.hiladas(capilla, cara, -10.5, 10.4, 1.2, 4.5, 200, junta, 5 + s, ([-7.5, -3.5, 0.5, 4.5, 8.0] as number[]).map((x) => [x, 1.1, 1.3, 3.7] as [number, number, number, number]));
      for (const x of [-7.5, -3.5, 0.5, 4.5, 8.0]) place(capilla, ab({ w: 0.9, h: 2.3, kind: 'pointed' }), cara, s * x, 1.3);
    }
  }
  { // the block behind: the vestry and the 1986 extension (OSM outline), lower, flat-roofed here
    const pts = ([[-1.8, -6.4], [-2.2, -5.4], [-7.0, -7.5], [-10.3, -0.2], [-5.0, 2.2], [-5.5, 3.3]] as Punto[]).map(L);
    const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    capilla.add(outlined(new THREE.ExtrudeGeometry(sh, { depth: 3.6, bevelEnabled: false }).rotateX(-Math.PI / 2), wallMat, linea));
    capilla.add(outlined(new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 3.6, 0), roofMat, linea));
  }

  /* ---------- the front on the pavement: railing between rendered piers, the pavement and its tree (photos; approximate) ---------- */
  const vereda = new THREE.Group(); world.add(vereda);
  {
    const xr = x1 + 2.6, hierro = new THREE.LineBasicMaterial({ color: 0x33383b }), pilar = D.mat(0xcfccc5);
    D.paño(vereda, x1, xr, -6.6, 6.6, D.plano(0xe3e0d8), 0.05); D.paño(vereda, xr, xr + 4, -14, 14, D.plano(0xecebe6), 0.05);
    D.paño(vereda, -11, x1, 5.15, 6.6, D.plano(D.CESPED), 0.05); D.paño(vereda, -11, x1, -6.6, -5.15, D.plano(D.CESPED), 0.05);
    for (const z of [-6.4, -3.6, -1.1, 1.1, 3.6, 6.4]) vereda.add(outlined(new THREE.BoxGeometry(0.45, 2.0, 0.45).translate(xr, 1.0, z), pilar, softLine));
    for (const [za, zb] of [[-6.4, -3.6], [-3.6, -1.1], [-1.1, 1.1], [1.1, 3.6], [3.6, 6.4]]) {
      if (za !== -1.1) vereda.add(outlined(new THREE.BoxGeometry(0.3, 0.7, zb - za - 0.45).translate(xr, 0.35, (za + zb) / 2), pilar, softLine)); // a low wall under the railing; the gate bay has none
      for (const h of [za === -1.1 ? 0.15 : 0.8, 1.75]) vereda.add(polyline([V(xr, h, za), V(xr, h, zb)], hierro));
      for (let z = za + 0.3; z < zb - 0.2; z += 0.16) vereda.add(polyline([V(xr, za === -1.1 ? 0.15 : 0.75, z), V(xr, 1.85, z)], hierro));
    }
    D.copa(vereda, xr + 2.6, -4.6, 0.6, 0xe3c9a8);
  }

  /* ---------- the block: neighbours and streets ---------- */
  for (const h of [
    [[6.0, -23.7], [29.7, -13.1], [35.9, -26.9], [12.2, -37.5]], // Cine Coliseo
    [[18.1, -38.6], [26.3, -56.4], [36.1, -51.9], [35.1, -49.8], [43.4, -46.0], [35.0, -27.8], [27.8, -31.0], [29.0, -33.6]],
    [[-14.5, 38.8], [-6.1, 20.3], [11.6, 28.2], [3.3, 46.6]], [[11.6, 28.2], [15.9, 18.7], [-1.9, 10.8], [-6.1, 20.3]],
    [[-31.8, 9.1], [-27.6, -0.4], [-1.9, 10.8], [-6.1, 20.3], [-31.0, 31.5], [-40.0, 27.6]],
    [[-29.1, -11.0], [-23.8, -23.0], [-45.1, -32.4], [-50.5, -20.4]], [[-35.3, -46.5], [-23.1, -74.2], [-3.0, -65.9], [-15.0, -37.9]],
  ] as Punto[][]) world.add(polyline(h.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  { const [x, z] = L([21, -25]); const r = rotulo('Cine Coliseo', x, z, 2, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  const calles: [string, Punto[], Punto][] = [
    ['calle Belgrano', [[84.0, -107.4], [59.7, -52.0], [11.6, 60.3], [-10, 110]], [40, -10]],
    ['calle 25 de Mayo', [[-102.0, 10.1], [-45.5, 35.1], [11.6, 60.3], [63.0, 82.9], [117.7, 107.1]], [-50, 42]],
    ['calle San Martín', [[112.6, -28.4], [59.7, -52.0], [4.4, -76.1], [-51.4, -100.4]], [10, -80]],
    ['calle Rivadavia', [[-102.0, 10.1], [-51.4, -100.4]], [-82, -40]],
  ];
  for (const [nombre, en, [e, n]] of calles) {
    senda(en.map(L), 9, inkLine);
    const [x, z] = L([e, n]); const r = rotulo(nombre, x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7;
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Tabernacl', linea, hits: mallas(capilla), vuelo: { target: V(x1, 3, 0), pos: V(x1 + 22, 5, 6) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Tabernacl</h1>
  <dl class="datos"><dt>Dirección</dt><dd>Belgrano 341, Trelew</dd><dt>Construida</dt><dd>1888–1889, el edificio más antiguo en pie de Trelew</dd>
  <dt>Congregación</dt><dd>metodista calvinista</dd><dt>Materiales</dt><dd>ladrillo cocido, techo de chapa de cinc a dos aguas; maderas de pinotea</dd></dl>
  <h2>Historia</h2>
  <p>La impulsaron Williams Edward Williams y la señora Rhys Williams, de la congregación metodista calvinista. Se levantó en un terreno donado por la Compañía del Ferrocarril Central del Chubut, con materiales y mano de obra de la compañía: las obras empezaron en 1888 y terminaron a comienzos de 1889. El nombre lo propuso la señora de William E. William, en recuerdo de la capilla del mismo nombre de Porthmadog, su pueblo en Gales.</p>
  <p>En 1912 se renovaron los bancos y el púlpito (Owen Lloyd y Williams Williams) y llegó desde Gales el reverendo Jones; ese año se compró el armonio que todavía conserva. En 1917 fue de los primeros edificios de la ciudad con luz eléctrica. En 1963, por iniciativa de la Sociedad San David, se cambiaron la verja de madera por una de hierro y la puerta del frente; en 1986 se sumó un local para administración, acorde al edificio original.</p>
  <h2>Por dentro</h2>
  <p>Un salón rectangular con el púlpito al fondo y bancos al centro y a los lados, con dos pasillos; detrás, el «vestry», un salón auxiliar para los niños, reuniones o el té. Pisos, cielorrasos, puertas, ventanas, púlpito y bancos son de pinotea sin pintar.</p>
  <p>Hoy el ladrillo está pintado de rojo sobre un zócalo blanco; la puerta de madera y las ventanas del frente van dentro de marcos ojivales blancos, con la bandera de Gales y dos placas entre ellas. Una reja entre pilares la separa de la vereda.</p>
  <p class="ph">La planta viene de OpenStreetMap; las alturas, las aberturas, los colores, la reja y la vereda se tomaron de fotos (aproximados).</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      frente: { nombre: 'Frente', target: V(x1, 3.2, 0), pos: V(x1 + 24, 4, 7) },
      costado: { nombre: 'Costado', target: V(0, 3, 0), pos: V(18, 11, 44) },
      cuadra: { nombre: 'La cuadra', target: V(0, 0, 0), pos: V(70, 70, 90) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 180, sur(23.8)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 3, 0), pos: V(60, 35, 60) },
    limites: { x: [-120, 120], z: [-120, 120] }, distancia: [5, 300], enfoque: { d: 24, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Trelew, Chubut</div><h1>Capilla Tabernacl</h1>
  <p>La capilla galesa del centro de Trelew, en Belgrano 341: de ladrillo, con techo de chapa a dos aguas, abrió en 1889 y es el edificio más antiguo en pie de la ciudad.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. La planta, las calles y los edificios vecinos vienen de OpenStreetMap; las alturas, el frente, los colores y la reja de la vereda, de fotos de Wikimedia Commons (aproximados). Los edificios vecinos van solo como contorno.</p>
  ${FUENTE}`,
  };
}
