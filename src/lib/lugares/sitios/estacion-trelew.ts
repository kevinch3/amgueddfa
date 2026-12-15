/**
 * Estación Trelew · Museo Regional Pueblo de Luis, the old station of the Ferrocarril Central del Chubut.
 * Local frame: x = along the station's long (rail) side, 25.1° from East; z = away from the rails (SSE),
 * the origin near the middle of the building. The outline of the station, the streets, the square and the
 * neighbouring buildings come from OpenStreetMap (way 187760864 and its neighbours). Heights, roofs, the
 * platform canopy and the train come from Commons photos and are approximate.
 * The locomotive (Orenstein & Koppel, 1936) was taken away for restoration in 2026: it is drawn where it
 * stood until then (its card says so). The way in is on the side away from the rails: a porch between two
 * gables, a round terrace and, below it, the Plaza de las Colectividades, a sunk cobbled circle whose two
 * arcs of railing are in OSM; the flagpoles stand round it.
 * Ground: the height grid (30 m) has the station on a slight rise: the land climbs to the north and the plaza
 * lies almost a metre lower. The scene makes its own finer grid from it (`nivel`): level round the station and
 * its yard, the plaza floor cut in at its own level, the real ground beyond. The plaza group is built at its
 * own heights and handed to the ground as fixed.
 * The yard on the rail side is drawn as Commons photos show it in 2021 (lawns from OSM): the locomotive by the
 * east end of the platform, the settlers' wagon and carts on the cobbled walk, the field machines on a lawn.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur, alturaEn, inside, distanciaA, type Punto } from '../geo';
import terreno from '../terrenos/estacion-trelew.json';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, glassMat, outlined, polyline, ext, house, chevron, parapet, opening, place, senda, rotulo, arbol, flagTex, mallas, objeto, FUENTES, FOTOS } = c;
  const L = marco(25.1, [6.0, -3.26]);
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Museo_regional_Pueblo_de_Luis', 'Museo regional Pueblo de Luis')}» (CC BY-SA 4.0), resumido`,
    `planta de la estación, calles y plazas: ${A('https://www.openstreetmap.org/way/187760864', 'OpenStreetMap')} (ODbL)`,
    `forma del edificio, del andén y de la locomotora: fotos de ${A('https://commons.wikimedia.org/wiki/File:Ex_Estaci%C3%B3n_Ferroviaria_de_Trelew_(IV).JPG', 'Ivalú Henriquez')} (CC BY-SA 3.0), ${A('https://commons.wikimedia.org/wiki/File:Estacion_Trelew_y_Plaza_de_las_Colectividades.JPG', 'Gastón Cuello')} (CC BY-SA 3.0) y ${A('https://commons.wikimedia.org/wiki/File:Estaci%C3%B3n_ferroviaria_de_Trelew_locomotora.jpg', 'Rmolfino')} (CC BY-SA 3.0) en Wikimedia Commons`,
  ]);
  const CM = (archivo: string, txt: string) => A('https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(archivo.replace(/ /g, '_')), txt);
  const FUENTE_PATIO = FUENTES([
    `canteros y veredas: ${A('https://www.openstreetmap.org/way/821951812', 'OpenStreetMap')} (ODbL)`,
    `el patio en 2021: ${CM('Area ferrocarrilera.jpg', 'foto de Berebassa')} (CC BY-SA 4.0); en 2015: ${CM('Carro, museo Pueblo de Luis 02.JPG', 'foto de Gastón Cuello')} (CC BY-SA 4.0); en 2013: ${CM('Estación Trelew 2.JPG', 'foto de Gastón Cuello')} (CC BY-SA 3.0); en 2006: ${CM('Estación ferroviaria de Trelew locomotora.jpg', 'foto de Rmolfino')} (CC BY-SA 3.0), en Wikimedia Commons`,
    `hacia 1990 y hacia 1920: ${CM('Orenstein & Koppel narrow gauge steam locomotive N° 12861 of 1936 in Museo Regional Pueblo de Luis at Trelew train station.jpg', 'foto de autor desconocido')} y ${CM('Estación Trelew 1920.jpg', 'foto de autor desconocido')} (dominio público), en Wikimedia Commons`,
  ]);
  const FUENTE_RELIEVE = `<p class="fuente">Relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle.</p>`;
  const FUENTE_TREN = FUENTES([
    `placa de fábrica: ${A('https://commons.wikimedia.org/wiki/File:Locomotora_Orenstein_%26_Koppel,_ex_Estaci%C3%B3n_Trelew.JPG', 'foto de Gastón Cuello en Wikimedia Commons')} (CC BY-SA 4.0)`,
    `tipo, nombre y origen: ${A('http://www.ferrocarrilesenelconosur.co.uk/02Sgremainingrel.html', 'Ferrocarriles en el Cono Sur')}`,
    `la restauración: ${A('https://www.elchubut.com.ar/regionales/2026-8-5-20-59-0-alumnos-de-la-748-comenzaron-la-restauracion-de-la-historica-locomotora-del-pueblo-de-luis', 'El Chubut, 5 de agosto de 2026')}`,
    `forma: ${A('https://commons.wikimedia.org/wiki/File:Estaci%C3%B3n_ferroviaria_de_Trelew_locomotora.jpg', 'foto de Rmolfino en Wikimedia Commons')} (CC BY-SA 3.0)`,
  ]);

  /* ---------- the station: white walls, red tile roofs, the porch with its stepped front ---------- */
  const teja = new THREE.MeshLambertMaterial({ color: 0xc98b72 });
  const estacion = new THREE.Group(), linea = c.linea();
  world.add(estacion);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material = wallMat, g: THREE.Group = estacion, ln = linea) => { const o = outlined(geo, mat, ln); g.add(o); return o; };
  const ZN = -5.7, alero = 3.2, ZF = 7.0, ZG = 7.8, cumG = alero + 2.1; // the rail-side wall (OSM), the eave (photo), the front wall and the two gables that step out of it
  const alongX = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
  { // west wing, across the building: one gable looks at the plaza, the other at the rails
    add(ext(house(5.2, alero, cumG), ZG - ZN).translate(-8.9, 0, ZN));
    add(ext(chevron(5.2, alero, cumG, 0.35), ZG - ZN + 0.6).translate(-8.9, 0.03, ZN - 0.3), teja);
  }
  { // the long body, its roof along x, and the second gable that comes out of it towards the plaza
    const x0 = -6.4, x1 = 11.1, W = ZF - ZN, cum = alero + 2.4, zm = (ZN + ZF) / 2;
    add(alongX(ext(house(W, alero, cum), x1 - x0)).translate(x0, 0, zm));
    add(alongX(ext(chevron(W, alero, cum, 0.35), x1 - x0 + 0.3)).translate(x0, 0.03, zm), teja);
    add(ext(house(5.2, alero, cumG), ZG - ZN).translate(4.3, 0, ZN)); // it runs through: its other gable looks at the rails
    add(ext(chevron(5.2, alero, cumG, 0.35), ZG - ZN + 0.6).translate(4.3, 0.03, ZN - 0.3), teja);
    for (const [x, w, d, top] of [[-5.3, 1.3, 0.9, 7.0], [1.0, 1.3, 0.9, 7.0], [10.5, 0.6, 0.6, 6.5]]) { // white chimneys, each with its cap
      add(new THREE.BoxGeometry(w, top - 4.4, d).translate(x, (top + 4.4) / 2, zm + 0.4));
      add(new THREE.BoxGeometry(w + 0.2, 0.14, d + 0.2).translate(x, top + 0.07, zm + 0.4));
    }
  }
  add(new THREE.BoxGeometry(3.9, 3.4, 5).translate(13.05, 1.7, ZN + 2.5)); // flat-roofed annex at the east end (OSM; photo)
  { // the porch, the way in: white, between the two gables, with a stepped front above its roof line and a mast on it
    const x0 = -4, x1 = -0.6, w = x1 - x0, z0 = 6.0, z1 = 9.7, xc = (x0 + x1) / 2;
    add(new THREE.BoxGeometry(w, 3.3, z1 - z0).translate(xc, 1.65, (z0 + z1) / 2));
    add(ext(parapet(w + 0.3, 3.6, 4.9, 0.35), 0.3).translate(xc, 0, z1 - 0.3));
    place(estacion, opening({ w: 1.5, h: 2.4, kind: 'rect', door: true }, linea), { axis: 'z', at: z1, sign: 1 }, xc, 0.1);
    estacion.add(polyline([V(xc, 0.1, z1 + 0.012), V(xc, 2.5, z1 + 0.012)], linea)); // a double door
    for (const sx of [-1, 1]) estacion.add(polyline([V(xc + sx * (w / 2 - 0.3), 0, z1 + 0.012), V(xc + sx * (w / 2 - 0.3), 3.3, z1 + 0.012)], softLine)); // pilasters
    add(new THREE.CylinderGeometry(0.035, 0.045, 3.4, 5).translate(xc, 4.9 + 1.7, z1 - 0.15), baseMat);
  }
  {
    const ab = (spec: Parameters<typeof opening>[0]) => opening(spec, linea);
    const andenCara = { axis: 'z', at: ZN, sign: -1 } as const;
    const ventana = (xc: number, z: number, w: number, cara: 1 | -1 = 1) => { // the plaza side: wide windows under a flat arch, in small panes
      const g = new THREE.Group(), r = w / 2, h = 1.3, f = 0.2, sh = new THREE.Shape(), arco = (x: number) => h + f * (1 - (x / r) ** 2);
      sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, h); sh.quadraticCurveTo(0, h + 2 * f, -r, h); sh.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), glassMat); m.position.z = -0.004; g.add(m);
      g.add(polyline(sh.getPoints(8), linea, true));
      const n = Math.max(2, Math.round(w / 0.45));
      for (let i = 1; i < n; i++) { const x = -r + (i * w) / n; g.add(polyline([V(x, 0, 0), V(x, arco(x), 0)], softLine)); }
      for (const y of [h / 3, (2 * h) / 3]) g.add(polyline([V(-r, y, 0), V(r, y, 0)], softLine));
      g.add(polyline([V(-r - 0.12, -0.06, 0), V(r + 0.12, -0.06, 0)], linea)); // sill
      g.position.set(xc, 1.0, z + cara * 0.014); if (cara < 0) g.rotation.y = Math.PI; estacion.add(g);
    };
    for (const [u, door] of [[-8.9, false], [-6, true], [-2.5, false], [1, true], [4.3, false], [8, true]] as [number, boolean][]) { // the rail side, under the canopy
      if (door) place(estacion, ab({ w: 1.1, h: 2.4, kind: 'rect', door: true }), andenCara, -u, 0.1); else ventana(u, ZN, 1.5, -1);
    }
    for (const x of [-8.9, 4.3]) { // the two gables over the platform: a king post and a collar under the bargeboards
      const yc = alero + 1.2, m = ((cumG - yc) / (cumG - alero)) * 2.6, z = ZN - 0.62;
      estacion.add(polyline([V(x - m, yc, z), V(x + m, yc, z)], linea)); estacion.add(polyline([V(x, yc - 0.25, z), V(x, cumG + 0.45, z)], linea));
    }
    const frente: [number, number, number, [number, number][]][] = [[-11.5, -6.3, ZG, [[-8.9, 1.9]]], [-6.3, -4, ZF, [[-5.15, 1.1]]], [-0.6, 1.7, ZF, [[0.55, 1.1]]], [1.7, 6.9, ZG, [[4.3, 1.9]]], [6.9, 11.1, ZF, [[9, 1.6]]]];
    for (const [x0, x1, z, huecos] of frente) {
      for (const [xc, w] of huecos) ventana(xc, z, w);
      for (const y of [0.9, 1.7, 2.5]) { // the grey bands that run along the front, broken at each window
        let x = x0;
        for (const [xc, w] of [...huecos, [x1 + 9, 0]]) { const fin = Math.min(x1, xc - w / 2 - 0.14); if (fin > x) estacion.add(polyline([V(x, y, z + 0.012), V(fin, y, z + 0.012)], softLine)); x = xc + w / 2 + 0.14; }
      }
    }
  }

  /* ---------- the platform and its canopy: slim posts, a scalloped valance, the hanging sign ---------- */
  const anden = new THREE.Group(), lineaA = c.linea();
  world.add(anden);
  const xa = -11.8, xb = 11.6, zf = ZN - 3.6;
  const baldosa = new THREE.MeshLambertMaterial({ color: 0xe6cfc3 }), madera = new THREE.MeshLambertMaterial({ color: 0xc4a184 });
  add(new THREE.BoxGeometry(xb - xa + 1.6, 0.3, 4.1).translate((xa + xb) / 2, 0.15, ZN - 2.05), baldosa, anden, lineaA);
  for (const dz of [3.72, 3.92]) anden.add(polyline([V(xa - 0.8, 0.31, ZN - dz), V(xb + 0.8, 0.31, ZN - dz)], softLine)); // the drain along its edge
  {
    const y1 = 3.1, y2 = 2.8;
    const g = new THREE.BufferGeometry().setFromPoints([V(xa, y1, ZN), V(xb, y1, ZN), V(xb, y2, zf), V(xa, y1, ZN), V(xb, y2, zf), V(xa, y2, zf)]);
    g.computeVertexNormals();
    anden.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xdfe3dc, side: THREE.DoubleSide })));
    anden.add(polyline([V(xa, y1, ZN), V(xb, y1, ZN), V(xb, y2, zf), V(xa, y2, zf), V(xa, y1, ZN)], lineaA));
    // the valance: fascia boards with a round end and a drilled hole each, in the proportions of the site's own header
    // (global.css: boards 22 wide and 31 tall, the round end of radius 10, the hole of radius 2.2 at 21 down)
    const tablas = new THREE.MeshBasicMaterial({ color: 0x7f9493, side: THREE.DoubleSide }), liston = new THREE.MeshBasicMaterial({ color: 0x566b6a, side: THREE.DoubleSide });
    const valance = (largo: number, pone: (u: number, v: number) => THREE.Vector3) => {
      const n = Math.round(largo / 0.22), w = largo / n, k = w / 22, sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.lineTo(largo, 0);
      for (let i = n - 1; i >= 0; i--) { const cx = (i + 0.5) * w; sh.lineTo(cx + 10 * k, -20 * k); sh.absarc(cx, -20 * k, 10 * k, 0, -Math.PI, true); sh.lineTo(cx - 10 * k, -20 * k); sh.lineTo(i * w, -20 * k + 0.001); sh.lineTo(i * w, -19 * k); }
      sh.lineTo(0, 0);
      for (let i = 0; i < n; i++) { const h = new THREE.Path(); h.absarc((i + 0.5) * w, -21 * k, 2.2 * k, 0, Math.PI * 2, true); sh.holes.push(h); }
      const mapa = (g: THREE.BufferGeometry) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = pone(q.getX(i), q.getY(i)); q.setXYZ(i, v.x, v.y, v.z); } return g; };
      anden.add(new THREE.Mesh(mapa(new THREE.ShapeGeometry(sh, 5)), tablas));
      anden.add(new THREE.Mesh(mapa(new THREE.PlaneGeometry(largo, 0.05).translate(largo / 2, 0.015, 0)), liston));
      anden.add(polyline(sh.getPoints(5).map((q2) => pone(q2.x, q2.y)), softLine));
    };
    valance(xb - xa, (u, v) => V(xa + u, y2 + v, zf - 0.02));
    for (const x of [xa - 0.02, xb + 0.02]) valance(zf - ZN < 0 ? ZN - zf : zf - ZN, (u, v) => V(x, y1 + ((y2 - y1) * u) / (ZN - zf) + v, ZN - u));
    for (let x = xa + 0.4; x <= xb; x += (xb - xa - 0.8) / 6) { add(new THREE.CylinderGeometry(0.08, 0.1, y2 - 0.3, 8).translate(x, 0.3 + (y2 - 0.3) / 2, zf + 0.25), wallMat, anden, lineaA); add(new THREE.BoxGeometry(0.26, 0.5, 0.26).translate(x, 0.55, zf + 0.25), wallMat, anden, lineaA); }
    const cartel = add(new THREE.BoxGeometry(1.9, 0.5, 0.05).translate(-2.5, 2.05, zf + 0.25), wallMat, anden, lineaA); // «TRELEW», on two chains
    for (const dx of [-0.6, 0.6]) anden.add(polyline([V(-2.5 + dx, 2.3, zf + 0.25), V(-2.5 + dx, y2 - 0.05, zf + 0.25)], softLine));
    const r = rotulo('TRELEW', -2.5, zf + 0.12, 0.32); r.position.y = 2.05; void cartel;
  }
  /** A wheel with spokes: axis along z unless `ejeX`. */
  const ruedaRayos = (g: THREE.Group, ln: THREE.LineBasicMaterial, x: number, y: number, z: number, r: number, mat: THREE.Material, ejeX = false, n = 12) => {
    const w = new THREE.Group();
    w.add(outlined(new THREE.TorusGeometry(r, 0.04, 5, 22), mat, ln)); w.add(outlined(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8).rotateX(Math.PI / 2), mat, ln));
    for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n; w.add(polyline([V(0.09 * Math.cos(a), 0.09 * Math.sin(a), 0), V(r * Math.cos(a), r * Math.sin(a), 0)], ln)); }
    w.position.set(x, y, z); if (ejeX) w.rotation.y = Math.PI / 2; g.add(w); return w;
  };
  const sub = (padre: THREE.Group, x: number, z: number, giro = 0, y = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; padre.add(g); return g; };
  const bancoListones = (padre: THREE.Group, ln: THREE.LineBasicMaterial, x: number, z: number, giro: number, y = 0) => { // a slatted wooden bench on iron legs
    const g = sub(padre, x, z, giro, y);
    add(new THREE.BoxGeometry(1.8, 0.06, 0.45).translate(0, 0.45, 0), madera, g, ln); add(new THREE.BoxGeometry(1.8, 0.4, 0.05).rotateX(-0.2).translate(0, 0.78, 0.24), madera, g, ln);
    for (const dx of [-0.8, 0.8]) g.add(polyline([V(dx, 0, -0.2), V(dx, 0.45, -0.18), V(dx, 0.45, 0.2), V(dx, 0, 0.22)], ln));
  };
  for (const x of [-4.2, 6.2]) bancoListones(anden, lineaA, x, ZN - 0.4, 0, 0.3);
  { // the station's own trolleys, on the platform: a flat one with a rack at each end, and a sack truck leaning beside it
    const g = sub(anden, -0.8, ZN - 2.3, 0, 0.3), gris = new THREE.MeshLambertMaterial({ color: 0xcfd3d0 });
    add(new THREE.BoxGeometry(1.9, 0.1, 1.0).translate(0, 0.5, 0), gris, g, lineaA);
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.06, 0.5, 1.0).translate(sx * 0.92, 0.8, 0), gris, g, lineaA); for (const dz of [-0.5, 0.5]) ruedaRayos(g, lineaA, sx * 0.6, 0.22, dz, 0.22, baseMat, false, 6); }
    const t = sub(anden, 2.3, ZN - 2.6, 0.5, 0.3);
    add(new THREE.BoxGeometry(1.7, 0.07, 0.5).rotateZ(0.42).translate(0, 0.45, 0), gris, t, lineaA);
    for (const dz of [-0.3, 0.3]) ruedaRayos(t, lineaA, 0.62, 0.24, dz, 0.24, baseMat, false, 6);
    for (let k = 0; k < 4; k++) t.add(polyline([V(-0.6 + 0.4 * k, 0.24 + 0.17 * (3 - k) + 0.02, -0.25), V(-0.6 + 0.4 * k, 0.24 + 0.17 * (3 - k) + 0.02, 0.25)], lineaA));
  }

  /* ---------- the train bed: a short narrow-gauge track on gravel, beside the platform ---------- */
  const zv = ZN - 6.2; // track centre line, approximate
  const patio = new THREE.Group(), lineaY = c.linea(); world.add(patio);
  const plano = (pts: [number, number][], color: number, y: number, ln: THREE.LineBasicMaterial | null = softLine) => { // a flat patch of ground, well clear of the paper so it does not flicker
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color })); m.position.y = y; patio.add(m);
    if (ln) patio.add(polyline(pts.map(([x, z]) => V(x, y + 0.01, z)), ln, true));
  };
  const lecho: [number, number][] = [[-12.6, ZN - 4.15], [13.4, ZN - 4.15]]; // gravel between the platform and the curved walk
  for (let i = 0; i <= 12; i++) { const x = 13.4 - (26 * i) / 12; lecho.push([x, ZN - 7.2 - 1.9 * Math.sin((i * Math.PI) / 12)]); }
  plano(lecho, 0xebe8df, 0.05);
  for (const dz of [-0.36, 0.36]) patio.add(outlined(new THREE.BoxGeometry(24.4, 0.07, 0.05).translate(0.3, 0.12, zv + dz), baseMat, softLine));
  for (let x = -11.6; x <= 12.3; x += 0.7) patio.add(outlined(new THREE.BoxGeometry(0.18, 0.06, 1.3).translate(x, 0.07, zv), baseMat, softLine));
  { // weeds between the sleepers (illustrative)
    let q = 11; const al = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }, hierba = new THREE.LineBasicMaterial({ color: 0x9fb08c });
    for (let k = 0; k < 70; k++) { const x = -12 + al() * 18, z = ZN - 4.6 + al() * -3.4, h = 0.12 + al() * 0.2; patio.add(polyline([V(x - 0.08, 0.06, z), V(x, 0.06 + h, z), V(x + 0.09, 0.06, z)], hierba)); }
  }

  /* ---------- the locomotive: Orenstein & Koppel 0-4-0T of 1936, black ---------- */
  const tren = new THREE.Group(), lineaT = new THREE.LineBasicMaterial({ color: 0x8c949a });
  const negro = new THREE.MeshLambertMaterial({ color: 0x33393d });
  const pieza = (geo: THREE.BufferGeometry, mat: THREE.Material = negro) => { const o = outlined(geo, mat, lineaT, 30); tren.add(o); return o; };
  const cil = (r1: number, r2: number, h: number, x: number, y: number, z = 0, eje: 'x' | 'y' | 'z' = 'y') => {
    const g = new THREE.CylinderGeometry(r1, r2, h, 14);
    if (eje === 'x') g.rotateZ(-Math.PI / 2); else if (eje === 'z') g.rotateX(Math.PI / 2);
    return pieza(g.translate(x, y, z));
  };
  const trazo = new THREE.LineBasicMaterial({ color: 0xb9c0c4 }), acero = new THREE.MeshLambertMaterial({ color: 0x8f979c }), bronce = new THREE.MeshLambertMaterial({ color: 0xc9a04a });
  const raya = (pts: THREE.Vector3[], loop = false) => tren.add(polyline(pts, trazo, loop));
  for (const x of [-0.75, 0.75]) for (const s of [-1, 1]) { // two coupled axles, spoked wheels with their tyres
    const z = s * 0.36, zc = s * 0.415;
    cil(0.34, 0.34, 0.09, x, 0.36, z, 'z');
    for (const r of [0.33, 0.27, 0.07]) raya(Array.from({ length: 20 }, (_, i) => V(x + r * Math.cos((i * Math.PI) / 10), 0.36 + r * Math.sin((i * Math.PI) / 10), zc)), true);
    for (let i = 0; i < 8; i++) { const t = (i * Math.PI) / 4 + 0.2; raya([V(x + 0.07 * Math.cos(t), 0.36 + 0.07 * Math.sin(t), zc), V(x + 0.27 * Math.cos(t), 0.36 + 0.27 * Math.sin(t), zc)]); }
  }
  for (const s of [-1, 1]) { // outside cylinders at the front, their rods back to the wheels
    const z = s * 0.63;
    cil(0.17, 0.17, 0.62, 1.55, 0.52, z, 'x');
    for (const x of [1.24, 1.86]) cil(0.19, 0.19, 0.04, x, 0.52, z, 'x');
    pieza(new THREE.BoxGeometry(0.5, 0.3, 0.16).translate(1.55, 0.72, s * 0.5)); // steam chest
    pieza(new THREE.BoxGeometry(2.0, 0.045, 0.03).rotateZ(-0.085).translate(0.25, 0.43, s * 0.5), acero); // connecting rod, to the rear crank pin
    pieza(new THREE.BoxGeometry(1.62, 0.07, 0.03).translate(0, 0.27, s * 0.46), acero); // coupling rod
    for (const x of [-0.75, 0.75]) cil(0.04, 0.04, 0.09, x, 0.27, s * 0.46, 'z');
    pieza(new THREE.BoxGeometry(0.5, 0.03, 0.03).translate(0.95, 0.52, s * 0.52), acero); // slide bar
    raya([V(-0.6, 1.66, s * 0.47), V(2.0, 1.66, s * 0.47)]); // handrail along the boiler
    for (const x of [-0.6, 0.6, 2.0]) raya([V(x, 1.66, s * 0.47), V(x, 1.58, s * 0.43)]);
    for (const [x, y] of [[-2.1, 0.5], [-2.1, 0.25]]) pieza(new THREE.BoxGeometry(0.35, 0.03, 0.2).translate(x, y, s * 0.78)); // cab steps
    raya([V(-2.27, 0.25, s * 0.86), V(-2.27, 0.8, s * 0.86)]); raya([V(-1.93, 0.25, s * 0.86), V(-1.93, 0.8, s * 0.86)]);
  }
  pieza(new THREE.BoxGeometry(4.3, 0.42, 0.62).translate(0, 0.55, 0)); // frame
  pieza(new THREE.BoxGeometry(4.7, 0.06, 1.6).translate(0, 0.79, 0)); // running plate
  for (const x of [-2.35, 2.35]) { // buffer beams, each with one central buffer and its coupling hook
    const d = Math.sign(x);
    pieza(new THREE.BoxGeometry(0.14, 0.38, 1.6).translate(x, 0.6, 0));
    cil(0.07, 0.07, 0.28, x + d * 0.2, 0.62, 0, 'x');
    cil(0.16, 0.16, 0.05, x + d * 0.36, 0.62, 0, 'x');
    raya([V(x + d * 0.08, 0.48, 0), V(x + d * 0.3, 0.44, 0), V(x + d * 0.32, 0.5, 0)]);
  }
  cil(0.5, 0.5, 2.5, 0.9, 1.33, 0, 'x'); // boiler and smokebox
  for (const x of [1.45, 0.35]) cil(0.515, 0.515, 0.05, x, 1.33, 0, 'x'); // boiler bands
  cil(0.42, 0.42, 0.04, 2.17, 1.33, 0, 'x'); // smokebox door, its hinges and its handle
  raya(Array.from({ length: 24 }, (_, i) => V(2.195, 1.33 + 0.36 * Math.sin((i * Math.PI) / 12), 0.36 * Math.cos((i * Math.PI) / 12))), true);
  raya([V(2.2, 1.33, 0), V(2.2, 1.15, 0.12)]); raya([V(2.2, 1.33, 0), V(2.2, 1.2, -0.14)]);
  for (const y of [1.5, 1.16]) raya([V(2.2, y, -0.4), V(2.2, y, -0.1)]);
  pieza(new THREE.BoxGeometry(0.75, 0.5, 0.75).translate(1.72, 0.92, 0)); // smokebox saddle
  cil(0.13, 0.16, 0.6, 1.75, 2.05, 0); // chimney: a stovepipe under a wide spark arrester
  cil(0.34, 0.14, 0.5, 1.75, 2.6, 0);
  cil(0.22, 0.34, 0.16, 1.75, 2.93, 0);
  cil(0.2, 0.25, 0.42, 0.75, 1.98, 0); // dome
  cil(0.12, 0.2, 0.1, 0.75, 2.24, 0);
  for (const dz of [-0.07, 0.07]) { cil(0.045, 0.05, 0.34, 0.75, 2.42, dz); cil(0.02, 0.045, 0.08, 0.75, 2.63, dz); } // the two tall safety valves on it
  cil(0.03, 0.03, 0.22, 0.2, 1.93, 0, 'y'); cil(0.05, 0.05, 0.1, 0.2, 2.07, 0, 'y'); // whistle
  raya([V(0.75, 1.9, 0.2), V(0.75, 1.5, 0.5), V(1.3, 0.95, 0.56), V(1.5, 0.87, 0.56)]); // steam pipe down to a cylinder
  for (const s of [-1, 1]) { // side tanks, riveted, each with its filler lid
    pieza(new THREE.BoxGeometry(1.2, 0.8, 0.34).translate(-0.05, 1.22, s * 0.62));
    const zc = s * 0.795;
    raya([V(-0.6, 0.9, zc), V(0.5, 0.9, zc), V(0.5, 1.55, zc), V(-0.6, 1.55, zc)], true);
    cil(0.09, 0.09, 0.06, 0.2, 1.65, s * 0.62);
    raya([V(-0.25, 1.15, zc + s * 0.02), V(-0.25, 1.3, zc + s * 0.05), V(-0.25, 1.45, zc + s * 0.02)]); // a grab handle
  }
  { // the cab: round windows at the front and the back, arched openings at the sides, a curved roof
    const x0 = -2.3, x1 = -0.65, y0 = 0.82, y1 = 2.55, w = 1.62;
    pieza(new THREE.BoxGeometry(x1 - x0, y1 - y0, w).translate((x0 + x1) / 2, (y0 + y1) / 2, 0));
    const R = 1.4, a = 0.62; // a shallow arc across the cab, from one eave to the other
    const techo = new THREE.CylinderGeometry(R, R, x1 - x0 + 0.25, 16, 1, true, Math.PI / 2 - a, 2 * a).rotateZ(Math.PI / 2);
    pieza(techo.translate((x0 + x1) / 2, y1 - R * Math.cos(a), 0), new THREE.MeshLambertMaterial({ color: 0x33393d, side: THREE.DoubleSide }));
    const hueco = (geo: THREE.BufferGeometry) => { const m = new THREE.Mesh(geo, glassMat); tren.add(m); return m; };
    for (const s of [-1, 1]) { // the name plate and the builder's plate, on the cab side by the door
      tren.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.02).translate(x1 - 0.24, 1.85, s * (w / 2 + 0.01)), bronce));
      tren.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.02).translate(x1 - 0.24, 1.3, s * (w / 2 + 0.01)), bronce));
    }
    pieza(new THREE.BoxGeometry(0.5, 0.7, 1.3).translate(x0 - 0.27, 1.17, 0)); // the coal bunker behind the cab
    for (const [x, ry] of [[x1 + 0.01, Math.PI / 2], [x0 - 0.01, -Math.PI / 2]] as [number, number][])
      for (const z of [-0.42, 0.42]) hueco(new THREE.CircleGeometry(0.22, 14).rotateY(ry).translate(x, 2.0, z));
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(); const r = 0.36, hs = 0.8;
      sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, hs); sh.absarc(0, hs, r, 0, Math.PI, false); sh.lineTo(-r, 0);
      const g = new THREE.ShapeGeometry(sh, 8);
      if (s < 0) g.rotateY(Math.PI);
      hueco(g.translate((x0 + x1) / 2 - 0.3, 1.0, s * (w / 2 + 0.01)));
    }
  }
  const xt = 9.3; // where it stood in 2021: by the east end of the platform, its smokebox to the east (photos; approximate)
  tren.position.set(xt, 0.13, zv);
  world.add(tren);

  /* ---------- around it: the squares, the streets, the neighbours ---------- */
  const huella = (en: EN[], alto = 0, g?: THREE.Group, ln?: THREE.LineBasicMaterial) => {
    const pts = en.map(L);
    if (!alto) { world.add(polyline(pts.map(([x, z]) => V(x, 0.03, z)), softLine, true)); return; }
    const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    g!.add(outlined(new THREE.ExtrudeGeometry(sh, { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2), wallMat, ln!));
  };
  const vecinos = new THREE.Group(), lineaV = new THREE.LineBasicMaterial({ color: 0x8c949a }); world.add(vecinos);
  huella([[17.8, 24.8], [22.6, 19.2], [26.6, 9.1], [28.6, -5.2], [27.3, -15.8], [27.3, -20.7], [31.1, -28.0], [37.5, -32.0], [44.3, -32.9], [99.6, -10.4], [100.3, -8.4], [18.8, 25.7]]); // Plaza del Ferrocarril
  { const [x, z] = L([60, -12]); const r = rotulo('plaza Ferrocarril Central del Chubut', x, z, 1.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  for (const [pts, w] of [
    [[[-30.8, 15.7], [-30.1, 3.8], [-29.2, -2.9], [-27.6, -10.7], [-25.2, -18.0], [-21.9, -26.2], [-17.6, -35.4], [-13.4, -40.6], [-7.6, -45.5], [-1.4, -49.2], [9.1, -54.0]], 8],
    [[[38.6, -40.9], [34.3, -39.5], [30.6, -37.3], [27.2, -32.8], [24.7, -27.6], [23.4, -21.4], [23.5, -15.7], [24.1, -8.1], [23.8, 0.9], [21.7, 10.4], [18.4, 18.7], [15.6, 24.1], [12.6, 27.9], [5.6, 33.6]], 8],
    [[[5.6, 33.6], [-2.9, 34.5], [-10.0, 34.1], [-15.9, 32.9], [-20.8, 30.1], [-25.1, 26.2], [-28.2, 21.5], [-30.8, 15.7]], 8],
    [[[-37.3, 64.8], [-34.6, 51.0], [-32.7, 33.1], [-30.8, 15.7]], 9],
    [[[9.1, -54.0], [-23.8, -68.7], [-32.1, -72.7], [-90.1, -98.3]], 9],
    [[[9.1, -54.0], [15.8, -69.2], [56.5, -161.6]], 8],
    [[[119.2, -5.9], [82.8, -22.3], [38.6, -40.9], [18.8, -49.7], [9.1, -54.0]], 9],
  ] as [EN[], number][]) senda(pts.map(L), w, inkLine);
  { const [x, z] = L([-34, -10]); const r = rotulo('Av. Fontana', x, z, 2, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  { const [x, z] = L([-50, -82]); const r = rotulo('Av. 9 de Julio', x, z, 2, true); r.position.y = 0.3; r.material.opacity = 0.7; }

  /* ---------- the Plaza de las Colectividades, at the door: a sunk cobbled circle, the terrace, the obelisk, the flags round it ---------- */
  const plaza = new THREE.Group(), mastiles = new THREE.Group(), lineaP = c.linea(); world.add(plaza);
  const verde = new THREE.MeshLambertMaterial({ color: 0x3f7a5e }), granito = new THREE.MeshLambertMaterial({ color: 0x7d554c }), oscuro = new THREE.MeshLambertMaterial({ color: 0x4d5257 });
  const adoquin = new THREE.MeshLambertMaterial({ color: 0xdccfbf, side: THREE.DoubleSide }), muro = new THREE.MeshLambertMaterial({ color: 0xf6f3ec, side: THREE.DoubleSide }), ladrillo = new THREE.MeshLambertMaterial({ color: 0xc39a88 });
  const lineaVerde = new THREE.LineBasicMaterial({ color: 0x3f7a5e }), dorado = new THREE.LineBasicMaterial({ color: 0xc9a04a });
  // the circle: centre and radius fitted to the two railings in OSM (ways 821951815 and 821951816); the rest from photos
  const CX = -2.9, CZ = 22.5, RP = 10.8, ZT = 12.6, ZC = 16, HON = 1.1, ZS = CZ + RP, KB = 0.38 - HON;
  const suelo = (_z: number) => 0.03 - HON; // the floor: level, about a metre below the station's ground (the street to the south is nearly as low)
  const tope = (z: number) => (z <= ZT + 0.01 ? 0.12 : KB); // the wall round it: up to the station's level on the north side, a low kerb elsewhere
  const xe = CX + Math.sqrt(RP * RP - (ZC - CZ) ** 2), xw = 2 * CX - xe, a0 = Math.atan2(ZC - CZ, xe - CX);
  const borde: [number, number][] = [[xw, ZT], [xe, ZT]];
  for (let i = 0; i <= 48; i++) { const a = a0 + ((Math.PI - 2 * a0) * i) / 48; borde.push([CX + RP * Math.cos(a), CZ + RP * Math.sin(a)]); }
  /* the ground: a finer grid made here from the 30 m heights. Inside the paved outline round the station (OSM) it is
     level, easing down by the plaza's side to the street; the plaza floor is cut in, a little wider than its wall so the
     slope falls outside it and under the landing; beyond the outline it eases into the real heights over 25 m */
  const EXP: Punto[] = ([[7.0, 18.9], [4.2, 17.8], [1.4, 17.2], [-1.8, 17.6], [-4.1, 18.5], [-3.9, 22.4], [-4.3, 25.8], [-5.6, 29.9], [-8.7, 29.8], [-11.8, 29.2], [-10.9, 25.5], [-10.7, 24.3], [-10.6, 22.5], [-11.0, 20.7], [-12.6, 21.8], [-13.6, 23.0], [-14.3, 24.1], [-16.1, 27.6], [-18.7, 26.0], [-21.5, 23.2], [-19.4, 19.8], [-17.4, 17.2], [-15.1, 15.2], [-13.2, 14.1], [-14.2, 11.4], [-16.1, 8.9], [-18.5, 6.3], [-21.1, 4.5], [-25.1, 2.9], [-24.7, -1.1], [-24.1, -6.1], [-22.6, -11.5], [-20.4, -17.6], [-17.8, -23.5], [-15.2, -29.0], [-12.4, -34.0], [-8.0, -38.8], [-4.1, -42.6], [-0.9, -45.4], [2.1, -47.5], [4.6, -48.6], [6.4, -48.8], [8.5, -48.7], [20.9, -42.9], [22.0, -41.8], [22.9, -40.1], [23.0, -38.2], [22.9, -36.2], [21.2, -31.6], [19.4, -27.0], [18.5, -22.0], [18.5, -16.9], [19.2, -11.9], [19.7, -7.4], [19.7, -2.7], [15.5, -4.4], [15.7, -0.6], [15.2, 3.8], [13.5, 7.7], [11.5, 9.8], [9.7, 11.2], [14.9, 13.7], [13.0, 17.2], [10.4, 20.8]] as EN[]).map(L);
  const suaviza = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
  const real0 = alturaEn(terreno, 0, 0), CALLE = -0.85;
  const nivel = (x: number, z: number, e: number, n: number) => {
    const p: Punto = [x, z];
    if (z > 10.2 && (inside(p, borde) || distanciaA(p, borde) < 3.2)) return -HON;
    const base = CALLE * suaviza((z - 9) / 8);
    return base + (alturaEn(terreno, e, n) - real0 - base) * suaviza(distanciaA(p, EXP) / 25);
  };
  const GL = 480, GP = 3, sintetico = { lado: GL, paso: GP, alturas: Array.from({ length: GL / GP + 1 }, (_, j) => Array.from({ length: GL / GP + 1 }, (_, i) => { const e = -GL / 2 + i * GP, n = GL / 2 - j * GP, [x, z] = L([e, n]); return nivel(x, z, e, n); })) };
  const tender = (g: THREE.BufferGeometry, dy: number) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, suelo(q.getZ(i)) + dy); g.computeVertexNormals(); return g; };
  const aro = (r: number, mat: THREE.LineBasicMaterial, dy = 0.03) => plaza.add(polyline(Array.from({ length: 64 }, (_, i) => { const a = (i * Math.PI) / 32, z = CZ + r * Math.sin(a); return V(CX + r * Math.cos(a), suelo(z) + dy, z); }), mat, true));
  {
    plaza.add(new THREE.Mesh(tender(new THREE.ShapeGeometry(new THREE.Shape(borde.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), 0), adoquin));
    const q: THREE.Vector3[] = []; // the white wall round it, from the floor up to a low kerb
    for (let i = 0; i < borde.length; i++) { const [xa, za] = borde[i], [xb, zb] = borde[(i + 1) % borde.length]; q.push(V(xa, suelo(za), za), V(xb, suelo(zb), zb), V(xb, tope(zb), zb), V(xa, suelo(za), za), V(xb, tope(zb), zb), V(xa, tope(za), za)); }
    const g = new THREE.BufferGeometry().setFromPoints(q); g.computeVertexNormals(); plaza.add(new THREE.Mesh(g, muro));
    plaza.add(polyline(borde.map(([x, z]) => V(x, tope(z), z)), lineaP, true));
    add(new THREE.BoxGeometry(xe - xw + 7, 1.4, ZT - 7.0).translate((xw + xe) / 2, 0.03 - 0.7, (ZT + 7.0) / 2), adoquin, plaza, lineaP); // the paved landing between the door and the steps, at the station's level
    plaza.add(polyline(borde.map(([x, z]) => V(x, suelo(z) + 0.02, z)), softLine, true));
    for (const r of [6.3, 8.4]) aro(r, softLine); // the cobbles, laid in rings
    // the rosette in the floor: a dark disc with a star of the winds
    plaza.add(new THREE.Mesh(tender(new THREE.CircleGeometry(4.6, 48).rotateX(-Math.PI / 2).translate(CX, 0, CZ), 0.015), oscuro));
    plaza.add(new THREE.Mesh(tender(new THREE.CircleGeometry(0.8, 24).rotateX(-Math.PI / 2).translate(CX, 0, CZ), 0.03), muro));
    aro(4.6, lineaP); aro(4.25, dorado, 0.035);
    for (const [ra, rb, giro] of [[4.2, 1.7, 0], [3.1, 1.3, Math.PI / 8]]) plaza.add(polyline(Array.from({ length: 16 }, (_, i) => { const a = giro + (i * Math.PI) / 8, r = i % 2 ? rb : ra, z = CZ + r * Math.sin(a); return V(CX + r * Math.cos(a), suelo(z) + 0.035, z); }), dorado, true));
  }
  const baranda = (pts: [number, number][], y: number) => { // green iron: posts with a ball on top, two rails
    for (const [x, z] of pts) { add(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 6).translate(x, y + 0.5, z), verde, plaza, lineaP); add(new THREE.SphereGeometry(0.11, 8, 6).translate(x, y + 1.08, z), verde, plaza, lineaP); }
    for (const h of [0.45, 0.9]) plaza.add(polyline(pts.map(([x, z]) => V(x, y + h, z)), lineaVerde));
  };
  baranda([[-10.6, 14.2], [-11.6, 15.7], [-12.5, 17.5], [-13.2, 19.1], [-13.6, 20.9], [-13.6, 22.5], [-13.5, 24.3], [-13.0, 25.8], [-12.2, 27.4], [-11.0, 28.9], [-9.7, 30.1]], KB); // OSM, west arc
  baranda([[4.4, 14.5], [5.7, 16.0], [6.7, 17.6], [7.4, 19.3], [7.9, 21.1], [7.9, 23.3], [7.5, 25.5], [6.6, 27.7], [5.4, 30.0]], KB); // OSM, east arc
  { // the terrace at the porch: a round white drum that stands out over the circle, its railing, and a flight of steps on each side
    const TX = -2.5, RT = 4.8;
    add(new THREE.CylinderGeometry(RT, RT, HON + 0.06, 40).translate(TX, (0.06 - HON) / 2, ZT), muro, plaza, lineaP);
    const tapa = new THREE.Mesh(new THREE.CircleGeometry(RT - 0.25, 40).rotateX(-Math.PI / 2).translate(TX, 0.066, ZT), adoquin); plaza.add(tapa);
    baranda(Array.from({ length: 11 }, (_, i) => { const a = (i * Math.PI) / 10; return [TX + (RT - 0.2) * Math.cos(a), ZT + (RT - 0.2) * Math.sin(a)] as [number, number]; }), 0.06);
    for (const [xa, xb] of [[xw + 0.1, TX - RT - 0.5], [TX + RT + 0.5, xe - 0.1]]) for (let k = 0; k < 6; k++) {
      const top = (-HON / 6) * k, pie = -HON - 0.02;
      add(new THREE.BoxGeometry(xb - xa, top - pie, 0.36).translate((xa + xb) / 2, (top + pie) / 2, ZT + 0.18 + 0.36 * k), ladrillo, plaza, lineaP);
    }
    for (const dx of [-3.1, -1.2, 1.2, 3.1]) arbustoBajo(TX + dx, ZT + Math.sqrt(RT * RT - dx * dx) + 0.6);
  }
  function arbustoBajo(x: number, z: number) { const m = outlined(new THREE.SphereGeometry(0.55, 7, 5).scale(1, 0.6, 1).translate(x, suelo(z) + 0.3, z), new THREE.MeshLambertMaterial({ color: 0xb9c7ae }), softLine); plaza.add(m); } // the plants at the foot of the terrace (illustrative)
  const [OX, OZ] = L([5.2, -32.4]); // the Centenary obelisk, where OSM has it: south of the rosette, inside the circle
  {
    const y0 = suelo(OZ);
    add(new THREE.BoxGeometry(2.4, 0.5, 2.4).translate(OX, y0 + 0.25, OZ), granito, plaza, lineaP);
    add(new THREE.CylinderGeometry(0.42, 0.95, 8, 4, 1).rotateY(Math.PI / 4).translate(OX, y0 + 4.5, OZ), granito, plaza, lineaP);
    add(new THREE.ConeGeometry(0.42, 0.7, 4).rotateY(Math.PI / 4).translate(OX, y0 + 8.85, OZ), granito, plaza, lineaP);
    for (let k = 0; k < 5; k++) { const y = y0 + 2.2 + 0.42 * k, m = 0.67 - (0.375 * (y - y0 - 0.5)) / 8; plaza.add(polyline([V(OX - m * 0.7, y, OZ + m + 0.02), V(OX + m * 0.7, y, OZ + m + 0.02)], new THREE.LineBasicMaterial({ color: 0xd9c9c2 }))); } // its inscription, towards the street
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(3.0, 0.45, 0.8).translate(OX + sx * 2.75, y0 + 0.22, OZ + 0.3), granito, plaza, lineaP); // a low bench of the same stone on each side
    const dz = 2.9, yd = suelo(OZ + dz); // and in front of it a low drum with a bronze rosette on top
    add(new THREE.CylinderGeometry(1.5, 1.6, 0.8, 28).translate(OX, yd + 0.4, OZ + dz), baseMat, plaza, lineaP);
    plaza.add(new THREE.Mesh(new THREE.CircleGeometry(1.36, 28).rotateX(-Math.PI / 2).translate(OX, yd + 0.81, OZ + dz), oscuro));
    plaza.add(polyline(Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 2 ? 0.5 : 1.2; return V(OX + r * Math.cos(a), yd + 0.82, OZ + dz + r * Math.sin(a)); }), dorado, true));
    const r = rotulo('Monumento al Centenario', OX, OZ, 1.4, true); r.position.y = 10.6;
  }
  { // the flagpoles of the communities: tall green poles on the pavement behind each arc of railing, round the circle (their places from photos)
    const tela = new THREE.MeshBasicMaterial({ color: 0xf1ede3, side: THREE.DoubleSide });
    world.add(mastiles);
    for (const g of [140, 160, 180, 200, 220, -40, -20, 0, 20, 40]) {
      const a = (g * Math.PI) / 180, x = CX + (RP + 1.0) * Math.cos(a), z = CZ + (RP + 1.0) * Math.sin(a);
      add(new THREE.CylinderGeometry(0.06, 0.1, 9, 6).translate(x, 4.5, z), verde, mastiles, lineaP);
      add(new THREE.SphereGeometry(0.1, 8, 6).translate(x, 9.05, z), verde, mastiles, lineaP);
      add(new THREE.PlaneGeometry(1.5, 0.95).translate(x + 0.8, 8.4, z), tela, mastiles, softLine); // which flag flies on which pole is not drawn
    }
    const [x, z] = L([16.9, -39.3]), argentina = flagTex((k, w, h) => { k.fillStyle = '#74acdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3); k.fillStyle = '#f6b40e'; k.beginPath(); k.arc(w / 2, h / 2, 17, 0, Math.PI * 2); k.fill(); });
    add(new THREE.CylinderGeometry(0.09, 0.14, 15, 8).translate(x, 7.5, z), wallMat, mastiles, lineaP); // the national flag (OSM)
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.54), new THREE.MeshBasicMaterial({ map: argentina, side: THREE.DoubleSide })); f.position.set(x + 1.2, 14.0, z); mastiles.add(f); // kept narrow: a wide standing thing would be given a levelled pad
    for (const [fx, fz] of [[xw - 1.2, ZT - 1.2], [xe + 1.2, ZT - 1.2], [CX - 7.5, ZS + 1.5], [CX + 7.5, ZS + 1.5]]) { // street lamps with three globes (illustrative)
      const g = fz < ZT ? plaza : mastiles; // the two by the steps stand on the landing
      add(new THREE.CylinderGeometry(0.06, 0.1, 4, 6).translate(fx, 2, fz), verde, g, lineaP);
      for (const [dx, dy] of [[-0.35, 4.0], [0, 4.35], [0.35, 4.0]]) g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8).translate(fx + dx, dy, fz), wallMat));
    }
  }
  world.add(polyline(EXP.map(([x, z]) => V(x, 0.03, z)), softLine, true)); // the paved ground round the station, with the plaza (OSM)
  /* ---------- the yard behind, where the rails were: lawns (OSM), a cobbled walk, benches, lamps, and the museum's open-air pieces ---------- */
  const aperos = new THREE.Group(), lineaH = c.linea(); world.add(aperos);
  {
    const cesped = 0xe1e8d5;
    plano([[-15.5, -16.5], [-13.8, -20.5], [-11.6, -24.8], [-9.4, -28.5], [-7.9, -30.4], [-5.9, -32.2], [-3.7, -33.4], [-3.2, -29.5], [-2.4, -26.2], [-1.2, -23.4], [-0.0, -21.6], [-2.0, -19.6], [-4.8, -18.1], [-8.0, -16.8], [-11.2, -16.3]], cesped, 0.06); // OSM way 821951812
    plano([[3.1, -35.1], [7.7, -34.7], [7.0, -31.0], [6.6, -29.8], [5.9, -28.2], [4.8, -26.7], [3.9, -28.4], [3.5, -29.8], [3.3, -31.2]], cesped, 0.06); // 821951813
    plano([[13.6, -32.7], [16.8, -30.7], [19.2, -28.5], [21.0, -26.3], [22.3, -23.9], [23.4, -20.8], [24.3, -17.7], [20.3, -17.4], [17.4, -17.6], [14.6, -18.3], [11.8, -20.0], [10.2, -21.8], [12.0, -25.2], [13.0, -28.4]], cesped, 0.06); // 821951814
    plano([[25.3, -9.4], [25.3, -4.8], [25.0, -0.9], [24.1, 3.3], [22.7, 7.6], [18.2, 7.4], [20.0, 4.0], [21.4, -0.3], [21.5, -4.5], [20.6, -7.2], [19.5, -9.3]], cesped, 0.06); // 821951811
    for (const r of [0, 1.1]) patio.add(polyline(Array.from({ length: 25 }, (_, i) => { const x = 14 - (27 * i) / 24; return V(x, 0.04, ZN - 8.0 - r - 2.1 * Math.sin((i * Math.PI) / 24)); }), softLine)); // the pale bands in the cobbles, following the bed
    for (const [xa, za, xb, zb] of [[4.9, -17.5, 1.2, -32], [5.3, -17.5, 9.6, -31], [4.3, -17.3, -1.2, -21.2], [5.9, -17.3, 10.4, -20.6]]) patio.add(polyline([V(xa, 0.04, za), V(xb, 0.04, zb)], softLine)); // the walks that fan out between the lawns

    const copa = new THREE.MeshLambertMaterial({ color: 0xc9d4bf }), copaRoja = new THREE.MeshLambertMaterial({ color: 0xdcc8bb });
    const planta = (geo: THREE.BufferGeometry, mat: THREE.Material = copa) => world.add(outlined(geo, mat, softLine, 30));
    // the big stone pine at the west end, a cypress, a red-leaved tree and a few shrubs (places from photos)
    planta(new THREE.CylinderGeometry(0.3, 0.42, 6.5, 7).rotateZ(-0.12).translate(-13.6, 3.25, -19.5), wallMat);
    planta(new THREE.SphereGeometry(7.6, 14, 8).scale(1, 0.4, 1).translate(-12.6, 9.2, -21));
    planta(new THREE.ConeGeometry(1.2, 11, 8).translate(-6.2, 5.6, -29.5)); planta(new THREE.CylinderGeometry(0.14, 0.18, 0.5, 5).translate(-6.2, 0.25, -29.5), wallMat);
    planta(new THREE.CylinderGeometry(0.16, 0.22, 2.6, 6).translate(19.6, 1.3, -28), wallMat); planta(new THREE.SphereGeometry(3.3, 10, 7).scale(1, 0.8, 1).translate(19.6, 4.6, -28), copaRoja);
    planta(new THREE.SphereGeometry(1.0, 8, 6).translate(2.4, 0.9, ZN - 9.4)); planta(new THREE.ConeGeometry(1.1, 2.6, 7).translate(19.4, 1.3, -11.6)); planta(new THREE.SphereGeometry(0.7, 7, 5).scale(1, 0.7, 1).translate(13.2, 0.5, -21.5));

    const farol = (x: number, z: number) => { // green iron lamps with two globes
      add(new THREE.CylinderGeometry(0.06, 0.11, 4.2, 6).translate(x, 2.1, z), verde, patio, lineaY);
      patio.add(polyline([V(x - 0.4, 4.25, z), V(x - 0.4, 3.9, z), V(x, 3.6, z), V(x + 0.4, 3.9, z), V(x + 0.4, 4.25, z)], lineaVerde));
      for (const dx of [-0.4, 0.4]) patio.add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8).scale(1, 1.25, 1).translate(x + dx, 4.55, z), wallMat));
    };
    farol(15.5, -19.6); farol(-5.5, ZN - 9.9); farol(-15.5, ZN - 7.5);
    { // the clock on its post at the corner of the platform, and a notice board on the east lawn
      const x = xb + 1.1, z = zf - 0.3;
      add(new THREE.CylinderGeometry(0.06, 0.1, 3.0, 6).translate(x, 1.5, z), verde, anden, lineaA);
      add(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 20).rotateZ(Math.PI / 2).translate(x, 3.35, z), wallMat, anden, lineaA);
      for (const sx of [-1, 1]) anden.add(polyline([V(x + sx * 0.09, 3.35, z), V(x + sx * 0.09, 3.62, z), V(x + sx * 0.09, 3.35, z), V(x + sx * 0.09, 3.35, z + 0.18)], lineaA));
      for (const dx of [-0.5, 0.5]) add(new THREE.CylinderGeometry(0.04, 0.05, 1.5, 5).translate(18.6 + dx, 0.75, -9.6), verde, patio, lineaY);
      add(new THREE.BoxGeometry(1.3, 0.9, 0.06).translate(18.6, 1.75, -9.6), wallMat, patio, lineaY);
    }
    for (const [x, z, giro] of [[5.2, -15.9, 0.05], [8.6, -19.3, -0.9]]) { const g = sub(patio, x, z, giro); add(new THREE.BoxGeometry(4.2, 0.42, 0.9), oscuro, g, lineaY).position.y = 0.21; } // long low benches of dark stone on the walk
    bancoListones(patio, lineaY, -5.4, -17.3, Math.PI + 0.25); bancoListones(patio, lineaY, -9.2, -16.2, Math.PI + 0.12);
    add(new THREE.CylinderGeometry(0.12, 0.16, 8, 6).translate(13.6, 4, -24.6), wallMat, patio, lineaY); // a street pole by the wagon
    { // a rusty valve lying by the buffer
      const g = sub(patio, 12.9, zv - 1.0, 0.4), oxido = new THREE.MeshLambertMaterial({ color: 0xb98a6c });
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 10).rotateZ(Math.PI / 2).translate(0, 0.25, 0), oxido, g, lineaY); add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10).rotateZ(Math.PI / 2).translate(0.38, 0.25, 0), oxido, g, lineaY);
    }

    // the settlers' pieces. The big farm wagon, at the edge of a lawn:
    const negroM = new THREE.MeshLambertMaterial({ color: 0x4a4c4d }), rojo = new THREE.MeshLambertMaterial({ color: 0xb4513f }), amarillo = new THREE.MeshLambertMaterial({ color: 0xd9b54a }), hierro = new THREE.MeshLambertMaterial({ color: 0x8f979c });
    {
      const g = sub(aperos, 10.6, -27.2, 1.25);
      add(new THREE.BoxGeometry(3.5, 0.1, 1.3).translate(0, 1.05, 0), negroM, g, lineaH);
      for (const sz of [-1, 1]) { add(new THREE.BoxGeometry(3.5, 0.8, 0.06).translate(0, 1.5, sz * 0.65), negroM, g, lineaH); for (const y of [1.35, 1.62]) g.add(polyline([V(-1.75, y, sz * 0.69), V(1.75, y, sz * 0.69)], lineaH)); }
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.8, 1.3).translate(sx * 1.75, 1.5, 0), negroM, g, lineaH);
      for (const sz of [-1, 1]) { ruedaRayos(g, lineaH, -1.1, 0.8, sz * 0.82, 0.8, madera, false, 14); ruedaRayos(g, lineaH, 1.2, 0.6, sz * 0.82, 0.6, madera, false, 12); }
      for (const x of [-1.1, 1.2]) add(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6).rotateX(Math.PI / 2).translate(x, x < 0 ? 0.8 : 0.6, 0), hierro, g, lineaH);
      g.add(polyline([V(1.2, 0.6, 0), V(3.9, 0.15, 0)], lineaH));
      const h = sub(aperos, 9.4, -22.9, 1.25); // a hand barrow on red legs beside it
      add(new THREE.BoxGeometry(2.3, 0.07, 0.75).translate(0, 0.72, 0), madera, h, lineaH);
      for (const sx of [-0.7, 0.7]) for (const sz of [-0.32, 0.32]) add(new THREE.BoxGeometry(0.07, 0.72, 0.07).translate(sx, 0.36, sz), rojo, h, lineaH);
      for (const sz of [-0.32, 0.32]) h.add(polyline([V(-1.6, 0.76, sz), V(1.6, 0.76, sz)], lineaH));
    }
    for (const [x, z, giro] of [[1.4, -25.2, 0.3], [-1.6, -28.6, -0.5]]) { // two light carts on red wheels, on the walk by the pine
      const g = sub(aperos, x, z, giro);
      for (const sz of [-1, 1]) ruedaRayos(g, lineaH, 0, 0.62, sz * 0.72, 0.62, rojo, false, 12);
      add(new THREE.BoxGeometry(1.5, 0.3, 1.1).translate(0, 0.9, 0), negroM, g, lineaH); add(new THREE.BoxGeometry(0.5, 0.4, 1.0).translate(-0.4, 1.25, 0), negroM, g, lineaH);
      for (const sz of [-0.45, 0.45]) g.add(polyline([V(0.7, 0.85, sz), V(2.6, 0.5, sz)], lineaH));
    }
    { // the field machines, on the east lawn: a hay rake on tall yellow wheels and a mower
      const g = sub(aperos, 15.6, -26.2, 0.5);
      for (const sx of [-1.1, 1.1]) ruedaRayos(g, lineaH, sx, 0.75, 0, 0.75, amarillo, true, 14);
      add(new THREE.BoxGeometry(2.3, 0.1, 0.1).translate(0, 0.75, 0), hierro, g, lineaH);
      for (let dx = -0.9; dx <= 0.95; dx += 0.2) g.add(polyline([V(dx, 0.75, 0), V(dx, 0.5, -0.5), V(dx, 0.08, -0.35)], lineaH));
      g.add(polyline([V(0, 0.75, 0), V(0, 1.2, 0.3)], lineaH)); add(new THREE.BoxGeometry(0.4, 0.05, 0.35).translate(0, 1.22, 0.35), hierro, g, lineaH);
      const m = sub(aperos, 19.2, -21.6, -0.4);
      for (const sx of [-0.6, 0.6]) ruedaRayos(m, lineaH, sx, 0.42, 0, 0.42, hierro, true, 8);
      add(new THREE.BoxGeometry(1.2, 0.3, 0.4).translate(0, 0.5, 0), hierro, m, lineaH); add(new THREE.BoxGeometry(1.7, 0.05, 0.12).translate(1.5, 0.12, -0.3), amarillo, m, lineaH);
      m.add(polyline([V(0, 0.6, 0), V(-0.1, 1.1, 0.35)], lineaH)); add(new THREE.BoxGeometry(0.4, 0.05, 0.35).translate(-0.1, 1.12, 0.4), hierro, m, lineaH);
      m.add(polyline([V(0, 0.5, -0.2), V(0, 0.4, -2.2)], lineaH));
    }
  }
  for (const [e, n] of [[-34, -2], [14, 16], [20, -4], [8, 27]] as EN[]) { const [x, z] = L([e, n]); if (!(x > -24 && x < 12 && z > -17 && z < -6)) arbol(x, z, 10); } // trees, illustrative, kept off the train bed

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'estacion', tipo: 'edificio', nombre: 'La estación', linea, hits: mallas(estacion), vuelo: { target: V(0, 2.4, 2), pos: V(10, 9, 30) },
    ficha: () => `<div class="kicker">Edificio</div><h1>La estación</h1>
  <dl class="datos"><dt>Fue</dt><dd>estación del Ferrocarril Central del Chubut</dd><dt>Monumento Histórico Nacional</dt><dd>desde 1969</dd>
  <dt>Museo</dt><dd>desde 1968; reabierto el 18 de diciembre de 1984</dd></dl>
  <h2>Historia</h2>
  <p>Las vías desde Puerto Madryn llegaron aquí en 1887. El lugar se llamó primero Cañadón Iván y pronto pasó a llamarse Trelew, «pueblo de Luis» en galés, por Lewis Jones, uno de los impulsores de la colonia. Fue punta de rieles: alrededor se levantaron galpones para materiales y víveres, y casillas para viviendas y oficinas de los obreros. El edificio, de 1889, es junto con la capilla Tabernacl el más antiguo de la ciudad.</p>
  <h2>El museo</h2>
  <p>Lo creó una ordenanza municipal en 1968; cerró en 1983 y volvió a abrir, con el edificio refaccionado, en diciembre de 1984. Tiene siete salas sobre tehuelches y mapuches, la colonia galesa, el ferrocarril, las otras colectividades de la ciudad y los viajeros que recorrieron la costa entre 1520 y 1865, unas 5442 piezas y un archivo de más de 15 000 fotografías.</p>
  <h2>La entrada</h2>
  <p>Se entra por el lado opuesto a las vías: un pórtico blanco de frente escalonado, entre dos hastiales, con ventanas anchas de arco rebajado y tres chimeneas blancas sobre el techo rojo de chapa.</p>
  <p class="ph">Los techos, las alturas y las aberturas se dibujaron a partir de fotos: son aproximados.</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'tren', tipo: 'monumento', nombre: 'La locomotora', linea: lineaT, hits: mallas(tren), vuelo: { target: V(xt, 1.4, zv), pos: V(xt + 7, 4.5, zv - 8) },
    ficha: () => `<div class="kicker">Hoy, en restauración</div><h1>La locomotora</h1>
  <dl class="datos"><dt>Fábrica</dt><dd>Orenstein &amp; Koppel, Berlín-Drewitz</dd><dt>Año</dt><dd>1936</dd><dt>N.º de fábrica</dt><dd>12861 (placa)</dd>
  <dt>Tipo</dt><dd>0-4-0T: dos ejes acoplados, tanques al costado de la caldera, trocha angosta</dd><dt>Le dicen</dt><dd>«Rodolfo»</dd></dl>
  <p>Una pequeña locomotora de vapor de contratista, que según Ferrocarriles en el Cono Sur trabajó en la obra del dique Florentino Ameghino. Estuvo muchos años detrás de la estación, junto al andén, frente al Museo Egidio Feruglio. Hacia 1990 y hasta 2015 las fotos la muestran a mitad del andén, mirando al oeste; en 2021 estaba junto al extremo este, mirando al este, y así se la dibuja.</p>
  <h2>Hoy</h2>
  <p>A mediados de 2026 la retiraron de allí para restaurarla. Hacen el trabajo alumnos de la Escuela 748 (la ex ENET) junto con el Centro de Maquinado Metalúrgico, que pidieron a los vecinos fotos y recuerdos del tren. Mientras tanto el lugar está vacío; aquí se la dibuja donde estaba, como volvería.</p>
  <p class="ph">El lugar exacto de la vía es aproximado, tomado de fotos.</p>
  ${FUENTE_TREN}`,
  });
  objeto({
    id: 'anden', tipo: 'edificio', nombre: 'El andén', linea: lineaA, hits: mallas(anden), vuelo: { target: V(-1, 2, ZN - 2), pos: V(-12, 5, ZN - 15) },
    ficha: () => `<div class="kicker">Edificio</div><h1>El andén</h1>
  <p>Del lado de las vías, el alero del andén se apoya en postes delgados y termina en un borde festoneado; de él cuelga, de dos cadenas, el cartel con el nombre de la estación. Sobre el andén quedan dos bancos, una zorra y una carretilla de la estación, y en la esquina del este un reloj sobre su poste. El encabezado de este sitio toma su aire de aquí: la pared clara, el alero festoneado y el cartel colgado.</p>
  <p class="ph">Medidas aproximadas, a partir de fotos.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'aperos', tipo: 'sector', nombre: 'Carros y herramientas de los colonos', linea: lineaH, hits: mallas(aperos), vuelo: { target: V(12, 1, -25), pos: V(22, 7, -38) },
    ficha: () => `<div class="kicker">Exposición al aire libre</div><h1>Carros y herramientas de los colonos</h1>
  <p>El museo muestra en el patio piezas que usaron los colonos agricultores del valle: un carro grande de cuatro ruedas, de caja oscura, con una angarilla de patas rojas al lado; dos carros livianos de ruedas rojas, y máquinas de campo, entre ellas un rastrillo de ruedas altas amarillas y una guadañadora.</p>
  <p class="ph">Las piezas cambiaron de lugar con los años. Aquí van donde las muestran las fotos de 2015 y 2021, en forma aproximada, y se dibujan sólo algunas.</p>
  ${FUENTE_PATIO}`,
  });
  objeto({
    id: 'patio', tipo: 'sector', nombre: 'El patio de las vías', linea: lineaY, hits: mallas(patio), vuelo: { target: V(3, 0.5, -17), pos: V(24, 16, -44) },
    ficha: () => `<div class="kicker">Patio</div><h1>El patio de las vías</h1>
  <p>Detrás de la estación, del lado del andén, estaba la playa del ferrocarril. Una foto de hacia 1920 la muestra llena de vagones, materiales y gente. Hoy es un paseo de adoquines que se abre en abanico entre canteros, con bancos, faroles y un gran pino, y el museo lo usa de exposición al aire libre. Junto al andén queda un tramo de vía sobre piedra partida.</p>
  <h2>Cómo fue cambiando</h2>
  <dl class="datos"><dt>Hacia 1990</dt><dd>la locomotora a mitad del andén, mirando al oeste</dd>
  <dt>2006 a 2015</dt><dd>igual, con la zorra y la carretilla de la estación delante y las herramientas de campo al lado, sobre la piedra</dd>
  <dt>2021</dt><dd>la locomotora junto al extremo este del andén, mirando al este; las máquinas, en el cantero; los carros, en el paseo. Es lo que se dibuja aquí</dd>
  <dt>2026</dt><dd>se llevan la locomotora a restaurar</dd></dl>
  <p class="ph">Los canteros vienen de OpenStreetMap. El lugar de cada banco, farol, árbol y pieza se tomó de fotos: es aproximado. Las malezas son ilustrativas.</p>
  ${FUENTE_PATIO}`,
  });
  objeto({
    id: 'plaza', tipo: 'monumento', nombre: 'Plaza de las Colectividades', linea: lineaP, hits: [...mallas(plaza), ...mallas(mastiles)], vuelo: { target: V(CX, 1.5, CZ), pos: V(CX + 17, 12, CZ + 26) },
    ficha: () => `<div class="kicker">Plaza</div><h1>Plaza de las Colectividades</h1>
  <p>Frente a la entrada del museo, del lado opuesto a las vías; inaugurada en 2010, con la bandera nacional y las de los países de las colectividades de la ciudad y la región.</p>
  <p>Es una plaza seca: un círculo de adoquines algo más bajo que la vereda, con un rosetón en el piso. Del pórtico se sale a una terraza redonda con baranda, y una escalera a cada lado baja al círculo. Al sur del rosetón está el obelisco del Centenario de la Colonización Galesa, con un tambor bajo delante. Los mástiles de las colectividades rodean el círculo, detrás de las barandas del este y del oeste; el mástil de la bandera nacional queda al sureste.</p>
  <p class="ph">El obelisco, el mástil nacional y las dos barandas en arco están donde los ubica OpenStreetMap, y el círculo sale de esas barandas. La terraza, las escaleras, el rosetón, y el lugar de cada mástil se dibujaron de fotos: son aproximados. El desnivel, cerca de un metro, sale de las fotos y coincide con los datos abiertos de relieve, que ponen la plaza unos 0,8 m más abajo que la estación. No se dibuja qué bandera va en cada mástil; los faroles y las plantas son ilustrativos.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la estación, el andén, la locomotora, el patio, los carros o la plaza.',
    vistas: {
      frente: { nombre: 'Desde la plaza', target: V(-2.5, 1, 18), pos: V(-22, 16, 54) },
      acceso: { nombre: 'La entrada', target: V(-2.5, 2, 10), pos: V(1.5, 3.2, 31.5) },
      anden: { nombre: 'El andén y el tren', target: V(5, 1.5, ZN - 5), pos: V(23, 6.5, -16.5) },
      patio: { nombre: 'El patio', target: V(3, 0.5, -18), pos: V(24, 16, -46) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 150, sur(25.1)) },
    },
    vistaInicial: 'anden',
    intro: { target: V(-4, 2, -2), pos: V(-40, 30, -50) },
    relieve: { datos: sintetico, eje: 25.1, d: [6.0, -3.26], lado: 330, margen: 2.5, curvas: 1, fijos: [plaza] },
    limites: { x: [-110, 110], z: [-120, 110] }, distancia: [6, 420], enfoque: { d: 18, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Trelew, Chubut</div><h1>Estación Trelew · Museo Pueblo de Luis</h1>
  <p>La vieja estación del Ferrocarril Central del Chubut, de 1889, en el centro de Trelew: la ciudad nació alrededor de esta punta de rieles y lleva el nombre de Lewis Jones. Desde 1968 es el museo regional de la ciudad, y es Monumento Histórico Nacional.</p>
  <p>La entrada da a la Plaza de las Colectividades, del lado opuesto a las vías. Detrás, junto al andén, estaba la locomotora de 1936; en 2026 se la llevaron a restaurar, y aquí se la dibuja en su lugar.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la estación, el andén, la locomotora, el patio, los carros y herramientas o la plaza. La planta, las calles y las plazas vienen de OpenStreetMap; las alturas, los techos, el tren y los detalles de la plaza, de fotos (aproximados). Los árboles son ilustrativos.</p>
  <p>El terreno sube hacia el norte y baja cerca de un metro hacia la plaza: sale de datos abiertos de relieve, con una curva de nivel por metro. La explanada de la estación y el piso de la plaza se nivelaron a mano.</p>
  ${FUENTE}${FUENTE_RELIEVE}`,
  };
}
