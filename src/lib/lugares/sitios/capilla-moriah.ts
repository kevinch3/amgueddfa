/**
 * Capilla Moriah · Trelew.
 * Local frame: x = the nave's axis towards the front (NE, towards calle Rivadavia), z = towards the
 * annex (SE). Footprints from OpenStreetMap (chapel: way 459834387; cemetery: way 459834498).
 *
 * Proportion check, on a near-frontal photo by Gastón Cuello (Commons, «Capel Moriah, Trelew 09», CC BY-SA
 * 4.0). Yardstick: the front wall's width, 8.4 m in OpenStreetMap (648 px, 77.1 px/m). Reading ±0.07 m;
 * the yardstick may be off by half a metre, which moves every height by 6 %. Metres above the ground:
 *
 *   front wall     8.4 wide · grey plinth to 1.19 · flat shoulders 0.69 wide at 4.99 · apex 6.50
 *   front door     surround 1.71 wide, apex 3.53 · leaves 1.37 × 2.18 under a pointed fanlight
 *   front windows  surround 0.99 wide, sill 1.23, apex 3.46 · centres 2.4 either side of the door
 *   round vent     0.78 across, centre at 5.17 · wall anchors 3.76 either side, at 3.3 · plaque 1.37 right, at 1.8
 *   annex          10.0 out from the nave and 4.8 wide, its NE wall 6.3 behind the front (OpenStreetMap; the
 *                  photo agrees on the length if its plinth is as high as the nave's). Wikipedia gives 8 × 6.
 *                  NE wall from the nave: window at 2.5, door at 5.1, window at 7.9; windows 1.19 wide with
 *                  their surround, sill 1.19, top 3.3; eave about 4.0, ridge about 5.4
 *
 * Not measured: the nave's side walls (eave taken as 4.6, under the shoulders), its side windows (drawn like
 * the annex's; four on the NW and three on the SE, nine with the front's, as Wikipedia counts), the annex's
 * SW side and end, the back. Placed by eye from the photos: the street wall, the lawn, the path, the
 * information board, the flagpole, the pines. The small block behind the annex is from an earlier reading.
 * No tombs are drawn until real data arrives.
 */
import * as THREE from 'three';
import { marco, desdeArriba } from '../geo';
import { dibujarGales } from '../bandera-gales';
import { nave } from '../capilla';
import type { Contexto, Cara } from '../motor-escena';
import { piezas, Taller } from '../piezas';
import { detalles } from '../detalle';
import type { Sitio } from '../tipos';

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, outlined, polyline, ext, house, parapet, opening, anchor, place, senda, rotulo, flagTex, mallas, objeto, FUENTES, camera } = c;
  const aLocal = marco(48);
  const FUENTE = FUENTES([
    'Wikipedia en español, «<a href="https://es.wikipedia.org/wiki/Capilla_Moriah" target="_blank" rel="noopener">Capilla Moriah</a>» (CC BY-SA 4.0), resumido',
    'plantas: <a href="https://www.openstreetmap.org/way/459834387" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)',
  ]);
  const poligono = ([[-51.7, 84.5], [11.7, 23.5], [-10.1, -2.1], [10.8, -21.2], [-22.8, -61.4], [-78.7, 47.1], [-76.7, 61.4]] as [number, number][]).map(aLocal);

  /* ---------- the chapel ---------- */
  const P = piezas(c), D = detalles(c);
  const chapel = new THREE.Group();
  world.add(chapel);
  const chapelLine = c.linea();
  const ladrillo = P.M.ladrillo, gris = P.lam(0xc9c7c1), blanco = P.M.blanco, chapa = P.lam(P.PAL.chapa), rojo = P.lam(0xb5584a), hierro = new THREE.LineBasicMaterial({ color: 0x5d6461 });
  const NAVE = { x0: -6.85, x1: 6.85, W: 8.4, eave: 4.6, sh: 4.99, apex: 6.5, base: 1.19, ridge: 6.25 };
  const A = { z0: 4.2, L: 10, W: 4.8, xNE: 0.55, eave: 4.0, ridge: 5.4, base: 1.19 }; // the annex: out along z, its NE wall 6.3 m behind the front
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = ladrillo, g: THREE.Object3D = chapel) => { const o = outlined(geo, mat, chapelLine); g.add(o); return o; };
  const en = (g: THREE.Object3D, p: ReturnType<typeof P.ventana>, cara: Cara, u: number, y: number) => P.enCara(g, P.poner(g, p, 0, 0, 0, 0, 1, chapelLine), cara, u, y);
  /** Iron bars over a window `w` wide, from the sill up to `h`. */
  const reja = (w: number, h: number) => P.una(`reja${w}/${h}`, (t: Taller) => {
    for (let k = 0; k <= 4; k++) t.trazo([V(-w / 2 + (w * k) / 4, 0, 0.12), V(-w / 2 + (w * k) / 4, h, 0.12)], hierro);
    for (const y of [0.05, h * 0.38, h * 0.5, h]) t.trazo([V(-w / 2, y, 0.12), V(w / 2, y, 0.12)], hierro);
  });
  const hastial = (w: number, y0: number, sh: number, apex: number, inset: number): [number, number][] => [[-w / 2, y0], [w / 2, y0], [w / 2, sh], [w / 2 - inset, sh], [w / 2 - inset - 0.15, sh + 0.14], [0, apex], [-(w / 2 - inset - 0.15), sh + 0.14], [-(w / 2 - inset), sh], [-w / 2, sh]];
  { // nave: axis along x, a shouldered gable wall rising above the roof at each end
    const N = NAVE, G = 0.4, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
    add(alongX(ext(house(N.W, N.eave, N.ridge), N.x1 - N.x0 - 2 * G)).translate(N.x0 + G, 0, 0));
    for (const x of [N.x1 - G, N.x0]) add(alongX(ext(parapet(N.W, N.sh, N.apex, 0.69), G)).translate(x, 0, 0));
    for (const [x, s] of [[N.x1, 1], [N.x0, -1]] as const) { // the coping, painted red
      const tapa = new THREE.Shape(hastial(N.W + 0.1, N.sh, N.sh, N.apex + 0.02, 0.69).slice(2).map(([u, y]) => new THREE.Vector2(u, y + 0.06)));
      tapa.holes = []; const pts = tapa.getPoints(), bajo = pts.map((q) => new THREE.Vector2(q.x, q.y - 0.12)).reverse();
      add(alongX(ext(new THREE.Shape([...pts, ...bajo]), G + 0.1)).translate(s > 0 ? x - G - 0.05 : x - 0.05, 0, 0), rojo);
    }
    P.techo(chapel, chapelLine, { x0: N.x0 + G + 0.15, x1: N.x1 - G - 0.15, ancho: N.W, alero: N.eave, cumbrera: N.ridge, vuelo: 0.12 });
    const b = add(new THREE.BoxGeometry(N.x1 - N.x0 + 0.1, N.base, N.W + 0.1), gris); b.position.y = N.base / 2;
    for (const [x, s] of [[N.x1, 1], [N.x0, -1]] as const) P.piel(chapel, { axis: 'x', at: x, sign: s }, hastial(N.W, N.base, N.sh, N.apex, 0.69));
    for (const s of [1, -1] as const) P.piel(chapel, { axis: 'z', at: (s * N.W) / 2, sign: s }, [[N.x0, N.base], [N.x1, N.base], [N.x1, N.eave], [N.x0, N.eave]]);
  }
  const anexo = new THREE.Group(); // its own frame: x runs out from the nave (the world's z), z towards the SW
  anexo.position.set(A.xNE - A.W / 2, 0, A.z0 + A.L / 2); anexo.rotation.y = -Math.PI / 2; chapel.add(anexo);
  {
    nave(c, anexo, chapelLine, { largo: A.L, ancho: A.W, alero: A.eave, cumbrera: A.ridge, zocalo: A.base, muro: ladrillo, techo: chapa, zocaloMat: gris, vuelo: 0.1 });
    add(ext(parapet(A.W, A.eave + 0.25, A.ridge + 0.4, 0.5), 0.34).rotateY(Math.PI / 2).translate(A.L / 2 - 0.3, 0, 0), gris, anexo); // the end wall, rendered, rising above the roof
    P.techo(anexo, chapelLine, { x0: -A.L / 2 - 2.2, x1: A.L / 2 - 0.4, ancho: A.W, alero: A.eave, cumbrera: A.ridge, vuelo: 0.2 }); // it runs on into the nave's roof
    for (const s of [1, -1] as const) P.piel(anexo, { axis: 'z', at: (s * A.W) / 2, sign: s }, [[-A.L / 2, A.base], [A.L / 2, A.base], [A.L / 2, A.eave], [-A.L / 2, A.eave]]);
  }
  { const b = add(new THREE.BoxGeometry(2.4, 2.8, 4.4), blanco); b.position.set(-8.1, 1.4, 9.4); } // the small block behind
  { // openings
    const frente: Cara = { axis: 'x', at: NAVE.x1, sign: 1 }, naveNO: Cara = { axis: 'z', at: -NAVE.W / 2, sign: -1 }, naveSE: Cara = { axis: 'z', at: NAVE.W / 2, sign: 1 };
    const aNE: Cara = { axis: 'z', at: -A.W / 2, sign: -1 }, aSO: Cara = { axis: 'z', at: A.W / 2, sign: 1 };
    const ojival = P.ventana({ w: 0.67, h: 2.1, arco: 'ojival', guarda: 'blanco' }), medio = P.ventana({ w: 0.85, h: 2.0, arco: 'medio', guarda: 'blanco' });
    en(chapel, P.puerta({ w: 1.37, h: 3.37, arco: 'ojival', color: blanco, tablas: true }), frente, 0, 0.12);
    for (const u of [-2.4, 2.4]) { en(chapel, ojival, frente, u, 1.3); en(chapel, reja(0.67, 1.3), frente, u, 1.3); }
    place(chapel, opening({ w: 0.78, kind: 'circle' }, chapelLine), frente, 0, 5.17);
    for (const u of [-3.76, 3.76]) { const a = anchor(new THREE.LineBasicMaterial({ color: 0xb5584a })); a.scale.setScalar(1.25); place(chapel, a, frente, u, 3.3); }
    { const pl = outlined(new THREE.BoxGeometry(0.42, 0.3, 0.04), P.lam(0x5d6461), chapelLine); place(chapel, pl, frente, 1.37, 1.8); }
    for (const x of [5.0, 2.9, 0.8]) { en(chapel, medio, naveSE, x, 1.3); en(chapel, reja(0.85, 1.5), naveSE, x, 1.3); }
    for (const x of [4.6, 1.6, -1.4, -4.4]) { en(chapel, medio, naveNO, -x, 1.3); en(chapel, reja(0.85, 1.5), naveNO, -x, 1.3); }
    const lx = (d: number) => -A.L / 2 + d; // along the annex, metres out from the nave
    for (const d of [2.5, 7.9]) { en(anexo, medio, aNE, -lx(d), 1.27); en(anexo, reja(0.85, 1.5), aNE, -lx(d), 1.27); }
    en(anexo, P.puerta({ w: 0.9, h: 2.85, arco: 'medio', color: blanco, tablas: true }), aNE, -lx(5.1), 0.12);
    for (const d of [3.0, 7.5]) en(anexo, medio, aSO, lx(d), 1.27);
    for (const [x, z] of [[NAVE.x1 - 0.1, NAVE.W / 2 + 0.08], [A.xNE + 0.08, A.z0 + A.L - 0.3]]) chapel.add(polyline([V(x, 0, z), V(x, 4.0, z)], hierro)); // downpipes
  }

  /* ---------- flagpole: Argentine flag above, Welsh below ---------- */
  const argentina = flagTex((k, w, h) => {
    k.fillStyle = '#74acdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3);
    k.fillStyle = '#f6b40e'; k.beginPath(); k.arc(w / 2, h / 2, 17, 0, Math.PI * 2); k.fill();
    k.strokeStyle = '#f6b40e'; k.lineWidth = 3;
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; k.beginPath(); k.moveTo(w / 2 + 20 * Math.cos(a), h / 2 + 20 * Math.sin(a)); k.lineTo(w / 2 + 27 * Math.cos(a), h / 2 + 27 * Math.sin(a)); k.stroke(); }
  });
  const gales = flagTex(dibujarGales, 600, 360);
  const flagPivot = new THREE.Group();
  {
    const px = 11, pz = 10, H = 9.5;
    chapel.add(polyline([V(px, 0.6, pz), V(px, H, pz)], inkLine));
    ([[1.6, 0.2], [1.1, 0.4], [0.6, 0.6]] as const).forEach(([s, y]) => { const b = add(new THREE.BoxGeometry(s, 0.2, s)); b.position.set(px, y - 0.1, pz); });
    const FW = 1.7, FH = 1.08;
    flagPivot.position.set(px, 0, pz);
    chapel.add(flagPivot); // turns to face the camera: the pole always on the left
    ([[argentina, H - 0.1], [gales, H - 0.1 - FH - 0.25]] as const).forEach(([tex, top]) => {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      f.position.set(FW / 2, top - FH / 2, 0); flagPivot.add(f);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(f.geometry), inkLine);
      e.position.copy(f.position); flagPivot.add(e);
    });
  }

  /* ---------- the ground ---------- */
  { // wire fence (the OSM outline) and gate by the front
    const pts = poligono.map(([x, z]) => V(x, 0.03, z));
    world.add(polyline(pts, inkLine, true));
    world.add(polyline(pts.map((p) => p.clone().setY(1.0)), softLine, true));
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.round(a.distanceTo(b) / 4);
      for (let k = 0; k < n; k++) { const p = a.clone().lerp(b, k / n); world.add(polyline([p, p.clone().setY(1.0)], softLine)); }
    }
    const gx = 8.5, gz = -6.55;
    for (const dx of [-1, 1]) world.add(polyline([V(gx + dx, 0, gz), V(gx + dx, 1.8, gz)], inkLine));
    world.add(polyline([V(gx - 1, 1.5, gz), V(gx + 1, 1.5, gz)], inkLine));
    for (let k = 1; k < 8; k++) world.add(polyline([V(gx - 1 + k / 4, 0, gz), V(gx - 1 + k / 4, 1.5, gz)], softLine));
  }
  world.add(polyline([V(25, 0.02, -7), V(25, 0.02, 24), V(-8.5, 0.02, 24)], softLine)); // plot edges
  for (const x of [27, 35]) world.add(polyline([V(x, 0.02, -105), V(x, 0.02, 40)], inkLine)); // calle Rivadavia
  c.sendas.push({ pts: [[31, -105], [31, 40]], w: 8 }); // the whole width of the street stays bare
  for (let z = -104; z < 40; z += 6) world.add(polyline([V(31, 0.02, z), V(31, 0.02, z + 3)], softLine));
  { const r = rotulo('calle Rivadavia', 31, 0, 1.0, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  { // the chapel's plot: a lawn, a concrete path to the door, the white wall with pillars and railings on the street
    const cesped = D.plano(D.CESPED), hormigon = D.plano(0xdedbd3);
    D.paño(world, -9.5, 24.6, -6.6, 23.6, cesped, 0.04);
    D.paño(world, NAVE.x1, 24.6, -0.85, 0.85, hormigon, 0.06); D.paño(world, 0.7, NAVE.x1 + 1.6, NAVE.W / 2, NAVE.W / 2 + 1.3, hormigon, 0.06);
    const muro = new THREE.Group(), lineaM = softLine; world.add(muro);
    const tramo = (za: number, zb: number) => {
      muro.add(outlined(new THREE.BoxGeometry(0.3, 0.6, zb - za).translate(25, 0.3, (za + zb) / 2), P.M.blanco, lineaM));
      for (const y of [0.8, 1.25]) muro.add(polyline([V(25, y, za), V(25, y, zb)], hierro));
      for (let z = za + 0.25; z < zb; z += 0.25) muro.add(polyline([V(25, 0.6, z), V(25, 1.3, z)], hierro));
    };
    const pilares = [-6.6, -1.1, 1.1, 6.6, 12.2, 17.8, 23.6];
    for (const z of pilares) muro.add(outlined(new THREE.BoxGeometry(0.5, 1.55, 0.5).translate(25, 0.775, z), P.M.blanco, lineaM));
    pilares.forEach((z, k) => { if (k + 1 < pilares.length && !(z === -1.1)) tramo(z + 0.25, pilares[k + 1] - 0.25); }); // the gap is the gate
    // the information board on the lawn: a dark panel leaning on two legs
    const tabla = new THREE.Group(); tabla.position.set(18.5, 0, 7.5); tabla.rotation.y = Math.PI / 2 - 0.5; world.add(tabla);
    tabla.add(outlined(new THREE.BoxGeometry(2.0, 1.0, 0.05).rotateX(-0.25).translate(0, 1.55, 0), P.lam(0x4f5557), softLine), outlined(new THREE.BoxGeometry(1.8, 0.45, 0.04).rotateX(-1.0).translate(0, 0.95, 0.25), P.M.blanco, softLine));
    for (const dx of [-0.7, 0.7]) tabla.add(outlined(new THREE.BoxGeometry(0.1, 1.2, 0.06).translate(dx, 0.6, 0), P.lam(0x4f5557), softLine));
    // pines behind and beside the chapel
    for (const [k, [x, z, h]] of ([[-13, 14, 11], [-4, 20.5, 12], [3, 21.5, 10], [-15, 4, 12.5], [-14, -4, 10], [21, 21, 9]] as [number, number, number][]).entries()) P.poner(world, P.pino(k), x, 0, z, k, h);
  }
  senda([[-7.8, -7.2], [-3.5, -46], [6, -46]]);
  senda([[-8.4, -8.4], [-23, -8.4]]);
  // marble monolith to Abraham Matthews (Wikipedia) and a stele with a plaque (photos)
  const monoLine = c.linea(), mono = new THREE.Group();
  {
    const a = (geo: THREE.BufferGeometry, y: number, r = 0) => { const o = outlined(geo, wallMat, monoLine); o.position.y = y; o.rotation.y = r; mono.add(o); };
    a(new THREE.BoxGeometry(1.6, 0.3, 1.6), 0.15); a(new THREE.BoxGeometry(1.2, 0.3, 1.2), 0.45); a(new THREE.BoxGeometry(0.9, 1.1, 0.9), 1.15);
    a(new THREE.BoxGeometry(1.05, 0.15, 1.05), 1.78); a(new THREE.CylinderGeometry(0.22, 0.38, 2.4, 4), 3.05, Math.PI / 4); a(new THREE.ConeGeometry(0.27, 0.4, 4), 4.45, Math.PI / 4);
    mono.position.set(13, 0, -4.4);
    world.add(mono);
  }
  { const e = outlined(new THREE.BoxGeometry(0.45, 2.6, 0.7), baseMat, inkLine); e.position.set(10.6, 1.3, -5.6); world.add(e); }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Moriah', linea: chapelLine, hits: mallas(chapel), vuelo: { target: V(0, 3, 0), pos: V(30, 13, 5) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Moriah</h1>
  <dl class="datos"><dt>Inauguración</dt><dd>4 de enero de 1880</dd><dt>Primer pastor</dt><dd>Rev. Abraham Matthews</dd>
  <dt>Nombre</dt><dd>el monte Moriah de la Biblia</dd><dt>Protección</dt><dd>Monumento Histórico Provincial, Ley N.º 568 (6 de octubre de 1965)</dd>
  <dt>Construcción</dt><dd>ladrillo, zócalo de cemento, techo de chapa; nueve ventanas y un cuerpo auxiliar de 8 × 6 m con una puerta y cuatro ventanas</dd></dl>
  <h2>Historia</h2>
  <p>Es la tercera de las primeras capillas galesas del valle inferior del Chubut y sigue en pie: las dos anteriores, levantadas en otros lugares con materiales precarios, no resistieron la gran inundación de 1899.</p>
  <p>Surgió porque los colonos de la zona querían tener culto cerca de sus casas; hasta entonces iban a Rawson. Fue la primera capilla protestante independiente del lugar y, en sus primeros años, también escuela primaria y salón de reuniones de la comunidad.</p>
  <p>La zona rural se llamaba Glyn Du, «valle negro» en galés; con el tiempo tomó el nombre de la capilla. Para el Centenario de la Colonización, en 1965, la Asociación San David le llevó la luz eléctrica y levantó el cerco de mampostería con rejas.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'monolito', tipo: 'monumento', nombre: 'Monolito a Abraham Matthews', linea: monoLine, hits: mallas(mono), vuelo: { target: V(13, 2, -4.4), pos: V(25, 7, -2) },
    ficha: () => `<div class="kicker">Monumento</div><h1>Monolito a Abraham Matthews</h1>
  <p>Monolito de mármol frente a la capilla, pagado por colecta pública en memoria del reverendo Abraham Matthews, primer pastor de Moriah.</p>
  <p>Estaba pensado para la Plaza Independencia, en el centro de Trelew; quedó aquí por pedido expreso de su esposa.</p>
  ${FUENTE}`,
  });

  return {
    eje: 48, ambiente: { zona: 'valle' },
    toca: 'Tocá un cuadro o la capilla.',
    cementerio: {
      poligono, celda: 8, filas: 'ABCDEFGHIJ', x1: 24, z0: -56, ncol: 8, nrow: 10, grilla: 'provisoria', rotulo: 3,
    },
    vistas: {
      frente: { target: V(2, 3, 0), pos: V(52, 5, 4) }, // at street level, across Rivadavia
      conjunto: { target: V(-12, 0, -16), pos: V(66, 52, 44) }, // from over the street: the chapel in front, the cemetery behind it
      planta: desdeArriba([-10, -20], 150, [1, 0]), // from above, Rivadavia at the bottom
    },
    intro: { target: V(1, 3.5, 3), pos: V(78, 13, 34) },
    limites: { x: [-65, 35], z: [-100, 30] }, distancia: [12, 190], enfoque: { d: 20, h: 24 },
    animar: () => { flagPivot.rotation.y = Math.atan2(camera.position.x - flagPivot.position.x, camera.position.z - flagPivot.position.z); }, vivos: [flagPivot],
    inicio: () => `<div class="kicker">Lugar · Trelew, Chubut</div><h1>Capilla Moriah</h1>
  <p>Capilla galesa inaugurada el 4 de enero de 1880 en Glyn Du, al sur de Trelew y cerca del río Chubut. Su primer pastor fue el reverendo Abraham Matthews.</p>
  <p>En el predio, donado por Rhydderch Hughes, está el cementerio donde descansan 38 de los colonos llegados en el <i>Mimosa</i>, entre ellos Abraham Matthews y Lewis Jones. Capilla y cementerio son Monumento Histórico Provincial desde 1965.</p>
  <h2>Cómo se lee</h2>
  <p><b>1.</b> El cementerio está dividido en cuadros de 8 × 8 m: una letra por fila (A, B, C…) y un número por columna, desde la calle Rivadavia. Es una grilla provisoria, hasta conocer el plano del cementerio si lo hay.</p>
  <p><b>2.</b> Tocá un cuadro para acercarte y ver quiénes están ahí, sus fotos y su historia. La capilla y el monolito también se pueden tocar.</p>
  ${FUENTE}`,
  };
}
