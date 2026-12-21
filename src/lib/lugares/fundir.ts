/**
 * Joins a built place by material: one mesh per fill material (and per touchable thing, so picking and
 * hover still work) and one set of strokes per line material. A place is hundreds of small shapes, and
 * each shape is a draw; joined, the same picture is a few dozen draws.
 *
 * Left as they are: what a place moves on every frame (`vivos`), see-through and hidden things, labels,
 * instanced meshes, dashed lines, and anything in `fuera`.
 */
import * as THREE from 'three';

export interface Fundible {
  /** The touchable things: each keeps meshes of its own, and its `hits` are replaced with them. */
  objetos?: { hits: THREE.Object3D[] }[];
  /** Groups a place turns or moves while it is shown. */
  vivos?: THREE.Object3D[];
  /** Anything else to leave alone. */
  fuera?: THREE.Object3D[];
}

interface Lote { mat: THREE.Material; duenio: number; attrs: [string, number][]; partes: { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[]; n: number }

export function fundir(world: THREE.Object3D, { objetos = [], vivos = [], fuera = [] }: Fundible = {}) {
  world.updateMatrixWorld(true);
  const aMundo = new THREE.Matrix4().copy(world.matrixWorld).invert(), quietos = new Set<THREE.Object3D>([...vivos, ...fuera]);
  const duenio = new Map<THREE.Object3D, number>();
  objetos.forEach((o, i) => o.hits.forEach((h) => duenio.set(h, i)));
  const lotes = new Map<string, Lote>(), trazos = new Map<THREE.Material, number[]>(), sacar: THREE.Object3D[] = [];
  const v = new THREE.Vector3(), local = new THREE.Matrix4();

  const visitar = (o: THREE.Object3D) => {
    if (quietos.has(o) || !o.visible) return;
    o.children.slice().forEach(visitar);
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined, geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!mat || !geo || Array.isArray(mat) || mat.transparent || !mat.visible || o.renderOrder !== 0 || !geo.attributes.position) return;
    local.multiplyMatrices(aMundo, o.matrixWorld);
    if ((o as THREE.Mesh).isMesh) {
      if ((o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || Object.keys(geo.morphAttributes).length) return;
      const attrs = Object.entries(geo.attributes).map(([k, a]) => [k, a.itemSize] as [string, number]).sort((a, b) => a[0].localeCompare(b[0]));
      const d = duenio.get(o) ?? -1, clave = `${mat.uuid}/${d}/${attrs.join()}`;
      let lote = lotes.get(clave);
      if (!lote) lotes.set(clave, (lote = { mat, duenio: d, attrs, partes: [], n: 0 }));
      lote.partes.push({ geo, m: local.clone() });
      lote.n += geo.index ? geo.index.count : geo.attributes.position.count;
      sacar.push(o);
    } else if ((o as THREE.Line).isLine) {
      if ((mat as THREE.LineDashedMaterial).isLineDashedMaterial || mat.vertexColors) return;
      const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, en = (i: number) => (ix ? ix.getX(i) : i);
      let out = trazos.get(mat);
      if (!out) trazos.set(mat, (out = []));
      const pon = (i: number) => { v.fromBufferAttribute(p, en(i)).applyMatrix4(local); out!.push(v.x, v.y, v.z); };
      if ((o as THREE.LineSegments).isLineSegments) for (let i = 0; i + 1 < n; i += 2) { pon(i); pon(i + 1); }
      else {
        for (let i = 0; i + 1 < n; i++) { pon(i); pon(i + 1); }
        if ((o as THREE.LineLoop).isLineLoop && n > 2) { pon(n - 1); pon(0); }
      }
      sacar.push(o);
    }
  };
  world.children.slice().forEach(visitar);

  // a joined piece takes the place of its parts: a part with children of its own keeps them, moved up to the world
  for (const o of sacar) { for (const h of o.children.slice()) world.attach(h); o.removeFromParent(); }
  const fuera2 = new Set(sacar);
  for (const o of objetos) o.hits = o.hits.filter((h) => !fuera2.has(h));

  const normal = new THREE.Matrix3();
  for (const { mat, duenio: d, attrs, partes, n } of lotes.values()) {
    const datos = new Map(attrs.map(([k, t]) => [k, new Float32Array(n * t)])); let base = 0;
    for (const { geo, m } of partes) {
      const ix = geo.index, cuenta = ix ? ix.count : geo.attributes.position.count, espejo = m.determinant() < 0;
      normal.getNormalMatrix(m);
      for (let i = 0; i < cuenta; i++) {
        // a mirrored piece has its triangles wound the other way: swap two corners so its faces still look out
        const tri = i - (i % 3), k = espejo && i % 3 ? tri + 3 - (i % 3) : i, j = ix ? ix.getX(k) : k;
        for (const [nombre, t] of attrs) {
          const a = geo.attributes[nombre], out = datos.get(nombre)!, at = (base + i) * t;
          if (nombre === 'position') { v.fromBufferAttribute(a, j).applyMatrix4(m); out[at] = v.x; out[at + 1] = v.y; out[at + 2] = v.z; }
          else if (nombre === 'normal') { v.fromBufferAttribute(a, j).applyMatrix3(normal).normalize(); out[at] = v.x; out[at + 1] = v.y; out[at + 2] = v.z; }
          else for (let q = 0; q < t; q++) out[at + q] = a.getComponent(j, q);
        }
      }
      base += cuenta;
    }
    const g = new THREE.BufferGeometry();
    for (const [k, t] of attrs) g.setAttribute(k, new THREE.BufferAttribute(datos.get(k)!, t));
    const malla = new THREE.Mesh(g, mat);
    world.add(malla);
    if (d >= 0) objetos[d].hits.push(malla);
  }
  for (const [mat, pos] of trazos) world.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), mat));
}
