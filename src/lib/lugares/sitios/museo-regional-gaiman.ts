/**
 * Museo Histórico Regional · Gaiman, in the old railway station (1909).
 * Local frame: x = along calle 28 de Julio (14° from East), z = away from the street (SSE), the origin at
 * the museum's point on the map (OpenStreetMap node 2557858598). OpenStreetMap has no outline for the
 * station: it is set 2.2 m east and 4.1 m south of that point, by eye, so that its veranda and its west
 * gable stand as far from the two streets as the photos show.
 *
 * Proportion check. The yardstick is the brick course on the west gable, taken as 7.5 cm (bricks three
 * courses long, as in English bond sizes), counted on Gastón Cuello's frontal photo of that gable:
 *
 *   gable width 8.8 · wall top (eave) 3.7 · ridge 6.5 · window in its surround 1.25 × 2.05, sill 0.75,
 *   the two windows 2.08 either side of the middle · the brick strip up the middle 0.55
 *
 * The length (13.5), the street front (a window 4.27 either side of the middle, the recess 3.7 wide with
 * the double door), the veranda (3.4 deep, posts at ±2.3 and ±6.6, eave 2.7) and the fretwork (boards
 * 0.15 wide, 0.38 long) were scaled from the eave height on square-on reference views (not kept, not a
 * source). Cross-check: the gable width from the brick count (9.0) and from the eave height on another
 * view (8.7) agree to 0.3 m. Good to about ±0.3 m.
 *
 * Not seen in any view, drawn plain or taken from the other side: the back wall, the east gable's second
 * window, the depth of the recess (drawn as a shaded panel), the small brick building at the back corner
 * (its size by eye), the shed's height and door (from one photo of its front), the fence's length, the
 * place of every tree and of the blue sign.
 */
import * as THREE from 'three';
import { desdeArriba, sur } from '../geo';
import { detalles, type CaraMuro, type Hueco } from '../detalle';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/museo-regional-gaiman.json';

type P = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, softLine, wallMat, glassMat, outlined, polyline, ext, house, chevron, place, senda, rotulo, mallas, objeto, FUENTES, FOTOS } = c;
  const d = detalles(c);
  const COMMONS = 'https://commons.wikimedia.org/wiki/File:';
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Museo_hist%C3%B3rico_regional_de_Gaiman', 'Museo histórico regional de Gaiman')}» y «${A('https://es.wikipedia.org/wiki/Estaci%C3%B3n_Gaiman', 'Estación Gaiman')}» (CC BY-SA 4.0), resumidos`,
    `ubicación, calles, galpón y edificios vecinos: ${A('https://www.openstreetmap.org/node/2557858598', 'OpenStreetMap')} (ODbL)`,
    `forma de la estación: ${A(COMMONS + 'Estaci%C3%B3n-Gaiman-FCGR.jpg', 'foto de Gustavo9089')} y fotos de Gastón Cuello (${A(COMMONS + 'Estaci%C3%B3n_Gaiman_(1).JPG', 'cartel y cenefa')}, ${A(COMMONS + 'Estaci%C3%B3n_Gaiman_(3).JPG', 'hastial')}, ${A(COMMONS + 'Estaci%C3%B3n_Gaiman_(4).JPG', 'galpón')}) en Wikimedia Commons (CC BY-SA 3.0)`,
    `cartel azul: ${A(COMMONS + 'Estaci%C3%B3n_Gaiman_(2).JPG', 'foto de Gastón Cuello en Wikimedia Commons')} (dominio público)`,
  ]);

  /* ---------- measures ---------- */
  const L = 13.5, W = 8.8, HE = 3.7, HR = 6.5; // length, width, wall top and ridge
  const VO = 0.35, VG = 0.27;                   // the roof's overhang at the eaves and at the gables
  const xW = -L / 2, xE = L / 2, zN = -W / 2, zS = W / 2;
  const GD = 3.4, Y1 = 3.35, Y2 = 2.72;        // the veranda: depth, height at the wall and at the front
  const zF = zN - GD, xa = xW - 0.3, xb = xE + 0.3;
  const PISO = 0.15;                            // the paved platform
  const BX = 2.2, BZ = 4.1;                     // the station's centre, from the map's point

  /* ---------- materials ---------- */
  const ladrillo = d.mat(0xc27f63), sombra = d.mat(0x9a6450), verde = new THREE.MeshLambertMaterial({ color: 0xa6bd7c, side: THREE.DoubleSide });
  const crema = d.mat(0xeadfae), amarillo = d.mat(0xe6d38c), blanco = d.mat(0xf5f3ec), losa = d.mat(0xdcb9aa), gris = d.mat(0xc4ccd0);
  const hilada = new THREE.LineBasicMaterial({ color: 0xa9664d }), barra = new THREE.LineBasicMaterial({ color: 0xfbfaf5 });
  const tenue = new THREE.LineBasicMaterial({ color: 0xcdc9c0 }), ocre = new THREE.LineBasicMaterial({ color: 0xcfa62e });

  const est = new THREE.Group(); est.position.set(BX, 0, BZ); world.add(est);
  const cuerpo = new THREE.Group(), gal = new THREE.Group(); est.add(cuerpo, gal);
  const lineaE = c.linea(), lineaG = c.linea();

  const caja = (g: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, l: THREE.LineBasicMaterial) => {
    const o = outlined(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m, l);
    g.add(o); return o;
  };
  /** Flat pieces (x across, y up) laid on a wall face, as `place` does. */
  const sobre = (g: THREE.Object3D, cara: CaraMuro, u: number, y: number, ...piezas: THREE.Object3D[]) => { const k = new THREE.Group(); k.add(...piezas); place(g, k, cara, u, y); return k; };
  const lleno = (s: THREE.Shape, m: THREE.Material, z = -0.02, y = 0) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), m); o.position.set(0, y, z); return o; };
  const borde = (s: THREE.Shape, l: THREE.LineBasicMaterial, y = 0) => { const o = polyline(s.getPoints(8), l, true); o.position.y = y; return o; };
  const recto = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return s; };
  const rebajado = (w: number, h: number, flecha = 0.06) => {
    const r = w / 2, s = new THREE.Shape();
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - flecha); s.quadraticCurveTo(0, h + flecha, -r, h - flecha); s.lineTo(-r, 0);
    return s;
  };

  /* ---------- the fretwork: upright boards ending in a point, two curved cuts facing each other at every joint ---------- */
  const tabla = (() => {
    const w = 64, H = 160, cv = document.createElement('canvas'); cv.width = w; cv.height = H; const k = cv.getContext('2d')!;
    k.fillStyle = '#f7f5ee'; k.strokeStyle = '#8f938d'; k.lineWidth = 2.5;
    k.beginPath(); k.moveTo(0, 0); k.lineTo(w, 0); k.lineTo(w, 0.7 * H);
    k.bezierCurveTo(0.8 * w, 0.71 * H, 0.7 * w, 0.76 * H, 0.76 * w, 0.8 * H); // the neck
    k.bezierCurveTo(0.86 * w, 0.87 * H, 0.64 * w, 0.92 * H, 0.5 * w, H);      // the swell and the point
    k.bezierCurveTo(0.36 * w, 0.92 * H, 0.14 * w, 0.87 * H, 0.24 * w, 0.8 * H);
    k.bezierCurveTo(0.3 * w, 0.76 * H, 0.2 * w, 0.71 * H, 0, 0.7 * H);
    k.closePath(); k.fill(); k.stroke();
    k.globalCompositeOperation = 'destination-out'; // the cuts: a round hole with a slit down to the joint
    for (const s of [-1, 1]) {
      const cx = w / 2 + s * 0.25 * w, cy = 0.61 * H, borde = s > 0 ? w : 0;
      k.beginPath(); k.ellipse(cx, cy, 0.12 * w, 0.058 * H, 0, 0, Math.PI * 2); k.fill();
      k.beginPath(); k.moveTo(cx - s * 0.02 * w, cy + 0.03 * H); k.lineTo(borde, 0.705 * H); k.lineTo(cx + s * 0.12 * w, cy); k.closePath(); k.fill();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
    return new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide });
  })();
  /** A strip `len` long hanging `alto` below its own origin, its pattern repeated every `paso`. */
  const tira = (m: THREE.Material, len: number, alto: number, paso: number) => {
    const g = new THREE.PlaneGeometry(len, alto).translate(0, -alto / 2, 0), uv = g.attributes.uv, n = Math.max(1, Math.round(len / paso));
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    return new THREE.Mesh(g, m);
  };
  const CEN = 0.38, TAB = 0.15; // the fretwork under the eaves: its drop and the width of a board

  /* ---------- the station: brick walls under a green iron roof ---------- */
  cuerpo.add(outlined(ext(house(W, HE, HR), L).rotateY(Math.PI / 2).translate(xW, 0, 0), ladrillo, lineaE));
  cuerpo.add(outlined(ext(chevron(W, HE, HR, VO), L + 2 * VG).rotateY(Math.PI / 2).translate(xW - VG, 0.03, 0), verde, lineaE));
  d.costillas(cuerpo, xW - VG, xE + VG, W, HE, HR, VO, 0.45);
  const sl = (HR - HE) / (W / 2), ye = HE - sl * VO; // the roof's pitch and the height of its edge
  for (const s of [-1, 1]) { const t = tira(tabla, L + 2 * VG, CEN, TAB); t.position.set(0, ye + 0.05, s * (W / 2 + VO)); cuerpo.add(t); } // along both eaves
  for (const x of [xW - VG, xE + VG]) { // up both gables, smaller, and a finial at the top
    const a = W / 2 + VO, len = Math.hypot(a, HR - ye), th = Math.atan2(HR - ye, a), g = new THREE.Group();
    for (const s of [-1, 1]) { const t = tira(tabla, len, 0.25, 0.1); t.position.set((s * a) / 2, (HR + ye) / 2 + 0.2, 0); t.rotation.z = -s * th; g.add(t); }
    g.rotation.y = Math.PI / 2; g.position.x = x; cuerpo.add(g);
    caja(cuerpo, x - 0.04, x + 0.04, HR + 0.1, HR + 0.75, -0.04, 0.04, blanco, softLine);
  }

  const N: CaraMuro = { axis: 'z', at: zN, sign: -1 }, S: CaraMuro = { axis: 'z', at: zS, sign: 1 };
  const O: CaraMuro = { axis: 'x', at: xW, sign: -1 }, E: CaraMuro = { axis: 'x', at: xE, sign: 1 };
  const VW = 1.0, VH = 1.8, VY = 0.88, MR = 0.125; // a window's opening, its sill and its surround
  /** A window in its cream surround; `ciega` closes it with a painted panel. */
  const ventana = (cara: CaraMuro, u: number, ciega = false) => {
    const f = rebajado(VW + 2 * MR, VH + 2 * MR), v = rebajado(VW, VH, 0.04);
    const k = sobre(cuerpo, cara, u, VY - MR, lleno(f, crema, -0.03), borde(f, lineaE), lleno(v, ciega ? amarillo : glassMat, -0.01, MR), borde(v, lineaE, MR),
      polyline([{ x: -VW / 2 - 0.22, y: -0.05 }, { x: VW / 2 + 0.22, y: -0.05 }], lineaE));
    if (!ciega) {
      k.add(polyline([{ x: 0, y: MR }, { x: 0, y: MR + VH }], barra));
      for (const j of [1, 2]) k.add(polyline([{ x: -VW / 2, y: MR + (VH * j) / 3 }, { x: VW / 2, y: MR + (VH * j) / 3 }], barra));
    }
    return k;
  };
  const hueco = (u: number): Hueco => [u, VW + 2 * MR, VY - MR, VY + VH + MR];

  // the street front: a window either side, the recess with the double door in the middle
  ventana(N, 4.27); ventana(N, -4.27, true); // place() mirrors u on this face: the glazed one is the west one
  sobre(cuerpo, N, 0, PISO, lleno(recto(3.7, 2.95), sombra), borde(recto(3.7, 2.95), lineaE));
  { const pw = 1.3, ph = 2.2, tr = 0.45, k = sobre(cuerpo, { ...N, at: zN - 0.02 }, 0, PISO, lleno(recto(pw + 0.2, ph + tr + 0.1), blanco, -0.01), borde(recto(pw + 0.2, ph + tr + 0.1), lineaE),
      polyline([{ x: 0, y: 0 }, { x: 0, y: ph }], lineaE), polyline([{ x: -pw / 2, y: ph }, { x: pw / 2, y: ph }], lineaE));
    for (const s of [-1, 1]) { const v = recto(pw / 2 - 0.2, 0.95); const m = lleno(v, glassMat, 0, 1.05); m.position.x = (s * pw) / 4; const b = borde(v, softLine, 1.05); b.position.x = (s * pw) / 4; k.add(m, b); }
    const t = recto(pw - 0.1, tr - 0.1); k.add(lleno(t, glassMat, 0, ph + 0.06), borde(t, softLine, ph + 0.06));
  }
  d.hiladas(cuerpo, N, xW + 0.2, xE - 0.1, 0.3, HE - 0.2, 150, hilada, 5, [hueco(-4.27), hueco(4.27), [0, 3.7, 0, 3.1]]);
  d.hiladas(cuerpo, S, xW + 0.2, xE - 0.1, 0.2, HE - 0.2, 150, hilada, 9);

  // the two gables: two windows, a strip of brick up the middle
  const techo = (u: number) => HE + (HR - HE) * (1 - Math.abs(u) / (W / 2)) - 0.25;
  for (const [cara, x0, x1, ciega] of [[O, xW - 0.1, xW, false], [E, xE, xE + 0.1, true]] as [CaraMuro, number, number, boolean][]) {
    ventana(cara, -2.08, ciega); ventana(cara, 2.08, ciega);
    caja(cuerpo, x0, x1, 0, HR - 0.45, -0.275, 0.275, ladrillo, lineaE);
    d.hiladas(cuerpo, cara, zN + 0.2, zS - 0.1, 0.2, HR - 0.5, 170, hilada, cara === O ? 3 : 13, [hueco(-2.08), hueco(2.08), [0, 0.6, 0, HR]], techo);
  }
  caja(cuerpo, xW - 0.16, xW - 0.1, 1.75, 2.05, -0.09, 0.09, d.mat(0x4a4f4c), softLine); // the lantern on the west gable

  // the small brick building at the back corner, with its water tank
  caja(cuerpo, xW, xW + 2.6, 0, 2.9, zS, zS + 2.6, ladrillo, lineaE);
  cuerpo.add(outlined(new THREE.CylinderGeometry(0.62, 0.62, 0.95, 12).translate(xW + 1.2, 3.4, zS + 1.2), d.mat(0x5f8f6a), softLine));

  /* ---------- the veranda along the street: four posts on brick feet, the fretwork and the name board ---------- */
  {
    const g = new THREE.BufferGeometry().setFromPoints([V(xa, Y1, zN), V(xb, Y1, zN), V(xb, Y2, zF), V(xa, Y1, zN), V(xb, Y2, zF), V(xa, Y2, zF)]);
    g.computeVertexNormals();
    gal.add(new THREE.Mesh(g, verde));
    gal.add(polyline([V(xa, Y1, zN), V(xb, Y1, zN), V(xb, Y2, zF), V(xa, Y2, zF)], lineaG, true));
    for (let x = xa + 0.22; x < xb; x += 0.45) gal.add(polyline([V(x, Y1 + 0.03, zN), V(x, Y2 + 0.03, zF)], softLine));
    caja(gal, xa + 0.1, xb - 0.1, Y2 - 0.17, Y2 - 0.05, zF + 0.1, zF + 0.22, crema, lineaG); // the front beam
    for (const x of [-6.6, -2.3, 2.3, 6.6]) {
      caja(gal, x - 0.25, x + 0.25, PISO, 0.55, zF - 0.09, zF + 0.41, ladrillo, lineaG);
      caja(gal, x - 0.28, x + 0.28, 0.55, 0.62, zF - 0.12, zF + 0.44, d.mat(d.PIEDRA), softLine);
      caja(gal, x - 0.065, x + 0.065, 0.62, Y2 - 0.17, zF + 0.095, zF + 0.225, crema, lineaG);
    }
    const f = tira(tabla, xb - xa, CEN, TAB); f.position.set(0, Y2 - 0.02, zF); gal.add(f); // along the front
    for (const x of [xa, xb]) { // each end: upright boards up to the roof, the fretwork below them
      const t = new THREE.BufferGeometry().setFromPoints([V(x, Y2, zN), V(x, Y1, zN), V(x, Y2, zF)]); t.computeVertexNormals();
      gal.add(new THREE.Mesh(t, new THREE.MeshBasicMaterial({ color: 0xf5f3ec, side: THREE.DoubleSide })));
      gal.add(polyline([V(x, Y2, zN), V(x, Y1, zN), V(x, Y2, zF)], lineaG, true));
      for (let z = zN - 0.15; z > zF + 0.1; z -= 0.15) gal.add(polyline([V(x, Y2, z), V(x, Y2 + ((Y1 - Y2) * (z - zF)) / GD, z)], softLine));
      const e = tira(tabla, GD, CEN, TAB); e.rotation.y = Math.PI / 2; e.position.set(x, Y2 - 0.02, zN - GD / 2); gal.add(e);
    }
    { // the name board at the east end, as the photo shows it
      const cv = document.createElement('canvas'); cv.width = 640; cv.height = 80; const k = cv.getContext('2d')!;
      k.fillStyle = '#f4f1e7'; k.fillRect(0, 0, 640, 80); k.strokeStyle = '#8f938d'; k.lineWidth = 3; k.strokeRect(1.5, 1.5, 637, 77);
      k.fillStyle = '#1d1d1b'; k.font = '500 56px Georgia,"Times New Roman",serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
      [...'GAIMAN'].forEach((l, i) => k.fillText(l, 95 + i * 90, 43));
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.34), new THREE.MeshBasicMaterial({ map: t })); o.rotation.y = (s * Math.PI) / 2; o.position.set(6.6 + s * 0.02, Y2 - 0.53, zN - GD / 2); gal.add(o); }
    }
    // the lamp at the west corner
    gal.add(outlined(new THREE.CylinderGeometry(0.04, 0.05, 2.9, 6).translate(xa - 0.5, 1.6, zF - 0.4), d.mat(0x4a4f4c), softLine));
    caja(gal, xa - 0.64, xa - 0.36, 3.05, 3.4, zF - 0.54, zF - 0.26, d.mat(0xe9e6dc), softLine);
  }

  /* ---------- the paved platform, out to the kerbs of both streets ---------- */
  {
    const x0 = -9.6 - BX, x1 = xb + 0.9, z0 = zF - 2.5;
    caja(est, x0, x1, 0, PISO, z0, zN, losa, softLine);
    for (let x = x0 + 0.9; x < x1; x += 0.9) est.add(polyline([V(x, PISO + 0.012, z0), V(x, PISO + 0.012, zN)], softLine));
    for (let z = z0 + 0.9; z < zN; z += 0.9) est.add(polyline([V(x0, PISO + 0.012, z), V(x1, PISO + 0.012, z)], softLine));
    est.add(polyline([V(x1 - 4, PISO + 0.02, z0 - 0.04), V(x0 - 0.04, PISO + 0.02, z0 - 0.04), V(x0 - 0.04, PISO + 0.02, zS + 8)], ocre)); // the yellow kerb at the corner
  }

  /* ---------- around it (map coordinates: metres along and away from the street, from the map's point) ---------- */
  d.paño(world, -9.1, BX + xW, BZ + zN, 22, d.mat(d.CESPED), 0.04);                 // the raised strip on Sarmiento
  d.paño(world, BX + xW, 36, BZ + zS, 22, d.mat(d.CESPED), 0.04);                   // the ground behind
  d.paño(world, BX + xb + 0.9, 36, BZ + zN, BZ + zS, d.mat(d.CESPED), 0.04);        // and beside, behind the fence
  world.add(outlined(new THREE.BoxGeometry(0.45, 0.55, 22.5).translate(-9.35, 0.275, BZ + zN + 11.2), d.mat(d.PIEDRA), softLine)); // the low dry-stone wall
  { // the white picket fence east of the station: a gate against the corner, then the fence, a hedge behind it
    const cv = document.createElement('canvas'); cv.width = 24; cv.height = 200; const k = cv.getContext('2d')!;
    k.fillStyle = '#f7f5ee'; k.strokeStyle = '#9a9e98'; k.lineWidth = 1.5;
    k.beginPath(); k.moveTo(5, 200); k.lineTo(5, 16); k.lineTo(12, 2); k.lineTo(19, 16); k.lineTo(19, 200); k.closePath(); k.fill(); k.stroke();
    k.fillRect(0, 50, 24, 9); k.fillRect(0, 150, 24, 9);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
    const estaca = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide });
    const x0 = BX + xE, z = BZ + zN, xg = x0 + 1.4, x1 = x0 + 25;
    const pg = tira(estaca, 1.4, 1.15, 0.12); pg.position.set(x0 + 0.7, 1.2, z); world.add(pg);
    world.add(polyline([V(x0 + 0.05, 0.25, z - 0.03), V(xg - 0.05, 1.0, z - 0.03)], softLine)); // the gate's brace
    const pf = tira(estaca, x1 - xg, 1.0, 0.12); pf.position.set((xg + x1) / 2, 1.05, z); world.add(pf);
    for (let x = xg; x <= x1; x += 2.36) world.add(outlined(new THREE.BoxGeometry(0.1, 1.25, 0.1).translate(x, 0.625, z + 0.06), blanco, softLine));
    world.add(outlined(new THREE.BoxGeometry(x1 - xg - 3, 1.9, 1.8).translate((xg + x1) / 2 + 1.5, 0.95, z + 1.6), d.mat(0xbdd2a3), softLine));
    const tb = new THREE.Group(); // the information board in front of the fence
    tb.add(outlined(new THREE.BoxGeometry(1.1, 0.8, 0.06).translate(0, 1.45, 0), d.mat(0xefe9d8), softLine));
    for (const s of [-0.5, 0.5]) tb.add(outlined(new THREE.BoxGeometry(0.07, 1.9, 0.07).translate(s, 0.95, 0), d.mat(0x8c6f55), softLine));
    tb.position.set(xg + 2.4, 0, z - 0.7); world.add(tb);
    world.add(outlined(new THREE.CylinderGeometry(0.3, 0.4, 1.7, 7).translate(xg + 0.6, 0.85, z + 1.2), wallMat, softLine)); // the pollarded trunk by the gate
  }
  for (const [x, z, k, col, alto] of [[19, 10, 2.5, 0xc3d2ae, 1.25], [27, 8, 2, 0xb7caa5, 1.5], [3, 19, 1.7, 0xc3d2ae, 1], [11.5, 20, 2, 0xbccca8, 1.1], [-3.5, 21, 1.5, 0xc9d7b4, 1]] as [number, number, number, number, number][]) d.copa(world, x, z, k, col, alto);
  for (const z of [3.5, 10]) d.copa(world, -7.6, z, 0.6, 0xcfd9bb, 0.8); // the pruned trees on Sarmiento
  d.cartel(world, -8.1, BZ + zF - 1.2, (-3 * Math.PI) / 4, ['ANTIGUA', 'ESTACION DEL', 'FERROCARRIL', 'Construida en 1909', 'Hen Orsaf y Trên', 'Adeiladwyd yn 1909', 'Old Railway Station', 'Built in 1909'], '#2a3f9a', 1.15);

  // the two streets: 28 de Julio along the platform, avenida Sarmiento with its two roadways and the planted strip between
  const calzada = d.mat(0xe7e4dd);
  d.paño(world, -60, 70, -15.2, -6.2, calzada, 0.03);
  for (const [a, b] of [[-23, -17], [-15.9, -9.9]]) d.paño(world, a, b, -70, 100, calzada, 0.03);
  senda([[-135, -10.7], [200, -10.7]], 9, softLine);
  senda([[-20, -90], [-20, 110]], 6, softLine); senda([[-12.9, -90], [-12.9, 110]], 6, softLine);
  for (const z of [20, 27, 34, 41]) d.mata(world, -16.45, z, 0.6);
  { const r = rotulo('calle 28 de Julio', 42, -10.7, 2, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  { const r = rotulo('av. Sarmiento', -16.4, 56, 2, true); r.position.y = 0.3; r.material.opacity = 0.7; }

  /* ---------- the railway shed across the avenue: iron sheets under a curved roof, a sliding door in its front ---------- */
  const galpon = new THREE.Group(), lineaS = c.linea(); world.add(galpon);
  {
    const GX0 = -70.6, GX1 = -27.6, GZ = 1.9, GA = 13.2, GH = 6.2, GC = 8.4; // from the map; the heights by eye
    const s = new THREE.Shape(); s.moveTo(-GA / 2, 0); s.lineTo(GA / 2, 0); s.lineTo(GA / 2, GH); s.quadraticCurveTo(0, 2 * GC - GH, -GA / 2, GH); s.closePath();
    galpon.add(outlined(new THREE.ExtrudeGeometry(s, { depth: GX1 - GX0, bevelEnabled: false, curveSegments: 10 }).rotateY(Math.PI / 2).translate(GX0, 0, GZ), gris, lineaS, 40));
    for (let x = GX0 + 1.2; x < GX1; x += 1.2) for (const q of [-1, 1]) galpon.add(polyline([V(x, 0.1, GZ + q * (GA / 2 + 0.03)), V(x, GH, GZ + q * (GA / 2 + 0.03))], softLine));
    const arco = (z: number) => GH + (GC - GH) * (1 - (2 * z / GA) ** 2);
    for (let z = -GA / 2 + 1.1; z < GA / 2; z += 1.1) galpon.add(polyline([V(GX1 + 0.03, 0.1, GZ + z), V(GX1 + 0.03, arco(z) - 0.05, GZ + z)], softLine));
    const px = GX1 + 0.07, pz = GZ + 0.8, pw = 4.6, ph = 4.8, q = (z: number, y: number) => V(px, y, pz + z); // the door: a yellow frame, cross-braced
    galpon.add(polyline([q(-pw / 2, 0), q(-pw / 2, ph), q(pw / 2, ph), q(pw / 2, 0)], ocre), polyline([q(0, 0), q(0, ph)], ocre), polyline([q(-pw / 2, ph / 2), q(pw / 2, ph / 2)], ocre));
    galpon.add(polyline([q(-pw / 2, ph), q(0, 0)], ocre), polyline([q(0, ph / 2), q(pw / 2, 0)], ocre), polyline([q(-pw / 2 - 2.6, ph + 0.25), q(pw / 2 + 2.6, ph + 0.25)], ocre));
    { const r = rotulo('Galpón del Ferrocarril', (GX0 + GX1) / 2, GZ, 1.8, true); r.position.y = GC + 1.4; }
  }

  // further off, outlines only: the gymnasium, Acción Social, the police station and the court
  for (const h of [
    [[-129.1, -57.2], [-112.7, -56.5], [-112.4, -64.5], [-77, -65.8], [-76.2, -52.2], [-67.8, -52.6], [-68.2, -28.1], [-77.6, -28.2], [-78.3, -23.6], [-129.3, -23.2]],
    [[-34.6, 16.8], [-42, 23.1], [-35, 31.2], [-27.6, 24.9]],
    [[-6, 64.6], [17.9, 64.6], [18.1, 101.1], [-5.8, 101.2]],
    [[21.8, 65.5], [47.1, 65.2], [47.7, 101], [22.4, 101.3]],
  ] as P[][]) world.add(polyline(h.map(([x, z]) => V(x, 0.03, z)), tenue, true));

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'estacion', tipo: 'edificio', nombre: 'La vieja estación', linea: lineaE, hits: mallas(cuerpo), vuelo: { target: V(BX, 2.4, BZ), pos: V(BX - 17, 8, BZ - 24) },
    ficha: () => `<div class="kicker">Edificio</div><h1>La vieja estación</h1>
  <dl class="datos"><dt>Fue</dt><dd>estación Gaiman del Ferrocarril Central del Chubut</dd><dt>Inaugurada</dt><dd>9 de febrero de 1909</dd>
  <dt>Museo aquí desde</dt><dd>fines de 1966</dd><dt>Colección</dt><dd>más de 3000 objetos y documentos</dd></dl>
  <h2>La estación</h2>
  <p>Se inauguró el 9 de febrero de 1909, cuando el Ferrocarril Central del Chubut se extendió hasta Gaiman. Atendía pasajeros, cargas, encomiendas y hacienda. En los primeros tiempos no tenía horarios fijos: la salida se avisaba a los pasajeros una hora antes, con un silbato.</p>
  <h2>El museo</h2>
  <p>El museo se inauguró el 22 de octubre de 1960, por iniciativa del director de Cultura de la provincia, el profesor Virgilio Zampini, en el edificio del Colegio Camwy. Cuando el Ferrocarril Central del Chubut dejó de funcionar, en 1961, la estación pasó a la provincia, que la cedió a la municipalidad; ésta la prestó a la Asociación Galesa de Educación y Cultura Camwy, que mudó allí el museo a fines de 1966.</p>
  <p>Guarda fotografías de los primeros pobladores, los planos oficiales de la colonia de 1886 con sus proyectos de canales, títulos de la Compañía Mercantil del Chubut, muebles y restos de la casa de Lewis Jones destruida por la inundación de 1899, sillas y coronas bárdicas de los Eisteddfod, objetos de impresión del periódico Y Drafod, el libro de actas del Tribunal de Justicia de la colonia y cálices de las capillas del siglo XIX. Tiene hemeroteca y una biblioteca con libros en galés.</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'galeria', tipo: 'sector', nombre: 'La galería y su cenefa', linea: lineaG, hits: mallas(gal), vuelo: { target: V(BX + 5.5, 2.3, BZ + zF + 1), pos: V(BX + 13, 2.6, BZ + zF - 6.5) },
    ficha: () => `<div class="kicker">Galería</div><h1>La galería y su cenefa</h1>
  <p>La galería corre a lo largo del frente, sobre cuatro postes de madera con pie de ladrillo. En su extremo este conserva el cartel con el nombre de la estación: GAIMAN.</p>
  <p>Una cenefa de madera calada, pintada de blanco, bordea la galería, los aleros del techo y los dos hastiales: tablas verticales terminadas en punta, con dos calados curvos que se enfrentan en cada junta.</p>
  <p>Junto a la esquina, un cartel azul recuerda en castellano, galés e inglés que la estación se construyó en 1909: «Hen Orsaf y Trên. Adeiladwyd yn 1909».</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'galpon', tipo: 'edificio', nombre: 'Galpón del Ferrocarril', linea: lineaS, hits: mallas(galpon), vuelo: { target: V(-45, 3.5, 1.9), pos: V(-8, 14, -26) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Galpón del Ferrocarril</h1>
  <p>El galpón de locomotoras del Ferrocarril Central del Chubut se conserva frente a la estación, del otro lado de la avenida Sarmiento: una nave de chapa acanalada con un gran portón corredizo en su frente.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la estación, la galería o el galpón.',
    vistas: {
      frente: { nombre: 'Desde la calle', target: V(BX, 2.6, BZ - 1), pos: V(BX + 1, 5, BZ - 36) },
      esquina: { nombre: 'Esquina', target: V(BX - 1, 2.6, BZ - 1), pos: V(BX - 21, 6.5, BZ - 23) },
      cenefa: { nombre: 'Cenefa', target: V(BX + 5.5, 2.3, BZ + zF + 1), pos: V(BX + 13, 2.6, BZ + zF - 6.5) },
      conjunto: { nombre: 'Con el galpón', target: V(-20, 1, 0), pos: V(25, 35, -60) },
      planta: { nombre: 'Planta', ...desdeArriba([-12, 4], 105, sur(14.1)) },
    },
    relieve: { datos: terreno, eje: 14.1, lado: 900 },
    vistaInicial: 'frente',
    intro: { target: V(-10, 2, 0), pos: V(40, 35, -70) },
    limites: { x: [-120, 120], z: [-60, 140] }, distancia: [4, 300], enfoque: { d: 20, h: 9 },
    inicio: () => `<div class="kicker">Lugar · Gaiman, Chubut</div><h1>Museo Histórico Regional</h1>
  <p>También llamado Museo Regional Galés: el museo de la municipalidad de Gaiman, sostenido también por la Asociación Galesa de Educación y Cultura Camwy, funciona desde 1966 en la vieja estación del Ferrocarril Central del Chubut, de 1909. Reúne la historia de Gaiman y de la colonia galesa.</p>
  ${FUENTE}`,
  };
}
