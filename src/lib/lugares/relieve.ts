/**
 * Real ground under a place: a height grid from scripts/lugares_terreno.py laid as a shaded block with
 * contour lines, the place's buildings, walls and cemetery on levelled pads, and everything else
 * (paths, streets, rivers, trees, labels) set down on the ground around them.
 *
 * Called by motor-vista.ts once the place and its squares are built, so a place file only names its
 * grid (`Sitio.relieve`); it draws on flat ground as before.
 */
import * as THREE from 'three';
import type { Contexto } from './motor-escena';
import { curvas, relieveLocal, type Punto, type Terreno } from './geo';
import type { Relieve } from './tipos';

const ALTO = 1.5; // a thing whose top is lower than this lies on the ground (a path, a street, a square)
const PISADA = 2.5; // a standing thing wider than this is a building or a wall: it gets a pad

/** One thing to place: a mesh, a line or a label, or an outlined shape (a mesh with its edge lines). */
function piezas(world: THREE.Object3D, fuera: Set<THREE.Object3D>): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const visitar = (o: THREE.Object3D) => {
    if (fuera.has(o)) return;
    const k = o.children;
    const contorno = k.length === 2 && (k[0] as THREE.Mesh).isMesh && (k[1] as THREE.LineSegments).isLineSegments;
    if (contorno || (o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) { out.push(o); return; }
    k.forEach(visitar);
  };
  world.children.forEach(visitar);
  return out;
}

export function asentar(c: Contexto, r: Relieve, extra: Punto[][] = []) {
  const { world, papel, softLine, inkLine } = c;
  world.updateMatrixWorld(true);
  const aLocal = new THREE.Matrix4().copy(world.matrixWorld).invert();
  const caja = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).applyMatrix4(aLocal);
  const todo = piezas(world, new Set([papel, ...((r.fijos ?? []) as THREE.Object3D[])]));

  /* ---------- pads: under every building and wall, and the cemetery ---------- */
  const pads: Punto[][] = [...extra];
  const enPie: THREE.Object3D[] = [], acostadas: THREE.Object3D[] = [];
  for (const o of todo) {
    if ((o as THREE.Sprite).isSprite) { enPie.push(o); continue; }
    const b = caja(o);
    if (b.isEmpty()) continue;
    if (b.max.y < ALTO) { acostadas.push(o); continue; }
    if (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > PISADA) pads.push([[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]]);
    else enPie.push(o);
  }
  const h = relieveLocal(r.datos, { eje: r.eje, d: r.d, centro: r.centro, plataformas: pads, margen: r.margen ?? 12 });

  /* ---------- standing things off the pads (trees, posts, labels) go up or down with the ground ---------- */
  for (const o of enPie) {
    const b = caja(o), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    o.position.y += h(cx, cz);
  }

  /* ---------- things lying on the ground follow it, a vertex every 4 m ---------- */
  const v = new THREE.Vector3();
  for (const o of acostadas) {
    const m = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!m) continue;
    const aMundo = new THREE.Matrix4().multiplyMatrices(aLocal, o.matrixWorld), deMundo = aMundo.clone().invert();
    const pos = m.attributes.position as THREE.BufferAttribute;
    let mueve = false;
    for (let i = 0; i < pos.count && !mueve; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(aMundo); mueve = Math.abs(h(v.x, v.z)) > 0.02; }
    if (!mueve) continue; // on a pad: leave it (and a geometry shared with others) alone
    const pts: THREE.Vector3[] = [];
    const empuja = (p: THREE.Vector3) => { const q = p.clone(); q.y += h(q.x, q.z); pts.push(q.applyMatrix4(deMundo)); };
    const seg = (a: THREE.Vector3, b: THREE.Vector3, ultimo: boolean) => {
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / 4));
      for (let j = 0; j < n + (ultimo ? 1 : 0); j++) empuja(a.clone().lerp(b, j / n));
    };
    const P = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(aMundo);
    if ((o as THREE.LineSegments).isLineSegments) {
      for (let i = 0; i + 1 < pos.count; i += 2) { // each pair becomes a run of short pairs
        const a = P(i), b = P(i + 1), n = Math.max(1, Math.ceil(a.distanceTo(b) / 4));
        for (let j = 0; j < n; j++) { empuja(a.clone().lerp(b, j / n)); empuja(a.clone().lerp(b, (j + 1) / n)); }
      }
    } else if ((o as THREE.Line).isLine) {
      const cerrada = (o as THREE.LineLoop).isLineLoop;
      for (let i = 0; i + 1 < pos.count; i++) seg(P(i), P(i + 1), i + 2 === pos.count && !cerrada);
      if (cerrada && pos.count > 1) seg(P(pos.count - 1), P(0), false);
      if (pos.count === 1) empuja(P(0));
    } else { // a flat mesh: lift its vertices (a ribbon, an apron)
      const g = m.clone();
      const gp = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < gp.count; i++) { v.fromBufferAttribute(gp, i).applyMatrix4(aMundo); v.y += h(v.x, v.z); v.applyMatrix4(deMundo); gp.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals();
      (o as THREE.Mesh).geometry = g;
      continue;
    }
    (o as THREE.Line).geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }

  /* ---------- the ground itself: a block `lado` wide, shaded, with contours ---------- */
  papel.visible = false;
  const lado = r.lado, n = Math.min(500, Math.ceil(lado / 3)), paso = lado / n;
  const geo = new THREE.PlaneGeometry(lado, lado, n, n).rotateX(-Math.PI / 2); // after the turn: x East-ish, z South-ish, rows −z → +z
  const gp = geo.attributes.position as THREE.BufferAttribute;
  const alturas: number[][] = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0));
  let bajo = Infinity, alto = -Infinity;
  for (let k = 0; k < gp.count; k++) {
    const y = h(gp.getX(k), gp.getZ(k));
    gp.setY(k, y);
    alturas[Math.floor(k / (n + 1))][k % (n + 1)] = y;
    bajo = Math.min(bajo, y); alto = Math.max(alto, y);
  }
  geo.computeVertexNormals();
  // a hillshade baked into the vertices (light from the north-west, as on printed maps), so slopes read
  // whatever the scene's lights: paper colour on the flat, darker on slopes facing away
  const nor = geo.attributes.normal as THREE.BufferAttribute, luz = new THREE.Vector3(-1, 1.6, -1).normalize(), col: number[] = [];
  const claro = new THREE.Color(0xf3eee3), oscuro = new THREE.Color(0xc9bfa8), tinta = new THREE.Color(), blancoNieve = new THREE.Color(0xffffff), nieveSombra = new THREE.Color(0xc3d2de), nieveTinta = new THREE.Color();
  for (let k = 0; k < nor.count; k++) {
    const nx = nor.getX(k), ny = nor.getY(k), nz = nor.getZ(k);
    const sombra = Math.min(1, Math.max(0, (nx * luz.x + ny * luz.y + nz * luz.z) / luz.y)); // 1 on the flat
    const t = Math.min(1, (1 - sombra) * 6);
    tinta.copy(claro).lerp(oscuro, t);
    if (r.nieve !== undefined) { const s = Math.min(1, Math.max(0, (gp.getY(k) - r.nieve) / 90)); if (s > 0) tinta.lerp(nieveTinta.copy(blancoNieve).lerp(nieveSombra, t), s); } // snow: white on the flat, blue-grey in its shade
    col.push(tinta.r, tinta.g, tinta.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const suelo = new THREE.Group();
  suelo.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })));

  // the block's sides, down to a little below the lowest ground: it reads as a model on a table
  const base = bajo - Math.max(4, (alto - bajo) * 0.15), lados: number[] = [];
  const borde = (f: (t: number) => [number, number]) => {
    for (let k = 0; k < n; k++) {
      const [x1, z1] = f(k * paso - lado / 2), [x2, z2] = f((k + 1) * paso - lado / 2), y1 = h(x1, z1), y2 = h(x2, z2);
      lados.push(x1, y1, z1, x1, base, z1, x2, y2, z2, x2, y2, z2, x1, base, z1, x2, base, z2);
    }
  };
  borde((t) => [t, -lado / 2]); borde((t) => [lado / 2, t]); borde((t) => [-t, lado / 2]); borde((t) => [-lado / 2, -t]);
  const gl = new THREE.BufferGeometry();
  gl.setAttribute('position', new THREE.Float32BufferAttribute(lados, 3));
  suelo.add(new THREE.Mesh(gl, new THREE.MeshBasicMaterial({ color: 0xe2dccd, side: THREE.DoubleSide })));
  const filo: THREE.Vector3[] = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) filo.push(new THREE.Vector3((x * lado) / 2, base, (z * lado) / 2));
  suelo.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(filo), softLine));

  // contours: soft every `cada` metres, inked every fifth; levels measured from the place's own ground
  const relieve = alto - bajo, cada = r.curvas ?? (relieve <= 120 ? 5 : relieve <= 400 ? 10 : 25);
  const grilla: Terreno = { lado, paso, alturas }; // as a grid: E = x, N = −z
  for (let nivel = Math.ceil(bajo / cada) * cada; nivel <= alto; nivel += cada) {
    if (nivel === 0) continue; // the pads' own level: a contour would outline every building
    const pts: THREE.Vector3[] = [];
    for (const [[e1, n1], [e2, n2]] of curvas(grilla, nivel)) pts.push(new THREE.Vector3(e1, nivel + 0.15, -n1), new THREE.Vector3(e2, nivel + 0.15, -n2));
    if (pts.length) suelo.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), Math.round(nivel / cada) % 5 === 0 ? inkLine : softLine));
  }
  world.add(suelo);
  return { h, suelo };
}
