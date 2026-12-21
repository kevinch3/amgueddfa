import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fundir } from '../src/lib/lugares/fundir';

const dibujos = (w: THREE.Object3D) => { let n = 0; w.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine) n++; }); return n; };
const triangulos = (w: THREE.Object3D) => { let n = 0; w.traverse((o) => { const g = (o as THREE.Mesh).geometry; if ((o as THREE.Mesh).isMesh) n += (g.index ? g.index.count : g.attributes.position.count) / 3; }); return n; };
const caja = (w: THREE.Object3D) => { w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(w, true); return [b.min.toArray(), b.max.toArray()].flat().map((v) => +v.toFixed(4)); };

/** A small world: three boxes with ink edges in two materials, a line, a loop, and the things that must be left alone. */
function mundo() {
  const world = new THREE.Group(), muro = new THREE.MeshLambertMaterial(), techo = new THREE.MeshLambertMaterial(), tinta = new THREE.LineBasicMaterial();
  const caja = (mat: THREE.Material, x: number, giro = 0) => {
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(1, 2, 3);
    g.add(new THREE.Mesh(geo, mat), new THREE.LineSegments(new THREE.EdgesGeometry(geo), tinta));
    g.position.set(x, 1, 0); g.rotation.y = giro; world.add(g); return g;
  };
  const a = caja(muro, 0), b = caja(muro, 5, 0.7), t = caja(techo, 10);
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 0, 1)];
  world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), tinta), new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), tinta));
  return { world, a, b, t, muro, techo, tinta };
}

describe('fundir', () => {
  it('joins what shares a material and keeps every triangle where it was', () => {
    const { world } = mundo(), tri = triangulos(world), donde = caja(world);
    expect(dibujos(world)).toBe(8);
    fundir(world);
    expect(dibujos(world)).toBe(3); // two fill materials, one line material
    expect(triangulos(world)).toBe(tri);
    expect(caja(world)).toEqual(donde);
  });

  it('turns a line and a closed line into pairs', () => {
    const { world, tinta } = mundo();
    fundir(world);
    const l = world.children.find((o) => (o as THREE.LineSegments).isLineSegments && (o as THREE.Line).material === tinta) as THREE.LineSegments;
    expect(l.geometry.attributes.position.count).toBe(3 * 24 + 2 * 2 + 3 * 2); // three boxes' edges, a two-segment line, a three-segment loop
  });

  it('keeps each touchable thing its own meshes', () => {
    const { world, a, b, tinta } = mundo();
    const meshes = (g: THREE.Object3D) => g.children.filter((o) => (o as THREE.Mesh).isMesh);
    const objetos = [{ hits: meshes(a), linea: tinta }, { hits: meshes(b), linea: tinta }];
    fundir(world, { objetos });
    for (const o of objetos) {
      expect(o.hits).toHaveLength(1);
      expect(o.hits[0].parent).toBe(world);
      expect(triangulos(o.hits[0])).toBe(12);
    }
    expect(objetos[0].hits[0]).not.toBe(objetos[1].hits[0]);
  });

  it('leaves alone what moves, what is see-through, and what it is told to', () => {
    const { world, a, b, t, muro } = mundo();
    const velo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
    const oculto = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), muro); oculto.visible = false;
    const cartel = new THREE.Sprite();
    world.add(velo, oculto, cartel);
    fundir(world, { vivos: [a], fuera: [t] });
    expect(a.parent).toBe(world); expect(a.children).toHaveLength(2);
    expect(t.children).toHaveLength(2);
    expect(b.children).toHaveLength(0);
    for (const o of [velo, oculto, cartel]) expect(o.parent).toBe(world);
  });

  it('keeps a colour per vertex, apart from geometries that have none', () => {
    const world = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const con = new THREE.PlaneGeometry(1, 1); con.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(0.5), 3));
    world.add(new THREE.Mesh(con, mat), new THREE.Mesh(con.clone(), mat), new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat));
    fundir(world);
    const ms = world.children as THREE.Mesh[];
    expect(ms).toHaveLength(2);
    expect(ms.filter((m) => m.geometry.attributes.color)).toHaveLength(1);
  });

  it('keeps faces outward on a mirrored piece', () => {
    const world = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial());
    m.scale.x = -1; m.position.x = 3; world.add(m);
    fundir(world);
    const g = (world.children[0] as THREE.Mesh).geometry, p = g.attributes.position, n = g.attributes.normal;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), centro = new THREE.Vector3(3, 0, 0);
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
      const cara = B.clone().sub(A).cross(C.clone().sub(A)), fuera = A.clone().add(B).add(C).divideScalar(3).sub(centro);
      expect(cara.dot(fuera)).toBeGreaterThan(0);
      expect(N.fromBufferAttribute(n, i).dot(fuera)).toBeGreaterThan(0);
    }
  });
});
