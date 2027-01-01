/**
 * Lugares engine, part one: the scene, its materials and the pieces every place is built from
 * (walls, gables, roofs, arched openings, labels, paths, trees). A place's file receives this
 * context and builds itself with it (see sitios/).
 *
 * Look: a monochrome model with ink outlines; colour only on overlays (squares, selection) and on
 * the flags.
 */
import * as THREE from 'three';
import type { Objeto } from './tipos';

export const COLOR = {
  INK: 0x22282b, PAPER: 0xf3efe6, FILL: 0xfdfcf8, ROOF: 0xebe6da, BASE: 0xe4dfd4, GLASS: 0xa9bcc6, DOOR: 0xb59c84,
  RULE: 0xcfc7b5, GOLD: 0xc9a04a, GOLD_DK: 0x9a7a2e, HI: 0xa14f33,
} as const;

/** A touchable thing, with the outline material the engine lights on hover and selection. */
export interface ObjetoEscena extends Objeto {
  linea: THREE.LineBasicMaterial;
  hits: THREE.Object3D[];
}

/** Where an opening sits: a wall face (axis, coordinate, which side looks out). */
export interface Cara { axis: 'x' | 'z'; at: number; sign: 1 | -1 }

export type Contexto = ReturnType<typeof crearContexto>;

export function crearContexto(stage: HTMLElement) {
  const { INK, PAPER, FILL, ROOF, BASE, GLASS, DOOR, RULE } = COLOR;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.prepend(renderer.domElement); // the canvas goes first: buttons, legend and tooltip stay above it
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfaf8f3); // sky a little lighter than the ground: the horizon reads
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 1500);
  const ambient = new THREE.AmbientLight(0xffffff, 1.9);
  scene.add(ambient);
  const sol = new THREE.DirectionalLight(0xffffff, 1.3);
  sol.position.set(30, 45, -20);
  scene.add(sol);
  const world = new THREE.Group();
  scene.add(world);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const wallMat = lam(FILL), roofMat = lam(ROOF), baseMat = lam(BASE);
  const glassMat = new THREE.MeshBasicMaterial({ color: GLASS, side: THREE.DoubleSide });
  const doorMat = new THREE.MeshBasicMaterial({ color: DOOR, side: THREE.DoubleSide }); // doors are drawn shut, in wood
  const panelLine = new THREE.LineBasicMaterial({ color: 0x7d6a58 });
  const inkLine = new THREE.LineBasicMaterial({ color: INK });
  const softLine = new THREE.LineBasicMaterial({ color: 0x9a9e96 });
  const ruleLine = new THREE.LineBasicMaterial({ color: RULE });
  const linea = () => new THREE.LineBasicMaterial({ color: INK });

  /** The flat paper the places stand on; a place with real ground (relieve.ts) hides it. */
  const papel = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshBasicMaterial({ color: PAPER }));
  papel.rotation.x = -Math.PI / 2;
  world.add(papel);

  function outlined(geo: THREE.BufferGeometry, mat: THREE.Material, line: THREE.LineBasicMaterial, thresh = 25) {
    const g = new THREE.Group(), m = new THREE.Mesh(geo, mat);
    g.add(m);
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, thresh), line));
    g.userData.mesh = m;
    return g;
  }
  type P2 = { x: number; y: number };
  function polyline(pts: (THREE.Vector3 | P2)[], mat: THREE.LineBasicMaterial, loop = false) {
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => (p instanceof THREE.Vector3 ? p : V(p.x, p.y, 0))));
    return loop ? new THREE.LineLoop(geo, mat) : new THREE.Line(geo, mat);
  }

  /* ---------- architecture ---------- */
  const SL = 0.58, T = 0.18; // roof pitch, roof thickness
  const ext = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 });
  function house(W: number, eave: number, ridge: number) {
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, eave); s.lineTo(0, ridge); s.lineTo(-W / 2, eave); s.closePath();
    return s;
  }
  /** A front wall rising above the roof, with stepped shoulders. */
  function parapet(W: number, sh: number, apex: number, inset: number) {
    const r = W / 2, s = new THREE.Shape();
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, sh); s.lineTo(r - inset, sh); s.lineTo(r - inset - 0.15, sh + 0.14); s.lineTo(0, apex);
    s.lineTo(-(r - inset - 0.15), sh + 0.14); s.lineTo(-(r - inset), sh); s.lineTo(-r, sh); s.closePath();
    return s;
  }
  function chevron(W: number, eave: number, ridge: number, o: number) {
    const sl = (ridge - eave) / (W / 2), ey = eave - sl * o, s = new THREE.Shape();
    s.moveTo(-W / 2 - o, ey); s.lineTo(0, ridge); s.lineTo(W / 2 + o, ey); s.lineTo(W / 2 + o, ey + T); s.lineTo(0, ridge + T); s.lineTo(-W / 2 - o, ey + T); s.closePath();
    return s;
  }
  function roundArch(w: number, h: number) {
    const r = w / 2, hs = h - r, s = new THREE.Shape();
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, hs); s.absarc(0, hs, r, 0, Math.PI, false); s.lineTo(-r, 0);
    return s;
  }
  function pointedArch(w: number, h: number) { // equilateral pointed arch
    const r = w / 2, hs = h - 0.866 * w, s = new THREE.Shape();
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, hs); s.absarc(-r, hs, w, 0, Math.PI / 3, false); s.absarc(r, hs, w, (2 * Math.PI) / 3, Math.PI, false); s.lineTo(-r, 0);
    return s;
  }
  function circle(r: number) {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
    return s;
  }
  interface Abertura { w: number; h?: number; kind?: 'round' | 'pointed' | 'circle' | 'rect'; door?: boolean }
  function opening({ w, h = 0, kind = 'round', door = false }: Abertura, line: THREE.LineBasicMaterial) {
    const g = new THREE.Group(), r = w / 2, L = (pts: P2[]) => g.add(polyline(pts, line));
    /** A shut door, `alto` high: one leaf, or two when it is wide; each with two sunk panels, and a knob by the meeting edge. */
    const hojas = (alto: number) => {
      const doble = w >= 1.3, m = 0.09;
      if (doble) L([{ x: 0, y: 0 }, { x: 0, y: alto }]);
      for (const [x0, x1] of doble ? [[-r, 0], [0, r]] : [[-r, r]]) {
        const corte = alto * 0.42;
        for (const [y0, y1] of [[m, corte - m / 2], [corte + m / 2, alto - m]]) if (x1 - x0 > 3 * m && y1 - y0 > m) g.add(polyline([{ x: x0 + m, y: y0 }, { x: x1 - m, y: y0 }, { x: x1 - m, y: y1 }, { x: x0 + m, y: y1 }], panelLine, true));
      }
      const kx = doble ? 0.07 : r - 0.1;
      for (const sx of doble ? [-1, 1] : [1]) L([{ x: sx * kx - 0.025, y: 1.0 }, { x: sx * kx + 0.025, y: 1.0 }]);
    };
    if (kind === 'circle') {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(circle(r), 8), glassMat);
      m.position.z = -0.005; g.add(m);
      g.add(polyline(circle(r).getPoints(8), line, true));
      g.add(polyline(circle(r + 0.13).getPoints(8), line, true));
      return g;
    }
    if (kind === 'rect') {
      const s = new THREE.Shape();
      s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h); s.lineTo(-r, h); s.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), door ? doorMat : glassMat);
      m.position.z = -0.005; g.add(m);
      g.add(polyline(s.getPoints(), line, true));
      if (door) hojas(h); else L([{ x: 0, y: 0 }, { x: 0, y: h }]);
      return g;
    }
    const shp = kind === 'pointed' ? pointedArch : roundArch, hs = kind === 'pointed' ? h - 0.866 * w : h - r;
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shp(w, h), 6), glassMat);
    m.position.z = -0.005; g.add(m);
    g.add(polyline(shp(w, h).getPoints(6), line, true));
    g.add(polyline(shp(w + 0.26, h + 0.15).getPoints(6), line, true)); // moulding
    if (door) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(w, hs), doorMat);
      d.position.set(0, hs / 2, -0.002); g.add(d);
      L([{ x: -r, y: hs }, { x: r, y: hs }]);
      hojas(hs);
      if (kind === 'pointed') L([{ x: 0, y: hs }, { x: 0, y: h - 0.05 }]); // the mullion of the light above
      else for (const a of [0.25, 0.5, 0.75]) L([{ x: 0, y: hs }, { x: r * Math.cos(a * Math.PI), y: hs + r * Math.sin(a * Math.PI) }]); // fanlight
    } else {
      L([{ x: 0, y: 0 }, { x: 0, y: h - 0.03 }]);
      L([{ x: -r, y: hs }, { x: r, y: hs }]);
    }
    return g;
  }
  /** The ")(" iron wall anchor. */
  function anchor(line: THREE.LineBasicMaterial) {
    const g = new THREE.Group();
    const arc = (cx: number, a0: number, a1: number) => {
      const p: P2[] = [];
      for (let i = 0; i <= 8; i++) { const a = a0 + ((a1 - a0) * i) / 8; p.push({ x: cx + 0.3 * Math.cos(a), y: 0.3 * Math.sin(a) }); }
      g.add(polyline(p, line));
    };
    arc(-0.3, -1.1, 1.1); arc(0.3, Math.PI - 1.1, Math.PI + 1.1);
    g.add(polyline([{ x: -0.08, y: 0 }, { x: 0.08, y: 0 }], line));
    return g;
  }
  function plaque(line: THREE.LineBasicMaterial) {
    const g = new THREE.Group();
    g.add(polyline([{ x: -0.25, y: -0.17 }, { x: 0.25, y: -0.17 }, { x: 0.25, y: 0.17 }, { x: -0.25, y: 0.17 }], line, true));
    return g;
  }
  /** Puts a piece on a wall face; u runs along the wall as seen from outside. */
  function place(grupo: THREE.Object3D, obj: THREE.Object3D, face: Cara, u: number, y: number) {
    if (face.axis === 'z') { obj.position.set(face.sign > 0 ? u : -u, y, face.at + face.sign * 0.06); obj.rotation.y = face.sign > 0 ? 0 : Math.PI; }
    else { obj.position.set(face.at + face.sign * 0.06, y, face.sign > 0 ? -u : u); obj.rotation.y = face.sign > 0 ? Math.PI / 2 : -Math.PI / 2; }
    grupo.add(obj);
  }
  /** A plain gabled building (ridge along x before `rot`). */
  function casita(grupo: THREE.Object3D, line: THREE.LineBasicMaterial, o: { x: number; z: number; largo: number; ancho: number; alero: number; rot?: number }) {
    const g = new THREE.Group(), cum = o.alero + (SL * o.ancho) / 2;
    g.add(outlined(ext(house(o.ancho, o.alero, cum), o.largo).rotateY(Math.PI / 2).translate(-o.largo / 2, 0, 0), wallMat, line));
    g.add(outlined(ext(chevron(o.ancho, o.alero, cum, 0.3), o.largo + 0.4).rotateY(Math.PI / 2).translate(-o.largo / 2 - 0.2, 0.03, 0), roofMat, line));
    g.position.set(o.x, 0, o.z);
    g.rotation.y = o.rot ?? 0;
    grupo.add(g);
    return g;
  }
  /** A low-poly cypress. */
  function arbol(x: number, z: number, alto = 7) {
    const t = outlined(new THREE.CylinderGeometry(0.15, 0.2, 1, 5), wallMat, inkLine);
    t.position.set(x, 0.5, z); world.add(t);
    const c = outlined(new THREE.ConeGeometry(alto * 0.17, alto - 1, 6), wallMat, inkLine, 30);
    c.position.set(x, 1 + (alto - 1) / 2, z); world.add(c);
  }
  const sendas: { pts: [number, number][]; w: number }[] = [];
  function senda(pts: [number, number][], w = 1.2, mat = softLine) {
    sendas.push({ pts, w });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = V(pts[i][0], 0.035, pts[i][1]), b = V(pts[i + 1][0], 0.035, pts[i + 1][1]);
      const n = V(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(w / 2);
      world.add(polyline([a.clone().add(n), b.clone().add(n)], mat));
      world.add(polyline([a.clone().sub(n), b.clone().sub(n)], mat));
    }
  }
  /** A text label that always faces the camera. */
  const rotulos: { sp: THREE.Sprite; italic: boolean }[] = [];
  function rotulo(txt: string, x: number, z: number, size = 3, italic = false) {
    const cv = document.createElement('canvas'), k = cv.getContext('2d')!, font = (italic ? 'italic 500 ' : '600 ') + '54px system-ui,sans-serif';
    k.font = font;
    cv.width = Math.max(96, Math.ceil(k.measureText(txt).width) + 24);
    cv.height = 96;
    // Draw white glyphs once so day/night themes can tint via material.color without redrawing canvases
    k.font = font; k.fillStyle = '#ffffff'; k.textAlign = 'center'; k.textBaseline = 'middle';
    k.fillText(txt, cv.width / 2, 50);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: italic ? 0x4d5557 : 0x22282b, depthWrite: false, transparent: true }));
    sp.scale.set((size * cv.width) / 96, size, 1);
    sp.position.set(x, 1, z);
    world.add(sp);
    rotulos.push({ sp, italic });
    return sp;
  }
  function flagTex(draw: (k: CanvasRenderingContext2D, w: number, h: number) => void, w = 300, h = 190) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  /** The meshes of a group, for picking. */
  const mallas = (g: THREE.Object3D) => { const a: THREE.Object3D[] = []; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) a.push(o); }); return a; };

  /* ---------- touchable things ---------- */
  const objetos: ObjetoEscena[] = [];
  const objeto = (o: ObjetoEscena) => { objetos.push(o); return o; };
  const FUENTES = (lista: string[]) => `<p class="fuente">Fuentes: ${lista.join(' · ')}</p>`;

  return {
    THREE, renderer, scene, ambient, sol, camera, world, V,
    wallMat, roofMat, baseMat, glassMat, doorMat, panelLine, inkLine, softLine, ruleLine, linea,
    outlined, polyline, SL, T, ext, house, parapet, chevron, roundArch, pointedArch, circle, opening, anchor, plaque, place,
    casita, arbol, senda, sendas, rotulo, rotulos, flagTex, mallas, objetos, objeto, FUENTES, papel,
  };
}
