/**
 * Salón San David (finished 1913, opened 1915), the hall of the Asociación San David at the corner of San Martín
 * and Belgrano in Trelew: a brick front with two towers and a raised centre, and a long hall behind it.
 * Local frame: x = along the hall towards San Martín (114.7° from East), z = 90° to its right (away from Belgrano);
 * the origin at the centre of the OpenStreetMap outline (way 1553208790).
 * Measured: the side wall on Belgrano (on that street's building line) and the back wall (OpenStreetMap). The
 * outline stops 17 m short of San Martín: the front is set on that street's building line (ubicación aproximada).
 * The front is measured opening by opening on a frontal reference photo (not kept, not a source) and checked
 * against the 2014 Commons photo: the level line of the plinth's top and the line of the wall top give the scale at every column, a
 * door leaf taken as 2.05 m gives the metres, and the two towers come out the same width (4.3 and 4.4 m) as a check.
 * In metres above the door sills (width × height, sill):
 *   front 20.7 wide; towers 4.35 square, wall top 10.66; plinth 1.3; centre bay 5.9 wide, top 11.83; gable 10.1 → 8.55
 *   tower ground window 0.9 × 1.77, sill 1.4 · first-floor window 0.8 × 1.22, sill 4.88 · sunk arch 2.2 wide to 7.05
 *   tower band 7.65–8.68 · three niches 0.67 × 1.03, sill 8.72, 1.25 apart · top dentils from 10.25
 *   great window 3.9 × 3.32, sill 5.26 · wing windows 1.1 × 2.17, sill 5.32 · bay dentils 9.87–10.47, 3.5 wide
 *   middle doorway 3.75 wide, 3.35 to the crown, leaves 0.9 × 2.12 · side doorways 2.5 wide, 3.31 to the crown
 * Good to about ±0.15 m. The hall's roof takes its pitch from the front gable's rake, which gives the eave (6.45) and
 * the ridge (11.6, just under the centre bay's top); it runs to the front wall, between the towers. The side on
 * Belgrano is drawn as it stands now, from reference views (not kept, not a source): plaster, pilasters, four high
 * steel windows, a round vent, the recessed side entrance and the back door; which bay holds each is approximate, as
 * are the paler sheets over the back 12 m. Not measured: the back, the side against the tower block (drawn plain), the annex's depth and its door (seen in a reference photo only: approximate), the left doorway's width (behind a tree: taken as the right one's). The two office fronts are
 * drawn from the Commons photos of each (2014 and 2015). The pavement falls about
 * 0.6 m towards the corner; it is drawn level. The 1915 photo on Commons gives the long side's eleven bays, then in bare brick with a tall window in each.
 */
import * as THREE from 'three';
import { desdeArriba, sur } from '../geo';
import { detalles, type CaraMuro } from '../detalle';
import { dibujarDragon, dibujarGales } from '../bandera-gales';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, glassMat, outlined, polyline, ext, house, chevron, roundArch, plaque, place, senda, rotulo, flagTex, mallas, objeto, FUENTES, FOTOS } = c;
  const d = detalles(c);
  const EJE = 114.7;
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Sal%C3%B3n_San_David', 'Salón San David')}» (CC BY-SA 4.0), resumido`,
    `planta del salón, calles y edificios vecinos: ${A('https://www.openstreetmap.org/way/1553208790', 'OpenStreetMap')} (ODbL)`,
    `forma del frente y de la esquina: ${A('https://commons.wikimedia.org/wiki/File:Salon_San_David_1.JPG', 'foto de Gastón Cuello en Wikimedia Commons')} (CC BY-SA 3.0)`,
    `frentes de las dos oficinas: fotos de Gastón Cuello en Wikimedia Commons, ${A('https://commons.wikimedia.org/wiki/File:Asociaci%C3%B3n_San_David,_Colonia_Galesa_del_Chubut.JPG', 'Asociación San David')} (CC BY-SA 3.0) y ${A('https://commons.wikimedia.org/wiki/File:Eisteddfod_del_Valle_del_Chubut,_Y_Wladfa,_Argentina_(2015).JPG', 'Asociación Eisteddfod del Chubut')} (CC BY-SA 4.0)`,
    `costado sobre Belgrano: ${A('https://commons.wikimedia.org/wiki/File:Salon_San_David_Trelew.jpg', 'foto de hacia 1915 en Wikimedia Commons')} (dominio público)`,
  ]);

  /* ---------- measures (metres, from the table in the header; the group is centred on the front) ---------- */
  const XF = 35.5, XR = -18, Z0 = -0.85;     // front plane, back wall, the front's centre line
  const HW = 10.35, TW = 4.35, TH = 10.66;   // half width of the front, tower side and wall top
  const R = HW - TW, B = 2.95;               // half width of the wall between the towers, and of its centre bay
  const ZOC = 1.3;                           // painted plinth
  const HE = 6.45, HR = 11.6;                // hall eave and ridge: the roof follows the front gable's rake (10.1 → 8.55 m)
  const XH = XF - TW;                        // where the hall meets the towers
  const muro = d.mat(0xcd6852), zocalo = d.mat(0xb5463c), moldura = d.mat(0xe2a48a), hueco = d.mat(0xbd5946), chapa = d.mat(0xa9b7c4);
  const blanco = new THREE.LineBasicMaterial({ color: 0xffffff }), hilada = new THREE.LineBasicMaterial({ color: 0xb5523f });

  const salon = new THREE.Group(), linea = c.linea();
  salon.position.z = Z0;
  world.add(salon);
  const caja = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, l: THREE.LineBasicMaterial = linea, g: THREE.Object3D = salon) => {
    const o = outlined(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m, l);
    g.add(o); return o;
  };
  /** Flat pieces (x across, y up) laid on a wall face, as `place` does. */
  const sobre = (cara: CaraMuro, u: number, y: number, ...piezas: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...piezas); place(salon, g, cara, u, y); return g; };
  const lleno = (s: THREE.Shape, m: THREE.Material, z = -0.02) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), m); o.position.z = z; return o; };
  const borde = (s: THREE.Shape, l: THREE.LineBasicMaterial = linea) => polyline(s.getPoints(8), l, true);
  const recto = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return s; };
  /** A flat-arched (segmental) opening. */
  const rebajado = (w: number, h: number, flecha = 0.35) => {
    const r = w / 2, s = new THREE.Shape();
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - flecha); s.quadraticCurveTo(0, h + flecha, -r, h - flecha); s.lineTo(-r, 0);
    return s;
  };
  /** White glazing bars over an opening `w` wide, up to `h`. */
  const rejilla = (w: number, h: number, nv: number, nh: number) => {
    const g = new THREE.Group();
    for (let i = 1; i <= nv; i++) { const x = -w / 2 + (w * i) / (nv + 1); g.add(polyline([{ x, y: 0 }, { x, y: h }], blanco)); }
    for (let j = 1; j <= nh; j++) { const y = (h * j) / (nh + 1); g.add(polyline([{ x: -w / 2, y }, { x: w / 2, y }], blanco)); }
    return g;
  };
  /** A window in its pale surround, on a sill: flat-arched, or round-headed (`medio`). */
  const ventana = (cara: CaraMuro, u: number, y: number, w: number, h: number, medio = false) => {
    const f = (ww: number, hh: number) => (medio ? roundArch(ww, hh) : rebajado(ww, hh, 0.12));
    return sobre(cara, u, y, lleno(f(w + 0.44, h + 0.24), moldura, -0.03), borde(f(w + 0.44, h + 0.24)),
      lleno(f(w, h), glassMat, -0.01), borde(f(w, h)), rejilla(w, h - (medio ? w / 2 : 0.15), 1, medio ? 3 : 2),
      polyline([{ x: -w / 2 - 0.3, y: -0.06 }, { x: w / 2 + 0.3, y: -0.06 }], linea));
  };
  /** A blind opening: a sunk panel, closed; round-headed, or flat-arched (`plano`). */
  const ciego = (cara: CaraMuro, u: number, y: number, w: number, h: number, plano = false) => {
    const f = plano ? rebajado(w, h, 0.1) : roundArch(w, h);
    return sobre(cara, u, y, lleno(f, hueco), borde(f));
  };
  /** A band of brick dentils: a pale strip with upright ticks. */
  const dentado = (cara: CaraMuro, u0: number, u1: number, y: number, h: number) => {
    const s = new THREE.Shape(); s.moveTo(u0, 0); s.lineTo(u1, 0); s.lineTo(u1, h); s.lineTo(u0, h); s.closePath();
    const g = sobre(cara, 0, y, lleno(s, moldura), borde(s));
    for (let u = u0 + 0.16; u < u1 - 0.08; u += 0.32) g.add(polyline([{ x: u, y: 0 }, { x: u, y: h * 0.7 }], linea));
  };
  /** The stages of a tower face: the sunk arch from the plinth up, its ring, the two dentil bands and the three niches. */
  const etapas = (cara: CaraMuro, u: number) => {
    sobre(cara, u, ZOC, borde(roundArch(2.75, 7.3 - ZOC)));
    ciego(cara, u, ZOC, 2.2, 7.05 - ZOC);
    dentado(cara, u - TW / 2 + 0.2, u + TW / 2 - 0.2, 7.65, 0.85);
    for (const k of [-1.25, 0, 1.25]) ciego(cara, u + k, 8.72, 0.67, 1.03, true);
    dentado(cara, u - TW / 2 + 0.2, u + TW / 2 - 0.2, 10.25, 0.3);
  };

  /* ---------- the hall: its roof runs from the back wall to the front gable; the side on Belgrano as it is today ---------- */
  {
    const XG = XF - 0.95, L = XG - XR, W = 2 * HW - 0.4, zs = -W / 2; // XG: the back of the front gable wall
    const revoque = d.mat(0xdc917b), panel = d.mat(0xe3a68f), blancoM = d.mat(0xf1efe9), sombra = d.mat(0xb9705f), chapaClara = d.mat(0xd3d9dd);
    const reja = new THREE.LineBasicMaterial({ color: 0x6f7a80 }), ZL = 1.6, XT = XR + 12; // plinth on this side; where the newer, paler sheets end
    salon.add(outlined(ext(house(W, HE, HR), L).rotateY(Math.PI / 2).translate(XR, 0, 0), revoque, linea));
    salon.add(outlined(ext(chevron(W, HE, HR, 0.15), XT - XR + 0.3).rotateY(Math.PI / 2).translate(XR - 0.3, 0.03, 0), chapaClara, linea));
    salon.add(outlined(ext(chevron(W, HE, HR, 0.15), XG - XT).rotateY(Math.PI / 2).translate(XT, 0.03, 0), chapa, linea));
    caja(XR - 0.05, XH, 0, ZL, zs - 0.05, -zs + 0.05, zocalo);
    const sl = (HR - HE) / (W / 2);
    for (let x = XR + 1; x < XG; x += 1) for (const s of [-1, 1]) { // the iron sheets, stopping at the towers and the centre bay
      const z0 = x > XH ? R : W / 2 + 0.15, z1 = x > XF - 0.8 ? B : 0;
      salon.add(polyline([V(x, HR - sl * z0 + 0.2, s * z0), V(x, HR - sl * z1 + 0.2, s * z1)], softLine));
    }
    const lado: CaraMuro = { axis: 'z', at: zs, sign: -1 };
    const N = 11, paso = (XH - XR - 0.5) / N, cx = (i: number) => XR + 0.25 + (i + 0.5) * paso; // eleven bays, counted from the back
    for (let i = 0; i <= N; i++) { const x = XR + 0.25 + i * paso; caja(x - 0.3, x + 0.3, ZL, HE - 0.35, zs - 0.14, zs, revoque); } // pilasters
    caja(XR, XH, HE - 0.55, HE - 0.2, zs - 0.18, zs, revoque);                                 // the band under the eave
    salon.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, XH - XR, 6).rotateZ(Math.PI / 2).translate((XR + XH) / 2, HE - 0.08, zs - 0.22), blancoM)); // the gutter
    for (const i of [2, 6]) salon.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, HE - 0.4, 6).translate(XR + 0.25 + i * paso + 0.42, (HE - 0.4) / 2 + 0.2, zs - 0.2), blancoM)); // downpipes
    /** A high steel window: small panes, under the band. */
    const alta = (i: number, w = 2.9, h = 1.5, y = 4.25) => sobre(lado, -cx(i), y, lleno(recto(w, h), d.mat(0x8c9aa0), -0.01), borde(recto(w, h)), borde(recto(w + 0.24, h + 0.24)),
      ...[1, 2, 3, 4].map((k) => polyline([{ x: -w / 2 + (w * k) / 5, y: 0 }, { x: -w / 2 + (w * k) / 5, y: h }], reja)), ...[1, 2].map((k) => polyline([{ x: -w / 2, y: (h * k) / 3 }, { x: w / 2, y: (h * k) / 3 }], reja)));
    for (const i of [9, 7, 5, 3]) alta(i);
    sobre(lado, -cx(2), 4.7, lleno(new THREE.Shape().absarc(0, 0.38, 0.38, 0, Math.PI * 2, false) as THREE.Shape, sombra), polyline(new THREE.Shape().absarc(0, 0.38, 0.38, 0, Math.PI * 2, false).getPoints(12), linea, true)); // the round vent
    { // the side entrance: a recess with steps and a white door, a plain panel and a window above it
      const x = cx(1);
      alta(1, 2.6, 1.35, 4.35);
      sobre(lado, -x, 2.95, lleno(recto(2.84, 1.3), panel), borde(recto(2.84, 1.3)));
      sobre(lado, -x, 0.3, lleno(recto(2.3, 2.6), sombra), borde(recto(2.3, 2.6)));
      sobre({ axis: 'z', at: zs - 0.02, sign: -1 }, -x - 0.45, 0.3, lleno(recto(1.0, 2.1), blancoM, -0.005), borde(recto(1.0, 2.1)), polyline([{ x: -0.36, y: 0.15 }, { x: 0.36, y: 0.15 }, { x: 0.36, y: 1.95 }, { x: -0.36, y: 1.95 }], softLine, true));
      for (const [k, h] of [[0.5, 0.15], [0.25, 0.3]]) caja(x - 1.25, x + 1.25, 0, h, zs - k, zs, d.mat(0xd9d5cc), softLine);
    }
    { // the back door: two white boarded leaves under a flat arch
      const pd = rebajado(1.7, 2.6, 0.18), g = sobre({ axis: 'z', at: zs - 0.02, sign: -1 }, -cx(0), 0, lleno(pd, blancoM, -0.005), borde(pd), polyline([{ x: 0, y: 0 }, { x: 0, y: 2.6 }], linea));
      for (let u = -0.7; u < 0.8; u += 0.14) g.add(polyline([{ x: u, y: 0.05 }, { x: u, y: 2.38 }], softLine));
    }
  }

  /* ---------- the two towers: three stages, blind arches above, a pyramid of iron ---------- */
  const frente = (at: number): CaraMuro => ({ axis: 'x', at, sign: 1 });
  for (const s of [-1, 1]) { // s = -1: the corner tower, on Belgrano
    const zc = s * (HW - TW / 2), u = -zc, f = frente(XF);
    caja(XH, XF, 0, TH, zc - TW / 2, zc + TW / 2, muro);
    caja(XH - 0.05, XF + 0.05, 0, ZOC, zc - TW / 2 - 0.05, zc + TW / 2 + 0.05, zocalo);
    caja(XH - 0.08, XF + 0.08, 8.5, 8.68, zc - TW / 2 - 0.08, zc + TW / 2 + 0.08, moldura);
    caja(XH - 0.14, XF + 0.14, TH - 0.12, TH, zc - TW / 2 - 0.14, zc + TW / 2 + 0.14, moldura);
    salon.add(outlined(new THREE.ConeGeometry((TW + 0.7) / Math.SQRT2, 1.5, 4).rotateY(Math.PI / 4).translate(XF - TW / 2, TH + 0.75, zc), chapa, linea));
    etapas(f, u);
    ventana(f, u, 1.4, 0.9, 1.77);
    ventana(f, u, 4.88, 0.8, 1.22);
    d.hiladas(salon, f, zc - TW / 2 + 0.2, zc + TW / 2 - 0.1, ZOC + 0.1, 7.5, 80, hilada, 3 + s, [[zc, 1.5, 1.3, 3.3], [zc, 1.4, 4.8, 6.2]]);
    if (s < 0) { // the side on Belgrano: the same stages, without windows
      const lat: CaraMuro = { axis: 'z', at: -HW, sign: -1 };
      etapas(lat, -(XF - TW / 2));
      d.hiladas(salon, lat, XH + 0.2, XF - 0.1, ZOC + 0.1, 7.5, 80, hilada, 5);
    }
  }

  /* ---------- the two offices in the side doorways (from the Commons photos of each front) ---------- */
  const PW = 2.5, PH = 3.31, lineaSD = c.linea(), lineaEi = c.linea();
  const frentesSD: THREE.Object3D[] = [], frentesEi: THREE.Object3D[] = [];
  /** A doorway's shopfront, painted on a canvas: the Asociación San David (no. 98) or the Asociación Eisteddfod del Chubut (no. 88). */
  const oficina = (sanDavid: boolean) => {
    const E = 200, cv = document.createElement('canvas'), W = PW * E, H = PH * E;
    cv.width = W; cv.height = H;
    const k = cv.getContext('2d')!, X = (m: number) => m * E, Y = (m: number) => H - m * E;
    const caja2 = (x0: number, y0: number, x1: number, y1: number, color: string) => { k.fillStyle = color; k.fillRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); };
    const marco = (x0: number, y0: number, x1: number, y1: number, g = 5) => { k.strokeStyle = '#f6f5f0'; k.lineWidth = g; k.strokeRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); };
    const texto = (t: string, x: number, y: number, px: number, color: string, fuente = '700 ', fam = 'Georgia,serif') => { k.fillStyle = color; k.font = `${fuente}${px}px ${fam}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(t, X(x), Y(y)); };
    const VIDRIO = '#9fb3bd', BLANCO = '#f6f5f0';
    // the doorway's outline: everything is drawn inside it
    k.beginPath(); k.moveTo(0, H); k.lineTo(W, H); k.lineTo(W, Y(PH - 0.26)); k.quadraticCurveTo(W / 2, Y(PH + 0.26), 0, Y(PH - 0.26)); k.closePath(); k.clip();
    caja2(0, 0, PW, PH, BLANCO);
    /** A glazed door: two panes across, five up. */
    const puerta = (x0: number, x1: number) => {
      caja2(x0, 0, x1, 2.12, BLANCO);
      const a = (x1 - x0 - 0.3) / 2;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) caja2(x0 + 0.1 + i * (a + 0.1), 0.2 + j * 0.37, x0 + 0.1 + i * (a + 0.1) + a, 0.2 + j * 0.37 + 0.3, VIDRIO);
      k.strokeStyle = '#8b8f8c'; k.lineWidth = 3; k.strokeRect(X(x0), Y(2.12), X(x1) - X(x0), Y(0) - Y(2.12));
    };
    // the row of small lights over door and window
    for (let i = 0; i < 6; i++) caja2(0.1 + i * 0.395, 2.2, 0.1 + i * 0.395 + 0.33, 2.52, sanDavid ? '#7f9a8c' : VIDRIO);
    if (sanDavid) {
      caja2(0, 2.6, PW, PH, '#e6e8e3');
      dibujarDragon(k, X(1.05), Y(3.28), X(0.42));
      texto('ASOCIACION SAN DAVID', 1.25, 2.76, 31, '#1f2224', '600 ');
      puerta(0.08, 0.92);
      caja2(1.0, 0, 2.42, 0.42, BLANCO);
      for (let x = 1.06; x < 2.4; x += 0.11) { k.strokeStyle = '#d9d8d2'; k.lineWidth = 2; k.beginPath(); k.moveTo(X(x), Y(0.04)); k.lineTo(X(x), Y(0.4)); k.stroke(); }
      caja2(1.0, 0.45, 2.42, 2.12, '#b9cdbd'); // the window, with its border of white spirals
      k.strokeStyle = BLANCO; k.lineWidth = 3;
      for (let i = 0; i < 9; i++) for (const y of [0.56, 0.72, 1.9, 2.04]) { const cx = 1.08 + i * 0.158; k.beginPath(); k.arc(X(cx), Y(y), 11, 0.3, Math.PI * 1.7); k.stroke(); k.beginPath(); k.arc(X(cx), Y(y), 5, 0, Math.PI * 2); k.stroke(); }
      caja2(1.12, 0.84, 2.3, 1.78, '#a9c4ad');
      dibujarDragon(k, X(1.16), Y(1.52), X(0.34));
      texto('CYMDEITHAS', 1.88, 1.47, 25, '#c8102e');
      texto('DEWI SANT', 1.88, 1.31, 29, '#c8102e');
      texto('ASOCIACIÓN SAN DAVID', 1.88, 1.15, 14, '#c8102e', '600 ', 'system-ui,sans-serif');
      marco(1.0, 0.45, 2.42, 2.12, 7);
      texto('98', 2.36, 2.72, 17, '#555');
    } else {
      caja2(0, 2.6, PW, PH, '#c6d1db');
      // the association's own mark is not copied: only the three rays at its centre, the old sign of the Gorsedd
      k.fillStyle = '#3a3d40';
      for (const [a, b] of [[-0.085, -0.03], [-0.02, 0.02], [0.03, 0.085]]) { k.beginPath(); k.moveTo(X(0.5 + a * 0.35), Y(3.0)); k.lineTo(X(0.5 + b * 0.35), Y(3.0)); k.lineTo(X(0.5 + b * 1.7), Y(2.78)); k.lineTo(X(0.5 + a * 1.7), Y(2.78)); k.closePath(); k.fill(); }
      texto('ASOCIACIÓN', 1.5, 3.07, 15, '#ffffff', '600 ', 'system-ui,sans-serif');
      texto('eisteddfod', 1.5, 2.9, 40, '#ffffff', '700 ', 'system-ui,sans-serif');
      texto('DEL CHUBUT', 1.5, 2.72, 15, '#ffffff', '600 ', 'system-ui,sans-serif');
      puerta(1.6, 2.42);
      caja2(0.08, 0, 1.52, 0.42, BLANCO);
      for (let x = 0.14; x < 1.5; x += 0.11) { k.strokeStyle = '#d9d8d2'; k.lineWidth = 2; k.beginPath(); k.moveTo(X(x), Y(0.04)); k.lineTo(X(x), Y(0.4)); k.stroke(); }
      caja2(0.08, 0.45, 1.52, 2.12, '#b5cfae'); // the window, behind a green blind
      k.strokeStyle = '#a5c19f'; k.lineWidth = 2;
      for (let y = 0.5; y < 2.1; y += 0.07) { k.beginPath(); k.moveTo(X(0.1), Y(y)); k.lineTo(X(1.5), Y(y)); k.stroke(); }
      k.lineWidth = 16; // the coloured ribbons along the bottom
      for (const [color, dy] of [['#2f6fb0', 0], ['#3d9a5a', 0.09], ['#c8102e', 0.18], ['#e8b23a', 0.27]] as [string, number][]) { k.strokeStyle = color; k.beginPath(); k.moveTo(X(0.08), Y(0.62 + dy)); k.quadraticCurveTo(X(0.8), Y(0.3 + dy), X(1.52), Y(0.95 + dy)); k.stroke(); }
      for (const [cx, cy, r] of [[0.5, 1.5, 0.2], [0.98, 1.28, 0.23], [1.25, 0.95, 0.15], [0.36, 1.05, 0.15]]) { k.fillStyle = '#fafaf7'; k.beginPath(); k.arc(X(cx), Y(cy), r * E, 0, Math.PI * 2); k.fill(); k.strokeStyle = '#7d8e9b'; k.lineWidth = 2; k.stroke(); }
      marco(0.08, 0.45, 1.52, 2.12, 7);
      texto('88', 0.16, 2.72, 17, '#555');
    }
    k.strokeStyle = '#8b8f8c'; k.lineWidth = 4; k.beginPath(); k.moveTo(0, Y(2.6)); k.lineTo(W, Y(2.6)); k.moveTo(0, Y(2.14)); k.lineTo(W, Y(2.14)); k.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH).translate(0, PH / 2, 0), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    o.position.z = -0.01;
    return o;
  };

  /* ---------- between them: a gabled wall, and a centre bay that rises above it ---------- */
  {
    const XW = XF - 0.35, XB = XF - 0.08;
    const g = new THREE.Shape();
    g.moveTo(-R, 0); g.lineTo(R, 0); g.lineTo(R, 8.55); g.lineTo(B, 10.1); g.lineTo(-B, 10.1); g.lineTo(-R, 8.55); g.closePath();
    salon.add(outlined(ext(g, 0.6).rotateY(Math.PI / 2).translate(XW - 0.6, 0, 0), muro, linea));
    caja(XW - 0.6, XW + 0.05, 0, ZOC, -R, R, zocalo);
    caja(XB - 0.7, XB, 0, 11.83, -B, B, muro);
    caja(XB - 0.7, XB + 0.05, 0, ZOC, -B - 0.05, B + 0.05, zocalo);
    caja(XB - 0.75, XB + 0.08, 11.83, 12.0, -B - 0.08, B + 0.08, moldura);
    for (const s of [-1, 1]) caja(XB - 0.7, XB + 0.05, 12.0, 12.3, s * B - 0.4 * (s > 0 ? 2 : 0), s * B + 0.4 * (s < 0 ? 2 : 0), muro); // the two end piers
    const fb = frente(XB), fw = frente(XW);
    dentado(fb, -1.75, 1.75, 9.87, 0.6);
    for (const y of [9.45, 10.75, 11.2]) sobre(fb, 0, y, polyline([{ x: -B, y: 0 }, { x: B, y: 0 }], linea));
    sobre(fb, 0, 5.26, lleno(rebajado(3.9, 3.32, 0.43), glassMat, -0.01), borde(rebajado(3.9, 3.32, 0.43)), borde(rebajado(4.3, 3.5, 0.45)), rejilla(3.9, 2.85, 7, 4),
      polyline([{ x: -2.2, y: -0.06 }, { x: 2.2, y: -0.06 }], linea)); // the great window: 3.9 m wide, sill at 5.26 m
    {
      const puerta = rebajado(3.75, 3.35, 0.28); // the middle doorway: four glazed leaves of 0.9 × 2.12 m under a fixed light
      const g4 = sobre(frente(XB + 0.07), 0, 0, lleno(puerta, glassMat, -0.01), borde(puerta), rejilla(3.6, 2.12, 7, 4), polyline([{ x: -1.875, y: 2.12 }, { x: 1.875, y: 2.12 }], blanco), polyline([{ x: -1.875, y: 2.61 }, { x: 1.875, y: 2.61 }], blanco));
      for (const x of [-0.9, 0, 0.9]) g4.add(polyline([{ x, y: 0 }, { x, y: 2.61 }], linea));
    }
    d.hiladas(salon, fb, -B + 0.15, B - 0.1, 3.5, 9.3, 60, hilada, 9, [[0, 4.4, 5.1, 8.8]]);
    for (const s of [-1, 1]) {
      const u = s * (B + (R - B) / 2);
      ventana(fw, u, 5.32, 1.1, 2.17, true);
      const of = oficina(s > 0), lo = s > 0 ? lineaSD : lineaEi; // an office front in each side doorway
      sobre(frente(XW + 0.07), u, 0, of, borde(rebajado(PW, PH, 0.26), lo));
      (s > 0 ? frentesSD : frentesEi).push(of);
      for (const dy of [0, -0.3]) sobre(fw, 0, dy, polyline([{ x: s * B, y: 10.05 }, { x: s * R, y: 8.5 }], linea)); // the raking coping
      d.hiladas(salon, fw, -u - 1.4, -u + 1.4, 3.5, 8.3, 25, hilada, 13 + s, [[-u, 1.6, 5.2, 7.7]]);
    }
    place(salon, plaque(linea), frente(XF), HW - TW / 2 - 1.6, 2.25);
  }

  /* ---------- the annex against the tower block: two low storeys (from the photo; depth assumed) ---------- */
  {
    const z0 = HW, z1 = HW + 2.8, XA = XF - 0.15, fa = frente(XA), u = -(z0 + z1) / 2;
    caja(XA - 6, XA, 0, 7.8, z0, z1, muro);
    caja(XA - 6, XA + 0.05, 0, ZOC, z0, z1 + 0.02, zocalo);
    caja(XA - 6, XA + 0.08, 7.6, 7.8, z0, z1 + 0.05, moldura);
    sobre(fa, u, 3.62, lleno(recto(1.05, 3.36), glassMat, -0.01), borde(recto(1.05, 3.36)), rejilla(1.05, 3.36, 2, 8)); // the tall grid window
    const hoja = d.mat(0xa6a9a7); // the service door at the far left, one leaf, straight under the tall window
    sobre(frente(XA + 0.07), u, 0, lleno(recto(1.05, 2.2), hoja, -0.01), borde(recto(1.05, 2.2)),
      polyline([{ x: -0.42, y: 0.12 }, { x: 0.42, y: 0.12 }, { x: 0.42, y: 2.08 }, { x: -0.42, y: 2.08 }], softLine, true));
  }

  /* ---------- the two flags, on slanting poles at the inner edge of each tower ---------- */
  {
    const gales = flagTex(dibujarGales, 600, 360);
    const argentina = flagTex((k, w, h) => {
      k.fillStyle = '#74acdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3);
      k.fillStyle = '#f6b40e'; k.beginPath(); k.arc(w / 2, h / 2, 17, 0, Math.PI * 2); k.fill();
      k.strokeStyle = '#f6b40e'; k.lineWidth = 3;
      for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; k.beginPath(); k.moveTo(w / 2 + 20 * Math.cos(a), h / 2 + 20 * Math.sin(a)); k.lineTo(w / 2 + 27 * Math.cos(a), h / 2 + 27 * Math.sin(a)); k.stroke(); }
    });
    for (const [tex, z] of [[gales, -(R + 0.6)], [argentina, R + 0.6]] as [THREE.Texture, number][]) { // the Welsh flag by the Asociación's door, the Argentine one by the Eisteddfod's
      const asta = new THREE.Group();
      asta.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 5).translate(0, 1.2, 0), d.mat(0xf2f2f2)));
      const tela = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.76).translate(0.6, 2.0, 0), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      tela.rotation.y = Math.PI / 2; asta.add(tela);
      asta.position.set(XF + 0.1, 3.7, z); asta.rotation.z = -0.3;
      salon.add(asta);
    }
  }

  /* ---------- the corner itself: pavements, kerbs, the crossing and the two trees ---------- */
  const KS = XF + 3.3, KB = Z0 - HW - 4.0;   // kerb lines of San Martín and of Belgrano
  const cerca = new THREE.Group();
  world.add(cerca);
  {
    const vereda = d.plano(0xeeeae2), asfalto = d.plano(0xe3e0da), junta = new THREE.LineBasicMaterial({ color: 0xdad5cb }), cordon = d.mat(0xd9d5cc), amarillo = d.mat(0xe7c655);
    const za = Z0 - HW, zb = Z0 + HW + 2.8 + 14;
    d.paño(cerca, KS, KS + 8, KB - 8 - 22, zb + 10, asfalto, 0.02);            // San Martín, by the corner
    d.paño(cerca, XR - 14, KS, KB - 8, KB, asfalto, 0.02);                      // Belgrano, by the hall
    d.paño(cerca, XF, KS, KB, zb, vereda, 0.04);                                // the pavement in front
    d.paño(cerca, XR - 14, XF, KB, za, vereda, 0.04);                           // the pavement on Belgrano
    for (let z = KB + 1; z < zb; z += 1) cerca.add(polyline([V(XF, 0.05, z), V(KS, 0.05, z)], junta));
    for (let x = XR - 13; x < XF; x += 1) cerca.add(polyline([V(x, 0.05, KB), V(x, 0.05, za)], junta));
    const cord = (x0: number, x1: number, z0: number, z1: number, m: THREE.Material) => caja(x0, x1, 0, 0.16, z0, z1, m, softLine, cerca);
    cord(KS, KS + 0.2, KB + 6, zb, cordon); cord(KS, KS + 0.2, KB - 0.2, KB + 6, amarillo);   // yellow at the corner
    cord(XR - 14, KS - 6, KB - 0.2, KB, cordon); cord(KS - 6, KS + 0.2, KB - 0.2, KB, amarillo);
    for (let x = KS + 0.6; x < KS + 7.6; x += 1.0) d.paño(cerca, x, x + 0.5, KB + 0.4, KB + 3.4, d.plano(0xfbfaf6), 0.03); // the crossing over San Martín
    // two clipped trees on the pavement, in front of the doors (ubicación aproximada)
    const hoja = d.mat(0xa7c096), tronco = d.mat(0xb9ab9a);
    for (const z of [Z0 + 2.55, Z0 - 2.55]) { // in front of the piers between the doorways, so no door is hidden
      cerca.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.2, 6).translate(KS - 1.0, 1.6, z), tronco));
      for (const [dx, dy, dz, r] of [[0, 4.0, 0, 1.0], [0.25, 4.25, 0.35, 0.75], [-0.2, 4.2, -0.4, 0.8], [0.05, 4.65, 0, 0.65]]) cerca.add(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8).translate(KS - 1.0 + dx, dy, z + dz), hoja));
    }
  }

  /* ---------- further off, only hinted: the two streets and the neighbours' outlines (OpenStreetMap) ---------- */
  {
    const tenue = new THREE.LineBasicMaterial({ color: 0xcdc9c0 });
    senda([[-95, KB - 4], [125, KB - 4]], 8, tenue);
    senda([[KS + 4, -95], [KS + 4, 95]], 8, tenue);
    { const r = rotulo('Belgrano', -44, KB - 4, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.45; }
    { const r = rotulo('San Martín', KS + 4, 58, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.45; }
    const traza = (pts: [number, number][], y = 0.04) => world.add(polyline(pts.map(([x, z]) => V(x, y, z)), tenue, true));
    // the tower block beside the hall (11 storeys in OpenStreetMap): a pale ghost, so the hall keeps the eye
    const torre: [number, number][] = [[34.0, 35.2], [35.3, 10.7], [19.9, 9.9], [18.6, 34.4]], AT = 32;
    const fantasma = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(torre.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: AT, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4f1eb, transparent: true, opacity: 0.55, depthWrite: false }));
    world.add(fantasma);
    for (let i = 0; i <= 11; i++) traza(torre, (AT * i) / 11);
    for (const [x, z] of torre) world.add(polyline([V(x, 0, z), V(x, AT, z)], tenue));
    traza([[33.2, 48.4], [6.3, 73.3], [-1.0, 65.2], [25.9, 40.4]]);
    traza([[17.7, 11.2], [18.6, 34.4], [-13.0, 34.4], [-13.3, 16.7], [-9.3, 16.7], [-8.1, 11.6]]);
    traza([[36.5, -70.4], [-14.9, -70.0], [-14.9, -49.9], [36.5, -50.3]]);
    traza([[90.7, -55.7], [90.4, -29.8], [75.3, -29.9], [75.6, -55.8]]);
    traza([[72.1, -51.0], [52.5, -50.9], [52.5, -40.1], [54.9, -40.1], [54.8, -31.0], [74.9, -31.1], [74.9, -38.9], [72.1, -38.9]]);
    traza([[119.7, -33.9], [109.3, -34.0], [109.7, -55.6], [110.7, -55.5], [110.8, -60.7], [118.9, -60.6], [118.8, -54.9], [120.0, -54.8]]);
    { const r = rotulo('Capilla Tabernacl', 114.5, -47, 2.2, true); r.position.y = 0.4; r.material.opacity = 0.45; }
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'salon', tipo: 'edificio', nombre: 'Salón San David', linea, hits: mallas(salon).filter((m) => !frentesSD.includes(m) && !frentesEi.includes(m)), vuelo: { target: V(XF, 5.6, Z0), pos: V(XF + 30, 6, Z0 - 8) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Salón San David</h1>
  <dl class="datos"><dt>Piedra fundamental</dt><dd>1910</dd><dt>Terminado</dt><dd>fines de 1913</dd><dt>Inaugurado</dt><dd>28 de julio de 1915, a los cincuenta años de la colonia</dd>
  <dt>Proyecto</dt><dd>ingeniero Edward Jones Williams</dd><dt>Constructor</dt><dd>Antonio Ríos Hernández</dd>
  <dt>Asociación</dt><dd>San David, fundada el 1 de marzo de 1892</dd></dl>
  <h2>Historia</h2>
  <p>El terreno lo donó en 1909 la compañía del Ferrocarril Central del Chubut, por gestión de Edward Jones Williams, su gerente y antiguo presidente de la Sociedad San David. El mismo Williams proyectó el edificio en 1911, con un frente que recuerda al de la iglesia de San David, en Pembrokeshire. La carpintería metálica del techo, las puertas y las ventanas se compró en Liverpool; la de madera se encargó a Owen Lloyd.</p>
  <p>Cuando se terminó era el salón más grande de la ciudad. Para el Eisteddfod de 1917 William Williams le puso el cielorraso de pinotea. El techo tuvo tres ventiladores de zinc terminados en punta, que se sacaron en 1933 después de que un ciclón derribara dos.</p>
  <p>En 1958 se cerraron los ventanales de los costados, se cambió el piso de madera por mosaico, se agregaron palcos y se hizo la sede de la institución en la planta alta.</p>
  <h2>Hoy</h2>
  <p>Es el lugar de reunión de la comunidad galesa de Trelew y sede de la Asociación del Eisteddfod del Chubut; aquí se hicieron varios Eisteddfod, entre ellos el del centenario, en 1965, y se dan clases de galés.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  objeto({
    id: 'asociacion', tipo: 'cartel', nombre: 'Asociación San David', linea: lineaSD, hits: frentesSD, vuelo: { target: V(XF, 1.9, Z0 - 4.5), pos: V(XF + 8.5, 2.2, Z0 - 6.5) },
    ficha: () => `<div class="kicker">Oficina · San Martín 98</div><h1>Asociación San David</h1>
  <p>La puerta de la Asociación San David, <em>Cymdeithas Dewi Sant</em> en galés, fundada el 1 de marzo de 1892 y dueña del salón. Sobre el vidrio lleva el dragón rojo y el nombre en los dos idiomas, entre guardas de espirales.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'eisteddfod', tipo: 'cartel', nombre: 'Asociación Eisteddfod del Chubut', linea: lineaEi, hits: frentesEi, vuelo: { target: V(XF, 1.9, Z0 + 4.5), pos: V(XF + 8.5, 2.2, Z0 + 6.5) },
    ficha: () => `<div class="kicker">Oficina · San Martín 88</div><h1>Asociación Eisteddfod del Chubut</h1>
  <p>La oficina de la asociación que organiza el Eisteddfod del Chubut, que tiene su sede en el salón.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá el salón o una de las dos oficinas.',
    vistas: {
      frente: { nombre: 'Frente', target: V(XF, 5.6, Z0 + 1), pos: V(XF + 36, 3.6, Z0 + 1.5) },
      eisteddfod: { nombre: 'Eisteddfod', target: V(XF, 1.9, Z0 + 4.5), pos: V(XF + 8, 2.1, Z0 + 5.2) },
      sanDavid: { nombre: 'San David', target: V(XF, 1.9, Z0 - 4.5), pos: V(XF + 8, 2.1, Z0 - 5.2) },
      esquina: { nombre: 'Esquina', target: V(XF - 8, 5, Z0 - 5), pos: V(XF + 25, 6, Z0 - 36) },
      belgrano: { nombre: 'Sobre Belgrano', target: V(5, 3.5, Z0 - HW), pos: V(-4, 13, -96) },
      entorno: { nombre: 'Entorno', target: V(22, 2, Z0 - 2), pos: V(86, 48, -62) },
      planta: { nombre: 'Planta', ...desdeArriba([14, Z0], 120, sur(EJE)) },
    },
    vistaInicial: 'frente',
    intro: { target: V(XF - 6, 4, Z0 - 2), pos: V(XF + 48, 24, -40) },
    limites: { x: [-80, 130], z: [-110, 95], y: [0, 12] }, distancia: [5, 240], enfoque: { d: 26, h: 7 },
    inicio: () => `<div class="kicker">Lugar · Trelew, Chubut</div><h1>Salón San David</h1>
  <p>El salón de la Asociación San David, en la esquina de San Martín y Belgrano: un frente de ladrillo con dos torres y, detrás, una nave larga con techo de chapa. Se terminó en 1913 y se inauguró en 1915; desde entonces es la casa de la comunidad galesa de Trelew y de su Eisteddfod.</p>
  ${FUENTE}`,
  };
}
