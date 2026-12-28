import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mar, mallaDeBahia } from '../src/lib/lugares/mar';
import { AGUA_MANSA } from '../src/lib/lugares/olas';

const cuadro = () => new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(400, 0), new THREE.Vector2(400, 400), new THREE.Vector2(0, 400)])).rotateX(-Math.PI / 2);

describe('mallaDeBahia', () => {
  const triangulos = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position, idx = g.index, n = idx ? idx.count : p.count, v = (k: number) => new THREE.Vector3().fromBufferAttribute(p, idx ? idx.getX(k) : k), out: THREE.Triangle[] = [];
    for (let k = 0; k < n; k += 3) out.push(new THREE.Triangle(v(k), v(k + 1), v(k + 2)));
    return out;
  };
  const dentro = (x: number, z: number) => x >= 0 && x <= 400 && z >= -400 && z <= 0; // the square, after rotateX: z runs from 0 to -400
  it('cuts a bay into triangles no longer than the side asked for', () => {
    let largo = 0;
    for (const t of triangulos(mallaDeBahia(cuadro(), 12, dentro))) largo = Math.max(largo, t.a.distanceTo(t.b), t.b.distanceTo(t.c), t.c.distanceTo(t.a));
    expect(largo).toBeLessThanOrEqual(12 * Math.SQRT2 + 0.01);
  });
  it('covers every bit of the water, and spills at most one cell past it', () => {
    const ts = triangulos(mallaDeBahia(cuadro(), 12, dentro)), area = ts.reduce((s, t) => s + t.getArea(), 0);
    expect(area).toBeGreaterThanOrEqual(160000);
    expect(area).toBeLessThanOrEqual((400 + 24) ** 2);
    for (const [x, z] of [[1, -1], [399, -399], [200, -200], [0.5, -399.5]]) expect(ts.some((t) => t.containsPoint(new THREE.Vector3(x, 0, z)))).toBe(true);
  });
  it('leaves out cells with no water in them', () => {
    const ts = triangulos(mallaDeBahia(cuadro(), 12, (x, z) => dentro(x, z) && x < 100));
    expect(ts.every((t) => Math.min(t.a.x, t.b.x, t.c.x) < 100)).toBe(true);
  });
});

describe('mar, a bay with its waterline', () => {
  const opciones = (orilla?: [number, number][]) => ({ olas: AGUA_MANSA, forma: { geo: cuadro(), y: 0.1, moja: () => true, centro: [200, 200] as [number, number], orilla } });
  it('draws a foam line along the shore when given one', () => {
    expect(mar(opciones([[0, 0], [100, 0]])).grupo.children.length).toBe(mar(opciones()).grupo.children.length + 1);
  });
});

