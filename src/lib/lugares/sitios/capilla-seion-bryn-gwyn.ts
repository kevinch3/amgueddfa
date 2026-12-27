/**
 * Capilla Seion · Bryn Gwyn, on Ruta Provincial 7, about 10 km south of Gaiman.
 * Local frame: x = along the road towards the SE (−45.5° from East), z = towards the road (SW), the origin
 * at OpenStreetMap's point for the chapel (node 2531700112), which has no outline. The road, the school's
 * plot and the lane come from OpenStreetMap. No cemetery.
 *
 * What the check of the earlier drawing found: the chapel stands END-ON to the road, not along it. Its
 * hipped end, with the chimney, faces the road; the door is on the long SE wall, which looks onto a gravel
 * yard; the centre is about 27 m north and 10 m west of OpenStreetMap's point. Both from the two photos by
 * Gastón Cuello on Commons (CC BY-SA 3.0), which show the two long walls from the same road, and from an
 * aerial picture (not open, used only to place and to size).
 *
 * Proportion check. Yardstick: brick courses beside the door (24 courses of about 7.4 cm between plinth and
 * eave) and the door leaf (2.06 m): 99 to 105 px/m. Metres above the ground, ±0.1:
 *
 *   walls        grey plinth to 1.25 · eave 3.05 · ridge about 4.8 (pitch read by eye)
 *   door         1.0 wide, leaf to 2.06, a four-pane light above it to 2.55
 *   windows      0.65 × 1.45, sill 1.25, head 2.7, a painted iron lintel over each
 *   near the road end, one larger window (0.8 × 1.5, sill 1.1) on the door side
 *   chimney      0.9 wide, outside the middle of the road end, to 3.9
 *   SE wall, from the road end, as fractions of its length: window 0.11 · door 0.25 · two plaques 0.31
 *                and 0.36 · windows 0.41, 0.54, 0.67, 0.78, 0.90
 *
 * The size is NOT settled: the photos give about 16 × 5.7 m (camera's focal length from the file), the
 * aerial picture about 20 × 7 m at 0.87 m a pixel. Drawn 18 × 6.5. Both agree on the shape (2.6 to 2.8 long
 * for 1 wide). Not measured: the NW wall's spacing (a tall narrow opening and five windows, drawn opposite
 * the SE wall's), the far end (drawn as a gable: «techo a tres aguas», OSM note), the two-storey building's
 * place and size, the fence, the gate and the board (by eye from the photo).
 */
import * as THREE from 'three';
import { marco, type Punto, desdeArriba, sur } from '../geo';
import { nave } from '../capilla';
import type { Contexto, Cara } from '../motor-escena';
import { piezas } from '../piezas';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, polyline, opening, place, casita, senda, rotulo, mallas, objeto, FUENTES } = c;
  const L = marco(-45.5);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Capilla_Seion', 'Capilla Seion')}» y «${A('https://es.wikipedia.org/wiki/Anexo:Capillas_galesas_en_el_valle_inferior_del_r%C3%ADo_Chubut', 'Anexo: Capillas galesas en el valle inferior del río Chubut')}» (CC BY-SA 4.0), resumidos`,
    `ubicación, constructores, materiales, ruta y escuela: ${A('https://www.openstreetmap.org/node/2531700112', 'OpenStreetMap')} (ODbL)`,
    `forma y proporciones: fotos de Gastón Cuello en Wikimedia Commons, ${A('https://commons.wikimedia.org/wiki/File:Capilla_Seion,_Bryn_Gwyn.JPG', 'desde el sudeste')} y ${A('https://commons.wikimedia.org/wiki/File:Capilla_Seion.JPG', 'desde el noroeste')} (CC BY-SA 3.0)`,
  ]);

  /* ---------- the chapel: one long brick nave, end-on to the road; hip and chimney at the road end ---------- */
  const P = piezas(c), capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const LARGO = 18, ANCHO = 6.5, ALERO = 3.05, CUMBRERA = 4.8, ZOCALO = 1.25;
  const [CX, CZ] = L([-9.8, 26.7]); // the roof's centre on the aerial picture, from OpenStreetMap's point
  capilla.position.set(CX, 0, CZ); capilla.rotation.y = Math.PI / 2; // its own x runs away from the road; its +z wall looks SE
  const rojo = P.lam(0xdc9a90), gris = P.lam(0xcfcdc7), oxido = P.lam(0xb0685c), hierro = new THREE.LineBasicMaterial({ color: 0x6b7370 });
  const { x0, x1 } = nave(c, capilla, linea, { largo: LARGO, ancho: ANCHO, alero: ALERO, cumbrera: CUMBRERA, extremos: ['faldon', 'hastial'], zocalo: ZOCALO, muro: P.M.ladrillo, techo: rojo, zocaloMat: gris });
  {
    for (const s of [1, -1] as const) P.piel(capilla, { axis: 'z', at: (s * ANCHO) / 2, sign: s }, [[x0, ZOCALO], [x1, ZOCALO], [x1, ALERO], [x0, ALERO]]);
    P.piel(capilla, { axis: 'x', at: x0, sign: -1 }, [[-ANCHO / 2, ZOCALO], [ANCHO / 2, ZOCALO], [ANCHO / 2, ALERO], [-ANCHO / 2, ALERO]]);
    P.piel(capilla, { axis: 'x', at: x1, sign: 1 }, [[-ANCHO / 2, ZOCALO], [ANCHO / 2, ZOCALO], [ANCHO / 2, ALERO], [0, CUMBRERA - 0.08], [-ANCHO / 2, ALERO]]);
    const en = (p: ReturnType<typeof P.ventana>, cara: Cara, u: number, y: number) => P.enCara(capilla, P.poner(capilla, p, 0, 0, 0, 0, 1, linea), cara, u, y);
    const dintel = (cara: Cara, u: number, y: number, w: number) => P.enCara(capilla, outlined(new THREE.BoxGeometry(w + 0.5, 0.07, 0.03), oxido, linea), cara, u, y, 0.03);
    const se: Cara = { axis: 'z', at: ANCHO / 2, sign: 1 }, no: Cara = { axis: 'z', at: -ANCHO / 2, sign: -1 };
    const ventana = P.ventana({ w: 0.65, h: 1.45, arco: 'recto', guarda: 'no' }), grande = P.ventana({ w: 0.8, h: 1.5, arco: 'recto', guarda: 'no' });
    const t = (f: number) => x0 + f * LARGO; // a place along the wall, from the road end
    en(grande, se, t(0.11), 1.1); dintel(se, t(0.11), 2.78, 0.8);
    en(P.puerta({ w: 1.0, h: 2.0, arco: 'recto', color: P.M.blanco, tablas: true }), se, t(0.25), 0.08);
    en(P.ventana({ w: 1.0, h: 0.4, arco: 'recto', guarda: 'no' }), se, t(0.25), 2.15); dintel(se, t(0.25), 2.72, 1.0);
    for (const [f, col] of [[0.31, 0x8d8a78], [0.36, 0x45433f]] as const) P.enCara(capilla, outlined(new THREE.BoxGeometry(0.5, 0.36, 0.03), P.lam(col), linea), se, t(f), 1.75, 0.03); // the two plaques
    for (const f of [0.41, 0.54, 0.67, 0.78, 0.9]) { en(ventana, se, t(f), ZOCALO); dintel(se, t(f), 2.84, 0.65); en(ventana, no, -t(f), ZOCALO); dintel(no, -t(f), 2.84, 0.65); }
    en(P.ventana({ w: 0.5, h: 1.75, arco: 'recto', guarda: 'no' }), no, -t(0.16), 1.0); dintel(no, -t(0.16), 2.88, 0.5);
    // the chimney, outside the road end, and the downpipes at the corners
    capilla.add(outlined(new THREE.BoxGeometry(0.5, 3.75, 0.9).translate(x0 - 0.25, 1.875, 0), P.M.ladrillo, linea), outlined(new THREE.BoxGeometry(0.62, 0.15, 1.02).translate(x0 - 0.25, 3.82, 0), P.M.ladrillo, linea));
    for (const [x, z] of [[x0 + 0.1, ANCHO / 2 + 0.07], [x1 - 0.1, ANCHO / 2 + 0.07], [x0 + 0.1, -ANCHO / 2 - 0.07]]) capilla.add(polyline([V(x, 0, z), V(x, ALERO, z)], hierro));
    capilla.add(outlined(new THREE.BoxGeometry(0.05, 0.3, 0.05).translate(x1 - 0.05, CUMBRERA + 0.2, 0), gris, linea)); // the finial at the far end of the ridge
  }

  /* ---------- the second brick building across the yard, the brick fence, the gate, the board ---------- */
  const otro = new THREE.Group(), lineaO = c.linea(); world.add(otro);
  const OX = 3, OZ = CZ - 9;
  const g = casita(otro, lineaO, { x: OX, z: OZ, largo: 9, ancho: 6.5, alero: 5.3 });
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = m.material === c.roofMat ? rojo : m.material === c.wallMat ? P.M.ladrillo : m.material; }); // brick under a red roof, like the chapel
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, lineaO), f = { axis: 'z', at: 3.25, sign: 1 } as const;
    place(g, ab({ w: 1.0, h: 2.2, kind: 'rect', door: true }), f, -0.3, 0);
    for (const x of [2.6]) place(g, ab({ w: 0.9, h: 1.3, kind: 'rect' }), f, x, 0.7);
    for (const x of [-3, 2.6]) place(g, ab({ w: 0.6, h: 0.3, kind: 'rect' }), f, x, 2.6);
    for (const x of [-3, -0.3, 2.6]) place(g, ab({ w: 0.6, h: 0.3, kind: 'rect' }), f, x, 4.4);
  }
  { // the yard: gravel between the chapel and the second building
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: P.PAL.ripio, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.scale.set(OX + 5 - (CX + ANCHO / 2 + 1), 1, 4 - (CZ - LARGO / 2)); m.position.set((OX + 5 + CX + ANCHO / 2 + 1) / 2, 0.03, (4 + CZ - LARGO / 2) / 2); world.add(m);
  }
  { // the brick fence along the road, its iron gate before the yard, and the board beside it (photo)
    const z = 4.2, ladrillo = P.M.ladrillo, xa = CX - 16, xb = OX + 6, puerta: [number, number] = [CX + 9, CX + 15];
    for (let x = xa; x <= xb; x += 3.5) {
      const enPuerta = (v: number) => v > puerta[0] - 0.1 && v < puerta[1] + 0.1;
      if (enPuerta(x)) continue;
      world.add(outlined(new THREE.BoxGeometry(0.45, 1.6, 0.45).translate(x, 0.8, z), ladrillo, softLine));
      if (x + 3.5 <= xb && !enPuerta(x + 1.75)) world.add(outlined(new THREE.BoxGeometry(3.05, 0.6, 0.25).translate(x + 1.75, 0.3, z), ladrillo, softLine));
    }
    for (const x of puerta) world.add(outlined(new THREE.BoxGeometry(0.5, 1.7, 0.5).translate(x, 0.85, z), ladrillo, softLine));
    const negro = P.lam(0x55585a), [pa, pb] = puerta;
    world.add(outlined(new THREE.BoxGeometry(pb - pa - 0.5, 0.55, 0.06).translate((pa + pb) / 2, 0.3, z), negro, softLine));
    for (const y of [1.5]) world.add(polyline([V(pa + 0.25, y, z), V(pb - 0.25, y, z)], inkLine));
    for (const x of [pa + 0.25, (pa + pb) / 2, pb - 0.25]) world.add(polyline([V(x, 0, z), V(x, 1.5, z)], inkLine));
    const tabla = new THREE.Group(); tabla.position.set(pb + 3.2, 0, z + 0.6); world.add(tabla);
    tabla.add(outlined(new THREE.BoxGeometry(1.9, 1.1, 0.05).translate(0, 1.45, 0), P.M.blanco, softLine), outlined(new THREE.BoxGeometry(1.7, 0.45, 0.02).translate(0, 1.7, 0.04), P.lam(0xb9b4a8), softLine));
    for (const dx of [-0.95, 0.95]) tabla.add(outlined(new THREE.BoxGeometry(0.07, 2.0, 0.07).translate(dx, 1.0, 0), P.lam(0x7d8f80), softLine));
  }
  senda(([[157.3, -173.5], [45.0, -59.6], [8.0, -22.1], [-20.9, 7.3], [-32.6, 19.2], [-104.5, 92.1], [-118.9, 106.8]] as Punto[]).map(L), 8, inkLine);
  { const [x, z] = L([-60, 40]); const r = rotulo('Ruta Provincial 7', x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  senda(([[-223.3, -53.9], [-187.8, -55.8], [-109.5, -36.6], [-55.8, -23.1], [-34.6, -22.4], [8.0, -22.1]] as Punto[]).map(L), 4);
  world.add(polyline(([[-104.5, 92.1], [-186.8, 8.3], [-113.5, -52.1], [-32.6, 19.2]] as Punto[]).map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  { const [x, z] = L([-110, 20]); const r = rotulo('Escuela Provincial N.º 61 (predio)', x, z, 2.2, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  // trees, illustrative: a windbreak beside the road NW of the chapel, and the grove behind the yard
  for (let k = 0; k < 5; k++) P.poner(world, P.copa(k), CX - 12 - k * 9, 0, 1.5, k, 0.9);
  for (const [k, [x, z, h]] of ([[CX + 9, CZ - 14, 1.5], [OX - 7, OZ - 6, 1.7], [OX + 9, OZ - 2, 1.4], [OX + 11, OZ + 8, 1.2], [CX - 8, CZ - 12, 1.3]] as [number, number, number][]).entries()) P.poner(world, P.copa(k + 1), x, 0, z, k * 2, h);
  for (const [k, [x, z, h]] of ([[OX + 2, OZ - 9, 14], [OX + 13, OZ + 2, 12]] as [number, number, number][]).entries()) P.poner(world, P.pino(k), x, 0, z, k, h);

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Seion', linea, hits: mallas(capilla), vuelo: { target: V(CX + 3, 2, CZ - 2), pos: V(CX + 19, 4, CZ + 13) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Seion</h1>
  <dl class="datos"><dt>Lugar</dt><dd>Bryn Gwyn, unos 10 km al sur de Gaiman, sobre la ruta 7</dd><dt>Construida</dt><dd>1888–1889 (la primera capilla, que el anexo fecha en 1870, la destruyó un temporal en 1888)</dd>
  <dt>Constructores</dt><dd>Lewis P. Jones y Evan Roberts (OpenStreetMap)</dd><dt>Materiales</dt><dd>ladrillo cocido sobre un zócalo revocado, techo de chapa y cinc a tres aguas (OpenStreetMap), hoy pintado de rojo</dd>
  <dt>Posición</dt><dd>de punta a la ruta: el extremo de la chimenea mira al camino y la puerta da a un patio de ripio</dd>
  <dt>Protección</dt><dd>Monumento Histórico Nacional, ley 23.826 (13 de septiembre de 1990)</dd></dl>
  <h2>Historia</h2>
  <p>La levantaron los colonos galeses del valle inferior del Chubut, donde el reverendo William Roberts hizo una labor religiosa y cultural. Hacia 1876–1877 los cultos empezaban en las casas de los vecinos. El primer edificio lo destruyó un temporal en 1888; ese mismo año se empezó la capilla actual, terminada en 1889.</p>
  <p>La Wikipedia la atribuye a los metodistas; el anexo de capillas la anota como Iglesia Protestante Independiente. Junto a ella hay una escuela primaria y una secundaria.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'otro', tipo: 'edificio', nombre: 'Edificio de ladrillo de dos plantas', linea: lineaO, hits: mallas(otro), vuelo: { target: V(OX, 3, OZ), pos: V(OX - 6, 5, OZ + 20) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Edificio de ladrillo de dos plantas</h1>
  <p>Al lado de la capilla, en la foto, hay otro edificio de ladrillo, de dos plantas. Las fuentes abiertas no dicen qué es.</p>${FUENTE}`,
  });

  return {
    eje: -45.5, ambiente: { zona: 'valle' },
    toca: 'Tocá la capilla o el edificio vecino.',
    vistas: {
      frente: { target: V(CX + 1, 1.8, CZ + 1), pos: V(CX + 16, 5.5, CZ + 30) }, // from the road, as the photo: the road end and the door wall
      conjunto: { target: V(CX + 8, 0, CZ), pos: V(CX + 34, 26, CZ + 42) },
      planta: desdeArriba([CX + 8, CZ + 2], 120, sur(-45.5)),
    },
    intro: { target: V(5, 2, 0), pos: V(-30, 30, 60) },
    limites: { x: [-100, 100], z: [-80, 100] }, distancia: [5, 250], enfoque: { d: 22, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Bryn Gwyn, Gaiman, Chubut</div><h1>Capilla Seion</h1>
  <p>Capilla galesa de ladrillo en Bryn Gwyn, a unos 10 km al sur de Gaiman, sobre la ruta provincial 7. La actual se levantó en 1888–1889, después de que un temporal destruyera la primera. Es Monumento Histórico Nacional desde 1990.</p>
  ${FUENTE}`,
  };
}
