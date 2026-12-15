import { describe, expect, it } from 'vitest';
import { alturaEn, cuadros, curvas, desdeArriba, inside, marco, rng, sur } from '../src/lib/lugares/geo';
import type { Cementerio } from '../src/lib/lugares/tipos';

const cerca = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('marco', () => {
  it('turns East/North metres into the local frame of the given axis', () => {
    const este = marco(0);
    expect(este([10, 0])).toEqual([10, 0]); // the axis points East: x = E
    const [x, z] = este([0, 10]);
    cerca(x, 0); cerca(z, -10); // North is 90° to the left of an East axis
    const norte = marco(90);
    const [x2, z2] = norte([0, 10]);
    cerca(x2, 10); cerca(z2, 0);
  });

  it('adds the offset', () => {
    expect(marco(0, [5, -2])([1, 0])).toEqual([6, -2]);
  });
});

describe('sur', () => {
  it('gives South in the local frame of marco(eje)', () => {
    const [x, z] = sur(0); cerca(x, 0); cerca(z, 1); // an East axis: South is +z
    const [x2, z2] = sur(90); cerca(x2, -1); cerca(z2, 0); // a North axis: South is −x
    const [e, n] = [0, -1], m = marco(37)([e, n]), s = sur(37); // agrees with marco for a point due South
    cerca(m[0], s[0]); cerca(m[1], s[1]);
  });
});

describe('desdeArriba', () => {
  it('looks down at the target from the given height', () => {
    const t = desdeArriba([10, 5], 200, [0, 1]);
    expect(t.target).toEqual({ x: 10, y: 0, z: 5 });
    cerca(t.pos.y, 200);
  });

  it('leans clearly towards the side that goes at the bottom of the screen', () => {
    const { pos } = desdeArriba([10, 5], 200, [0, 1]);
    cerca(pos.x, 10);
    expect(pos.z - 5).toBeGreaterThan(200 * 0.04); // a hair off vertical does not fix the screen's turn
    expect(pos.z - 5).toBeLessThan(200 * 0.08);
  });

  it('only uses the direction of abajo, not its length', () => {
    const a = desdeArriba([0, 0], 100, [3, 4]).pos, b = desdeArriba([0, 0], 100, [0.3, 0.4]).pos;
    cerca(a.x, b.x); cerca(a.z, b.z);
    cerca(a.x / a.z, 3 / 4);
  });
});

describe('inside', () => {
  const cuadrado: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  it('tells points inside from points outside', () => {
    expect(inside([5, 5], cuadrado)).toBe(true);
    expect(inside([11, 5], cuadrado)).toBe(false);
    expect(inside([5, -1], cuadrado)).toBe(false);
  });
});

describe('rng', () => {
  it('repeats with the same seed and stays in [0, 1)', () => {
    const a = rng(7), b = rng(7);
    const xs = Array.from({ length: 50 }, () => a());
    expect(xs).toEqual(Array.from({ length: 50 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });
});

describe('cuadros', () => {
  const base: Cementerio = {
    poligono: [[0, 0], [20, 0], [20, 10], [0, 10]], celda: 5, filas: 'AB', x1: 20, z0: 0, ncol: 4, nrow: 2,
    grilla: 'provisoria', rotulo: 3, semilla: 1, densidad: () => 0, maxTumbas: 1,
  };

  it('numbers columns from x1 backwards and letters rows from z0', () => {
    const qs = cuadros(base);
    expect(qs.map((q) => q.id)).toEqual(['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4']);
    const a1 = qs[0];
    expect([a1.x0, a1.z0, a1.cx, a1.cz]).toEqual([15, 0, 17.5, 2.5]);
  });

  it('keeps only squares whose centre is inside the outline', () => {
    const triangulo: Cementerio = { ...base, poligono: [[0, 0], [20, 0], [0, 10]] };
    const qs = cuadros(triangulo);
    expect(qs.every((q) => inside([q.cx, q.cz], triangulo.poligono))).toBe(true);
    expect(qs.length).toBeLessThan(8);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
  });
});

describe('alturaEn', () => {
  // 3 × 3 grid, 100 m apart, rows north → south, columns west → east; the centre is (E 0, N 0)
  const t = { lado: 200, paso: 100, alturas: [[0, 10, 20], [30, 40, 50], [60, 70, 80]] };
  it('reads the grid nodes', () => {
    expect(alturaEn(t, 0, 0)).toBe(40);
    expect(alturaEn(t, -100, 100)).toBe(0); // north-west corner
    expect(alturaEn(t, 100, -100)).toBe(80); // south-east corner
  });
  it('interpolates between nodes', () => {
    expect(alturaEn(t, 50, 0)).toBe(45);
    expect(alturaEn(t, 0, -50)).toBe(55);
  });
  it('holds the edge value outside the grid', () => {
    expect(alturaEn(t, 500, 0)).toBe(50);
    expect(alturaEn(t, 0, 500)).toBe(10);
  });
});

describe('curvas', () => {
  // west column at 0 m, east column at 10 m: the 5 m contour runs north–south through E 0
  const t = { lado: 100, paso: 100, alturas: [[0, 10], [0, 10]] };
  it('crosses a cell where the level lies between its corners', () => {
    const s = curvas(t, 5);
    expect(s).toHaveLength(1);
    const [[e1, n1], [e2, n2]] = s[0];
    expect([e1, e2]).toEqual([0, 0]);
    expect([n1, n2].sort((a, b) => a - b)).toEqual([-50, 50]);
  });
  it('gives nothing for a level outside the grid heights', () => {
    expect(curvas(t, 20)).toEqual([]);
  });
});
