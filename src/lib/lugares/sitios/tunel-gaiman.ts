/**
 * Túnel de Gaiman: the curved brick railway tunnel of the Ferrocarril Central del Chubut (1914).
 * Local frame: x = East, z = South, origin at the centre of a 700 × 700 m height grid (Terrain Tiles on AWS
 * Open Data, made by scripts/lugares_terreno.py), y = metres above its lowest point, true scale. The
 * tunnel follows its OpenStreetMap line (way 945058529), drawn through a see-through hill; its floor runs
 * straight between the two portals' ground heights (approximate). Each portal is drawn from a Commons photo
 * of the entrance (approximate), with a real opening: the bore is hollow and keeps the arch of the mouths. Round it:
 * the buildings (ground outlines), the square and the lifted railway line on both sides, from OpenStreetMap;
 * the scrub on the barda is illustrative. No cemetery.
 */
import * as THREE from 'three';
import { alturaEn, curvas, type Punto, type Terreno, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import datos from '../terrenos/tunel-gaiman.json';
import entorno from '../terrenos/tunel-gaiman-entorno.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
// OpenStreetMap way 945058529 in metres East/North of the grid's centre (−43.28730, −65.49629)
const TRAZA: Punto[] = [[0, 0], [12.9, -26.3], [35.3, -59.1], [60.7, -83.0], [104.8, -114.5], [152.9, -138.1], [213.3, -160.9], [227.6, -165.8]]
  .map(([e, n]) => [e - 112.7, n + 82.7] as Punto);

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, baseMat, outlined, polyline, roundArch, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const T = datos as unknown as Terreno & { caminos: Punto[][] };
  const h = (e: number, n: number) => alturaEn(T, e, n);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/T%C3%BAnel_de_Gaiman', 'Túnel de Gaiman')}» (CC BY-SA 4.0), resumido`,
    `trazado del túnel, vía levantada, calles, edificios y plaza: ${A('https://www.openstreetmap.org/way/945058529', 'OpenStreetMap')} (ODbL); relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data)`,
    `forma de la boca: ${A('https://commons.wikimedia.org/wiki/File:Gaiman-tunnel-entrance.jpg', 'foto de sironitomas en Wikimedia Commons')} (CC BY-SA 3.0)`,
  ]);

  /* ---------- the barda: solid ground, with contours every 5 m; the tunnel is cut through it ---------- */
  const [e0, n0] = TRAZA[0], [e1, n1] = TRAZA[TRAZA.length - 1];
  const y0 = h(e0, n0), y1 = h(e1, n1);
  const largos = TRAZA.map((_, k) => TRAZA.slice(0, k + 1).reduce((s, p, i, a) => (i ? s + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0), 0));
  const total = largos[largos.length - 1];
  const piso = (k: number) => y0 + ((y1 - y0) * largos[k]) / total;
  const SALIDAS: [Punto, Punto, number][] = [[TRAZA[0], [TRAZA[0][0] - TRAZA[1][0], TRAZA[0][1] - TRAZA[1][1]], y0], [TRAZA[TRAZA.length - 1], [e1 - TRAZA[TRAZA.length - 2][0], n1 - TRAZA[TRAZA.length - 2][1]], y1]];
  /** The ground as drawn: the real heights, heaped over the tube where its cover is thin and cut level in front of
   *  each mouth. `zona` is 1 over the tube and 2 in front of a mouth (the faces between the two are left out). */
  const suelo2 = (e: number, nn: number): [number, number] => {
    const base = h(e, nn);
    for (const [[pe, pn], [fe, fn], yp] of SALIDAS) {
      const l = Math.hypot(fe, fn), a = ((e - pe) * fe + (nn - pn) * fn) / l, lat = Math.abs((e - pe) * fn - (nn - pn) * fe) / l;
      if (a >= 0 && a < 45 && lat < 14) { const w = (lat < 5 ? 1 : (14 - lat) / 9) * (a < 30 ? 1 : (45 - a) / 15); return [base + (yp - base) * w, a < 7 && lat < 5.5 ? 2 : 0]; }
    }
    let mejor = 1e9, yPiso = 0;
    for (let k = 0; k + 1 < TRAZA.length; k++) {
      const [ae, an] = TRAZA[k], [be, bn] = TRAZA[k + 1], dx = be - ae, dy = bn - an, t = Math.min(1, Math.max(0, ((e - ae) * dx + (nn - an) * dy) / (dx * dx + dy * dy)));
      const d = Math.hypot(e - ae - dx * t, nn - an - dy * t);
      if (d < mejor) { mejor = d; yPiso = piso(k) + (piso(k + 1) - piso(k)) * t; }
    }
    if (mejor < 12) { const tapa = yPiso + 6.8, w = mejor < 4.5 ? 1 : (12 - mejor) / 7.5; return [tapa > base ? base + (tapa - base) * w : base, mejor < 5.5 ? 1 : 0]; }
    return [base, 0];
  };
  const hs = (e: number, nn: number) => suelo2(e, nn)[0];
  const NG = 281, geo = new THREE.PlaneGeometry(T.lado, T.lado, NG - 1, NG - 1).rotateX(-Math.PI / 2); // a vertex every 2.5 m
  const pos = geo.attributes.position as THREE.BufferAttribute, zona = new Uint8Array(pos.count);
  for (let k = 0; k < pos.count; k++) { const [y, z] = suelo2(pos.getX(k), -pos.getZ(k)); pos.setY(k, y); zona[k] = z; }
  { const idx = geo.index!, queda: number[] = [];
    for (let k = 0; k < idx.count; k += 3) { const t = [idx.getX(k), idx.getX(k + 1), idx.getX(k + 2)], z = t.map((i) => zona[i]); if (!(z.includes(1) && z.includes(2))) queda.push(...t); }
    geo.setIndex(queda); }
  geo.computeVertexNormals();
  const suelo = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xe9dec8, side: THREE.DoubleSide }));
  const barda = new THREE.Group(); // scenery only: clicks go through it to the tunnel
  barda.add(suelo); world.add(barda);
  for (let nivel = 5; nivel <= 40; nivel += 5) {
    const pts: THREE.Vector3[] = [];
    for (const [[ea, na], [eb, nb]] of curvas(T, nivel)) if (Math.abs(hs(ea, na) - nivel) < 0.6 && Math.abs(hs(eb, nb) - nivel) < 0.6) pts.push(V(ea, nivel + 0.25, -na), V(eb, nivel + 0.25, -nb));
    barda.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), nivel % 10 === 0 ? inkLine : softLine));
  }
  for (const linea of T.caminos) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < linea.length - 1; k++) {
      const [e1, n1] = linea[k], [e2, n2] = linea[k + 1], pasos = Math.max(1, Math.ceil(Math.hypot(e2 - e1, n2 - n1) / 10));
      for (let s = 0; s <= pasos; s++) { const e = e1 + ((e2 - e1) * s) / pasos, nn = n1 + ((n2 - n1) * s) / pasos; pts.push(V(e, hs(e, nn) + 0.6, -nn)); }
    }
    world.add(polyline(pts, inkLine));
  }

  /* ---------- the tunnel: a brick tube along the OSM line, with its track ---------- */
  const tunel = new THREE.Group(), lineaT = c.linea();
  world.add(tunel);
  const eje = new THREE.CatmullRomCurve3(TRAZA.map(([e, nn], k) => V(e, piso(k) + 2.6, -nn)));
  { // the bore: the same arch as the mouths, swept along the line; only its inside exists, darker the deeper it goes
    const P = eje.getSpacedPoints(120), arco = roundArch(5.2, 5.8).getPoints(16), vs: number[] = [], cs: number[] = [], ix: number[] = [];
    const claro = new THREE.Color(0xa87560), hondo = new THREE.Color(0x2b211d), col = new THREE.Color(), paso = total / 120;
    P.forEach((p, k) => {
      const q = P[Math.min(k + 1, P.length - 1)], r = P[Math.max(k - 1, 0)], dx = q.x - r.x, dz = q.z - r.z, l = Math.hypot(dx, dz) || 1;
      col.copy(claro).lerp(hondo, Math.min(1, (Math.min(k, 120 - k) * paso) / 35));
      for (const a of arco) { vs.push(p.x - (dz / l) * a.x, p.y - 2.6 + a.y, p.z + (dx / l) * a.x); cs.push(col.r, col.g, col.b); }
    });
    const m = arco.length;
    for (let k = 0; k + 1 < P.length; k++) for (let j = 0; j + 1 < m; j++) { const a = k * m + j, b = a + 1, c2 = a + m, d = c2 + 1; ix.push(a, c2, b, b, c2, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(ix);
    tunel.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  { // the ballast under the track
    const pts = eje.getSpacedPoints(80);
    const lecho: number[] = [];
    for (let k = 0; k + 1 < pts.length; k++) {
      const c4 = [pts[k], pts[k + 1]].flatMap((p, j) => { const q = pts[Math.min(k + j + 1, pts.length - 1)], r = pts[Math.max(k + j - 1, 0)], dx = q.x - r.x, dz = q.z - r.z, l = Math.hypot(dx, dz) || 1; return [V(p.x - (dz / l) * 1.5, p.y - 2.5, p.z + (dx / l) * 1.5), V(p.x + (dz / l) * 1.5, p.y - 2.5, p.z - (dx / l) * 1.5)]; });
      for (const v of [c4[0], c4[2], c4[1], c4[1], c4[2], c4[3]]) lecho.push(v.x, v.y, v.z);
    }
    const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(lecho, 3));
    tunel.add(new THREE.Mesh(gl, new THREE.MeshBasicMaterial({ color: 0x6f665d, side: THREE.DoubleSide })));
  }
  for (const lado of [-0.72, 0.72]) { // the track kept inside
    const pts = eje.getSpacedPoints(80).map((p, k, a) => {
      const q = a[Math.min(k + 1, a.length - 1)], r = a[Math.max(k - 1, 0)], dx = q.x - r.x, dz = q.z - r.z, l = Math.hypot(dx, dz) || 1;
      return V(p.x - (dz / l) * lado, p.y - 2.45, p.z + (dx / l) * lado);
    });
    tunel.add(polyline(pts, inkLine));
  }

  /* ---------- the two brick portals (photo of the entrance; both drawn alike) ---------- */
  const portal = (e: number, nn: number, fuera: Punto) => {
    const g = new THREE.Group(), add = (geo2: THREE.BufferGeometry, mat: THREE.Material) => g.add(outlined(geo2, mat, lineaT));
    const muro = new THREE.MeshLambertMaterial({ color: 0xc28a6c });
    const cara = new THREE.Shape([new THREE.Vector2(-8, 0), new THREE.Vector2(8, 0), new THREE.Vector2(8, 8.2), new THREE.Vector2(-8, 8.2)]);
    cara.holes.push(new THREE.Path(roundArch(5.2, 5.8).getPoints(12))); // the mouth is a real opening
    add(new THREE.ExtrudeGeometry(cara, { depth: 1.2, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -1.2), muro);
    for (const x of [-4.6, 4.6]) add(new THREE.BoxGeometry(1.8, 9.2, 1.6).translate(x, 4.6, -0.4), muro); // pilasters
    add(new THREE.BoxGeometry(16.4, 0.45, 1.5).translate(0, 5.9, -0.45), baseMat); // stone band
    add(new THREE.BoxGeometry(16.4, 0.35, 1.5).translate(0, 8.35, -0.45), baseMat); // coping
    add(new THREE.BoxGeometry(5.2, 1.6, 0.12).translate(0, 7.0, 0.08), baseMat); // the F.C.C.C. 1914 plaque
    const moldura = polyline(roundArch(5.6, 6.0).getPoints(8), lineaT, true); moldura.position.z = 0.04; g.add(moldura);
    const [x, z] = [e, -nn], [fe, fn] = fuera, l = Math.hypot(fe, fn);
    g.position.set(x, h(e, nn) - 0.05, z);
    g.rotation.y = Math.atan2(fe / l, -fn / l);
    tunel.add(g);
    return { x, z, y: h(e, nn), dx: fe / l, dz: -fn / l };
  };
  const oeste = portal(e0, n0, [TRAZA[0][0] - TRAZA[1][0], TRAZA[0][1] - TRAZA[1][1]]);
  const este = portal(e1, n1, [e1 - TRAZA[TRAZA.length - 2][0], n1 - TRAZA[TRAZA.length - 2][1]]);
  { const r = rotulo('boca oeste', oeste.x + oeste.dx * 6, oeste.z + oeste.dz * 6, 3, true); r.position.y = oeste.y + 13; }
  { const r = rotulo('boca este', este.x + este.dx * 6, este.z + este.dz * 6, 3, true); r.position.y = este.y + 13; }
  { // the old station, now the Museo Histórico Regional (OpenStreetMap point)
    const [e, nn] = [339.6, -166], m = V(e, h(e, nn), -nn);
    world.add(outlined(new THREE.CylinderGeometry(2, 2.5, 10, 8).translate(m.x, m.y + 5, m.z), new THREE.MeshLambertMaterial({ color: 0xb04a3a }), softLine));
    const r = rotulo('vieja estación (Museo Histórico Regional)', m.x - 30, m.z, 7, true); r.position.y = m.y + 16;
  }

  { // the tunnel's course, marked on the ground above it
    const sup = eje.getSpacedPoints(70).map((p) => V(p.x, hs(p.x, -p.z) + 0.8, p.z)), ln = polyline(sup, new THREE.LineDashedMaterial({ color: 0xa8553e, dashSize: 5, gapSize: 3 }));
    ln.computeLineDistances(); barda.add(ln);
    const m = sup[35]; const r = rotulo('el túnel, bajo la barda', m.x, m.z - 14, 5, true); r.position.y = m.y + 3; r.material.opacity = 0.8;
  }

  /* ---------- round it (OpenStreetMap): buildings as ground outlines, the square, the lifted line ---------- */
  const E = entorno as unknown as { edificios: Punto[][]; via: Punto[][]; plazas: Punto[][] };
  const sobre = (linea: Punto[], alto: number) => { // a line laid on the ground, a point every 8 m
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k + 1 < linea.length; k++) { const [ea, na] = linea[k], [eb, nb] = linea[k + 1], m = Math.max(1, Math.ceil(Math.hypot(eb - ea, nb - na) / 8)); for (let j = k ? 1 : 0; j <= m; j++) { const e = ea + ((eb - ea) * j) / m, nn = na + ((nb - na) * j) / m; pts.push(V(e, hs(e, nn) + alto, -nn)); } }
    return pts;
  };
  for (const ed of E.edificios) barda.add(polyline(sobre(ed, 0.5), softLine));
  for (const pl of E.plazas) barda.add(polyline(sobre(pl, 0.5), new THREE.LineBasicMaterial({ color: 0x8fae7a })));
  { const [e, nn] = [217, 88]; const r = rotulo('Plaza España', e, -nn, 5, true); r.position.y = h(e, nn) + 1.5; r.material.opacity = 0.75; }
  const TRAMOS: Punto[][] = [[[-112.7, 82.7], [-122.3, 113.4], [-149.5, 192.9], [-181.5, 308.0], [-196, 345]], [[114.9, -83.1], [131.8, -88.6], [230.7, -124.9], [249.8, -129.9], [297.2, -142.0], [345, -154]]];
  // the lawn's edge, rounded (illustrative)
  const CESPED: Punto[] = new THREE.SplineCurve(([[121, -68], [146, -73], [168, -106], [167, -128], [148, -126], [130, -104], [120, -92]] as Punto[]).map(([e, nn]) => new THREE.Vector2(e, nn)).concat(new THREE.Vector2(121, -68))).getPoints(60).map((q) => [q.x, q.y] as Punto);
  { // by the east mouth: a small park with the tourist information office (building and paths: OpenStreetMap;
    // the lawn's edge, the trees and the benches are illustrative)
    const plazoleta = new THREE.Group(); barda.add(plazoleta);
    const tend = (pol: Punto[], color: number, alto: number) => { // a patch laid on the ground in 2.5 m squares, so that it follows it
      const en = (e: number, nn: number) => { let d = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if (yi > nn !== yj > nn && e < ((xj - xi) * (nn - yi)) / (yj - yi) + xi) d = !d; } return d; };
      const es = pol.map((q) => q[0]), ns = pol.map((q) => q[1]), v: number[] = [], P = 0.8;
      for (let e = Math.min(...es); e < Math.max(...es); e += P) for (let nn = Math.min(...ns); nn < Math.max(...ns); nn += P) if (en(e + P / 2, nn + P / 2)) for (const [de, dn] of [[0, 0], [P, 0], [0, P], [P, 0], [P, P], [0, P]]) v.push(e + de, hs(e + de, nn + dn) + alto, -(nn + dn));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      plazoleta.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
    };
    tend(CESPED, 0xd9dfbf, 0.3);
    plazoleta.add(polyline(sobre(CESPED, 0.4), new THREE.LineBasicMaterial({ color: 0xb4bd97 })));
    const sendero = new THREE.LineBasicMaterial({ color: 0xa3907c });
    for (const sn of [[[115, -83.1], [127, -83.3], [139.7, -79.9]], [[139.7, -79.9], [135.6, -96.1], [106.8, -130.7], [68.2, -157]], [[139.7, -79.9], [113.1, -74], [45.7, -106.7], [18.1, -132.6], [-17.1, -168.5]], [[135.6, -96.1], [150, -112]]] as Punto[][]) for (const d of [-0.6, 0.6]) plazoleta.add(polyline(sobre(sn.map(([e, nn]) => [e + d * 0.5, nn + d] as Punto), 0.55), sendero));
    const oficina: Punto[] = [[151.8, -110.2], [147.4, -117.4], [159.2, -124.6], [163.2, -118.2], [161.3, -117.1], [162.7, -114.9], [156.1, -110.8], [155.2, -112.2]];
    const yo = hs(155, -117), planta = new THREE.Shape(oficina.map(([e, nn]) => new THREE.Vector2(e, nn)));
    const cuerpo = outlined(new THREE.ExtrudeGeometry(planta, { depth: 3.2, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf1e7d3 }), softLine); cuerpo.position.y = yo; plazoleta.add(cuerpo);
    const techo = outlined(new THREE.ExtrudeGeometry(planta, { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc98f7c }), softLine); techo.scale.set(1.04, 1, 1.04); techo.position.set(-155 * 0.04, yo + 3.2, -117 * 0.04); plazoleta.add(techo);
    const tronco = new THREE.MeshLambertMaterial({ color: 0xa89480 }), madera = new THREE.MeshLambertMaterial({ color: 0xb08a66 }), hojas = [0x9fae7c, 0xb1b98a, 0x8f9c74].map((color) => new THREE.MeshLambertMaterial({ color }));
    // trees in the same muted tones as the scrub: a thin trunk and a crown of three uneven lumps, no drawn edges
    for (const [e, nn, k] of [[128, -74, 0.8], [144, -82, 1], [152, -97, 0.75], [136, -110, 0.9], [160, -106, 0.85], [163, -124, 0.7]] as [number, number, number][]) {
      const y = hs(e, nn);
      plazoleta.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1 * k, 0.16 * k, 2.4 * k, 6).translate(e, y + 1.2 * k, -nn), tronco));
      [[0, 3.4, 0, 1.6], [0.9, 2.9, 0.5, 1.2], [-0.8, 3.0, -0.6, 1.25]].forEach(([dx, dy, dz, r], j) => plazoleta.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r * k, 1).scale(1, 0.85, 1).translate(e + dx * k, y + dy * k, -nn + dz * k), hojas[j])));
    }
    for (const [e, nn] of [[133, -86], [141, -99], [146, -108]] as Punto[]) plazoleta.add(outlined(new THREE.BoxGeometry(1.6, 0.45, 0.5).translate(e, hs(e, nn) + 0.4, -nn), madera, softLine));
    { const r = rotulo('plazoleta y Oficina de Informes Turísticos', 158, 132, 2, true); r.position.y = hs(158, -132) + 1; r.material.opacity = 0.85; }
  }
  { // the railway line lifted in 1961: only its bed is left, drawn as a pale strip where OpenStreetMap keeps its trace
    void E.via; // the same trace as E.via, joined into one run on each side and carried to the edge of the block
    for (const t of TRAMOS) {
      const c0 = sobre(t, 0.7), cama: number[] = [];
      for (let k = 0; k + 1 < c0.length; k++) { const a = c0[k], b2 = c0[k + 1], dx = b2.x - a.x, dz = b2.z - a.z, l = Math.hypot(dx, dz) || 1, ox = (-dz / l) * 1.7, oz = (dx / l) * 1.7; for (const [q, sg] of [[a, 1], [b2, 1], [a, -1], [a, -1], [b2, 1], [b2, -1]] as [THREE.Vector3, number][]) cama.push(q.x + ox * sg, q.y - 0.05, q.z + oz * sg); }
      const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(cama, 3));
      barda.add(new THREE.Mesh(gc, new THREE.MeshBasicMaterial({ color: 0xcdbfae, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }))); // the old track bed
    }
    for (const [txt, e, nn] of [['vía levantada, hacia Dolavon', -165, 230], ['vía levantada, hacia Trelew', 250, -118]] as [string, number, number][]) { const r = rotulo(txt, e, -nn, 5, true); r.position.y = h(e, nn) + 4; r.material.opacity = 0.8; }
  }

  /* ---------- scrub on the barda (illustrative): low bushes where the ground is high or steep ---------- */
  {
    let q = 41; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    const dentroDe = (e: number, nn: number, pol: Punto[]) => { let d = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if (yi > nn !== yj > nn && e < ((xj - xi) * (nn - yi)) / (yj - yi) + xi) d = !d; } return d; };
    const sitios: [number, number, number, number][] = [];
    for (let k = 0; k < 9000 && sitios.length < 1400; k++) {
      const e = (al() - 0.5) * 690, nn = (al() - 0.5) * 690, [y, zn] = suelo2(e, nn), pend = Math.hypot(h(e + 6, nn) - h(e - 6, nn), h(e, nn + 6) - h(e, nn - 6)) / 12;
      if (zn || (y < 7 && pend < 0.12)) continue;
      if (Math.hypot(e - 145, nn + 100) < 42 && (dentroDe(e, nn, CESPED) || CESPED.some(([ce, cn]) => Math.hypot(ce - e, cn - nn) < 4))) continue; // not on the lawn
      if (TRAMOS.some((t) => t.some(([ae, an], k) => { if (!k) return false; const [be, bn] = t[k - 1], dx = be - ae, dy = bn - an, u = Math.min(1, Math.max(0, ((e - ae) * dx + (nn - an) * dy) / (dx * dx + dy * dy))); return Math.hypot(e - ae - dx * u, nn - an - dy * u) < 5; }))) continue; // nor on the old track bed // the valley floor is the town: no scrub there
      if (E.edificios.some((ed) => dentroDe(e, nn, ed)) || T.caminos.some((cm) => cm.some(([ce, cn]) => Math.hypot(ce - e, cn - nn) < 7))) continue;
      sitios.push([e, y, -nn, 0.7 + al() * 1.3]);
    }
    for (const [color, resto] of [[0xa9b182, 0], [0xc3bd8c, 1], [0x8f9c74, 2]] as [number, number][]) {
      const grupo = sitios.filter((_, k) => k % 3 === resto), im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color }), grupo.length), m4 = new THREE.Matrix4();
      grupo.forEach(([x, y, z, r], k) => im.setMatrixAt(k, m4.makeScale(r, r * 0.6, r).setPosition(x, y + r * 0.3, z)));
      barda.add(im);
    }
  }

  /* ---------- what can be touched, and its texts ---------- */
  const vista = (p: typeof este, d: number, alto: number) => ({ target: V(p.x, p.y + 4, p.z), pos: V(p.x + p.dx * d + p.dz * d * 0.25, p.y + alto, p.z + p.dz * d - p.dx * d * 0.25) });
  objeto({
    id: 'tunel', tipo: 'monumento', nombre: 'El túnel', linea: lineaT, hits: mallas(tunel), vuelo: vista(este, 30, 9),
    ficha: () => `<div class="kicker">Obra ferroviaria</div><h1>Túnel del Ferrocarril Central del Chubut</h1>
  <dl class="datos"><dt>Construido</dt><dd>1914</dd><dt>Largo</dt><dd>282 m según Wikipedia (unos 290 m el trazado de OpenStreetMap), en curva</dd>
  <dt>Material</dt><dd>ladrillo</dd><dt>Trenes</dt><dd>hasta 1961</dd></dl>
  <h2>Historia</h2>
  <p>El plan original llevaba las vías por la falda de las lomas, a través del pueblo, que quedaba apretado entre el río y las bardas. Gaiman se opuso, y el Ferrocarril Central del Chubut cruzó la barda con este túnel para seguir hasta Dolavon. Para entrar, la traza se cambió desde antes de la estación, que quedó fuera de ruta: los trenes debían retroceder para llegar a ella.</p>
  <p>Lo empezaron mineros de las minas de carbón del sur de Gales, llegados con promesas de tierras que resultaron casi desiertas; muchos dejaron la obra y la siguieron obreros polacos. Los durmientes eran de quebracho. En 1960 los trenes debían cruzarlo a no más de 15 km/h. La línea se cerró en 1961.</p>
  <p>Conserva vías y once refugios donde los peatones se resguardaban al pasar el tren. Desde 2015 tiene once módulos audiovisuales en español, galés e inglés sobre la historia del ferrocarril.</p>
  <p class="ph">El recorrido sigue OpenStreetMap; la altura del piso dentro del túnel y la forma de las bocas son aproximadas. El túnel está dibujado hueco, con la sección en arco de las bocas. Fuera de las bocas, la traza de la vía levantada se marca como una franja clara, sin rieles.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá el túnel.',
    vistas: {
      este: { nombre: 'Boca este', ...vista(este, 32, 8) },
      oeste: { nombre: 'Boca oeste', ...vista(oeste, 32, 8) },
      plazoleta: { nombre: 'Plazoleta', target: V(138, h(138, -95) + 2, 95), pos: V(214, h(138, -95) + 48, 176) },
      recorrido: { nombre: 'Recorrido', target: V(0, 12, 0), pos: V(-280, 380, 540) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 900, sur()) },
    },
    vistaInicial: 'este',
    intro: { target: V(0, 12, 0), pos: V(-220, 200, 380) },
    limites: { x: [-350, 350], z: [-350, 350], y: [0, 40] }, distancia: [2, 1200], enfoque: { d: 40, h: 14 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Túnel de Gaiman</h1>
  <p>Un túnel curvo de ladrillo, de 282 metros, que el Ferrocarril Central del Chubut abrió en 1914 para cruzar la barda y seguir hacia Dolavon. Lo empezaron mineros galeses del carbón. Hoy es un paseo con las viejas vías y paneles sobre la historia del ferrocarril.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el túnel. El recorrido sigue OpenStreetMap. El túnel atraviesa una lengua de la barda que baja hacia el pueblo: el relieve viene de datos abiertos de elevación, a escala real, con curvas de nivel cada 5 m (más marcadas cada 10 m). La barda es sólida y el túnel pasa por debajo: una línea punteada marca su recorrido en la superficie. Esos datos tienen una cuadrícula de unos 20 m, así que suavizan las formas. Las bocas se dibujaron a partir de una foto (aproximadas), con una abertura real: el túnel es hueco, con la misma sección en arco que las bocas. Junto a la boca este están la plazoleta y la Oficina de Informes Turísticos (el edificio y los senderos, de OpenStreetMap; el césped, los árboles y los bancos, ilustrativos). Alrededor, los edificios (en planta), la plaza y la traza de la vía levantada, una franja clara sin rieles, vienen de OpenStreetMap; las matas de la barda son ilustrativas.</p>
  ${FUENTE}`,
  };
}
