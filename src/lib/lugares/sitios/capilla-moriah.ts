/**
 * Capilla Moriah · Trelew.
 * Local frame: x = the nave's axis towards the front (NE, towards calle Rivadavia), z = towards the
 * annex (SE). Footprints from OpenStreetMap (chapel: way 459834387; cemetery: way 459834498);
 * heights estimated from photos. Tombs are samples until real data arrives.
 */
import * as THREE from 'three';
import { marco, desdeArriba } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, roofMat, baseMat, outlined, polyline, SL, T, ext, house, parapet, chevron, opening, anchor, plaque, place, senda, rotulo, flagTex, mallas, objeto, FUENTES, FOTOS, camera } = c;
  const aLocal = marco(48);
  const FUENTE = FUENTES([
    'Wikipedia en español, «<a href="https://es.wikipedia.org/wiki/Capilla_Moriah" target="_blank" rel="noopener">Capilla Moriah</a>» (CC BY-SA 4.0), resumido',
    'plantas: <a href="https://www.openstreetmap.org/way/459834387" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)',
  ]);
  const poligono = ([[-51.7, 84.5], [11.7, 23.5], [-10.1, -2.1], [10.8, -21.2], [-22.8, -61.4], [-78.7, 47.1], [-76.7, 61.4]] as [number, number][]).map(aLocal);

  /* ---------- the chapel ---------- */
  const chapel = new THREE.Group();
  world.add(chapel);
  const chapelLine = c.linea();
  const NAVE = { x0: -6.8, x1: 6.8, W: 8.4, eave: 4.0, sh: 5.3, apex: 7.0, base: 1.3, ridge: 0 };
  const A = { x0: -6.8, x1: -0.8, z0: 4.2, z1: 12.2, eave: 3.8, sh: 4.6, apex: 5.9, base: 1.1, W: 0, xc: 0, ridge: 0 };
  NAVE.ridge = NAVE.eave + (SL * NAVE.W) / 2;
  A.W = A.x1 - A.x0; A.xc = (A.x0 + A.x1) / 2; A.ridge = A.eave + (SL * A.W) / 2;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat) => { const o = outlined(geo, mat, chapelLine); chapel.add(o); return o; };
  { // nave: axis along x, front at x1
    const N = NAVE, P = 0.4, alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
    add(alongX(ext(house(N.W, N.eave, N.ridge), N.x1 - N.x0 - 2 * P)).translate(N.x0 + P, 0, 0));
    add(alongX(ext(parapet(N.W, N.sh, N.apex, 0.7), P)).translate(N.x1 - P, 0, 0));
    add(alongX(ext(parapet(N.W, N.sh, N.apex, 0.7), P)).translate(N.x0, 0, 0));
    add(alongX(ext(chevron(N.W, N.eave, N.ridge, 0.3), N.x1 - N.x0 - 2 * P)).translate(N.x0 + P, 0.03, 0), roofMat);
    const b = add(new THREE.BoxGeometry(N.x1 - N.x0 + 0.06, N.base, N.W + 0.06), baseMat);
    b.position.y = N.base / 2;
  }
  { // annex (Wikipedia: 8 × 6 m, one door and four windows): axis along z, against the nave's SE side
    const P = 0.4;
    add(ext(house(A.W, A.eave, A.ridge), A.z1 - A.z0 - P).translate(A.xc, 0, A.z0));
    add(ext(parapet(A.W, A.sh, A.apex, 0.5), P).translate(A.xc, 0, A.z1 - P));
    const zIn = (NAVE.ridge - A.ridge) / SL; // where the annex ridge meets the nave roof
    add(ext(chevron(A.W, A.eave, A.ridge, 0.3), A.z1 - P - zIn).translate(A.xc, 0.03, zIn), roofMat);
    const ch = add(new THREE.BoxGeometry(0.7, 0.8, 0.45)); ch.position.set(A.xc, A.apex + 0.3, A.z1 - 0.2);
    const b = add(new THREE.BoxGeometry(A.W + 0.06, A.base, A.z1 - A.z0 + 0.03), baseMat);
    b.position.set(A.xc, A.base / 2, (A.z0 + A.z1) / 2 + 0.015);
    const yE = A.eave - SL * 0.3 + T + 0.02, zE = NAVE.W / 2 + 0.3; // valleys
    for (const sg of [-1, 1]) chapel.add(polyline([V(A.xc + sg * (A.W / 2 + 0.3), yE, zE), V(A.xc, A.ridge + T + 0.02, zIn)], chapelLine));
  }
  { const b = add(new THREE.BoxGeometry(2.4, 2.8, 4.4)); b.position.set(-8.0, 1.4, 9.4); } // toilets
  { // openings
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, chapelLine);
    const pon = (o: THREE.Object3D, f: Parameters<typeof place>[2], u: number, y: number) => place(chapel, o, f, u, y);
    const frente = { axis: 'x', at: NAVE.x1, sign: 1 } as const, naveNO = { axis: 'z', at: -NAVE.W / 2, sign: -1 } as const, naveSE = { axis: 'z', at: NAVE.W / 2, sign: 1 } as const;
    const anexoNE = { axis: 'x', at: A.x1, sign: 1 } as const, anexoSO = { axis: 'x', at: A.x0, sign: -1 } as const;
    pon(ab({ w: 1.5, h: 3.7, kind: 'pointed', door: true }), frente, 0, 0);
    pon(ab({ w: 1.0, h: 2.5, kind: 'pointed' }), frente, -2.5, 1.4); pon(ab({ w: 1.0, h: 2.5, kind: 'pointed' }), frente, 2.5, 1.4);
    pon(ab({ w: 0.8, kind: 'circle' }), frente, 0, 5.6);
    pon(anchor(chapelLine), frente, -3.55, 3.8); pon(anchor(chapelLine), frente, 3.55, 3.8); pon(plaque(chapelLine), frente, 1.4, 2.0);
    for (const x of [5.0, 2.9, 0.8]) pon(ab({ w: 0.95, h: 2.3 }), naveSE, x, 1.4);
    for (const x of [4.6, 1.6, -1.4, -4.4]) pon(ab({ w: 0.95, h: 2.3 }), naveNO, -x, 1.4);
    pon(ab({ w: 0.95, h: 2.0 }), anexoNE, -10.6, 1.2); pon(ab({ w: 1.0, h: 2.7, door: true }), anexoNE, -8.2, 0); pon(ab({ w: 0.95, h: 2.0 }), anexoNE, -5.8, 1.2);
    pon(ab({ w: 0.95, h: 2.0 }), anexoSO, 6.0, 1.2); pon(ab({ w: 0.95, h: 2.0 }), anexoSO, 10.4, 1.2);
  }

  /* ---------- flagpole: Argentine flag above, Welsh below ---------- */
  const argentina = flagTex((k, w, h) => {
    k.fillStyle = '#74acdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3);
    k.fillStyle = '#f6b40e'; k.beginPath(); k.arc(w / 2, h / 2, 17, 0, Math.PI * 2); k.fill();
    k.strokeStyle = '#f6b40e'; k.lineWidth = 3;
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; k.beginPath(); k.moveTo(w / 2 + 20 * Math.cos(a), h / 2 + 20 * Math.sin(a)); k.lineTo(w / 2 + 27 * Math.cos(a), h / 2 + 27 * Math.sin(a)); k.stroke(); }
  });
  const gales = flagTex((k, w, h) => {
    k.fillStyle = '#fff'; k.fillRect(0, 0, w, h / 2); k.fillStyle = '#00a651'; k.fillRect(0, h / 2, w, h / 2);
    k.fillStyle = '#d30731'; k.strokeStyle = '#d30731'; k.lineCap = 'round'; k.lineJoin = 'round';
    k.beginPath(); k.ellipse(152, 100, 52, 20, -0.05, 0, Math.PI * 2); k.fill();
    k.beginPath(); k.moveTo(112, 92); k.lineTo(88, 58); k.lineTo(66, 50); k.lineTo(56, 60); k.lineTo(74, 66); k.lineTo(84, 72); k.lineTo(100, 104); k.fill();
    k.beginPath(); k.moveTo(130, 84); k.lineTo(150, 30); k.lineTo(170, 48); k.lineTo(186, 28); k.lineTo(200, 50); k.lineTo(214, 40); k.lineTo(192, 88); k.fill();
    k.lineWidth = 9; k.beginPath(); k.moveTo(200, 104); k.quadraticCurveTo(250, 130, 240, 78); k.stroke();
    k.beginPath(); k.moveTo(232, 74); k.lineTo(252, 66); k.lineTo(244, 88); k.fill();
    k.lineWidth = 8;
    for (const x of [118, 134, 176, 192]) { k.beginPath(); k.moveTo(x, 110); k.lineTo(x - 4, 140); k.lineTo(x - 14, 142); k.stroke(); }
  });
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
  for (let z = -104; z < 40; z += 6) world.add(polyline([V(31, 0.02, z), V(31, 0.02, z + 3)], softLine));
  { const r = rotulo('calle Rivadavia', 31, 0, 1.0, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  senda([[NAVE.x1, 0], [25, 0]], 1.6);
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
  ${FOTOS(4)}${FUENTE}`,
  });
  objeto({
    id: 'monolito', tipo: 'monumento', nombre: 'Monolito a Abraham Matthews', linea: monoLine, hits: mallas(mono), vuelo: { target: V(13, 2, -4.4), pos: V(25, 7, -2) },
    ficha: () => `<div class="kicker">Monumento</div><h1>Monolito a Abraham Matthews</h1>
  <p>Monolito de mármol frente a la capilla, pagado por colecta pública en memoria del reverendo Abraham Matthews, primer pastor de Moriah.</p>
  <p>Estaba pensado para la Plaza Independencia, en el centro de Trelew; quedó aquí por pedido expreso de su esposa.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  return {
    toca: 'Tocá un cuadro o la capilla.',
    cementerio: {
      poligono, celda: 8, filas: 'ABCDEFGHIJ', x1: 24, z0: -56, ncol: 8, nrow: 10, grilla: 'provisoria', rotulo: 3,
      semilla: 1880, densidad: (cx) => (cx < 8 ? 0.6 : 0.2), maxTumbas: 6,
    },
    vistas: {
      fachada: { nombre: 'Fachada', target: V(2, 3, 0), pos: V(52, 5, 4) }, // at street level, across Rivadavia
      cementerio: { nombre: 'Cementerio', target: V(-18, 0, -22), pos: V(-62, 70, -70) },
      planta: { nombre: 'Planta', ...desdeArriba([-10, -20], 150, [1, 0]) }, // from above, Rivadavia at the bottom
    },
    vistaInicial: 'fachada',
    intro: { target: V(1, 3.5, 3), pos: V(78, 13, 34) },
    limites: { x: [-65, 35], z: [-100, 30] }, distancia: [12, 190], enfoque: { d: 20, h: 24 },
    animar: () => { flagPivot.rotation.y = Math.atan2(camera.position.x - flagPivot.position.x, camera.position.z - flagPivot.position.z); },
    inicio: () => `<div class="kicker">Lugar · Trelew, Chubut</div><h1>Capilla Moriah</h1>
  <p>Capilla galesa inaugurada el 4 de enero de 1880 en Glyn Du, al sur de Trelew y cerca del río Chubut. Su primer pastor fue el reverendo Abraham Matthews.</p>
  <p>En el predio, donado por Rhydderch Hughes, está el cementerio donde descansan 38 de los colonos llegados en el <i>Mimosa</i>, entre ellos Abraham Matthews y Lewis Jones. Capilla y cementerio son Monumento Histórico Provincial desde 1965.</p>
  <h2>Cómo se lee</h2>
  <p><b>1.</b> El cementerio está dividido en cuadros de 8 × 8 m: una letra por fila (A, B, C…) y un número por columna, desde la calle Rivadavia. Es una grilla provisoria, hasta conocer el plano del cementerio si lo hay.</p>
  <p><b>2.</b> Los cuadros dorados tienen tumbas registradas. Por ahora son tumbas de ejemplo.</p>
  <p><b>3.</b> Tocá un cuadro para acercarte y ver quiénes están ahí, sus fotos y su historia. La capilla y el monolito también se pueden tocar.</p>
  ${FUENTE}`,
  };
}
