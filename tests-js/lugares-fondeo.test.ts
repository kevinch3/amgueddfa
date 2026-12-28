import { describe, expect, it } from 'vitest';
import { fondeo, pasoDelBote } from '../src/lib/lugares/fondeo';

/** The placeholder of the design: about 800 m north-west of a landing at the origin (x = east, z = south). */
const PRUEBA = { fondeo: [-565.7, -565.7] as [number, number], desembarco: [0, 0] as [number, number], y: 0.1 };

describe('fondeo', () => {
  it('measures the distance from the ship to the landing', () => {
    expect(fondeo({ ...PRUEBA, quieto: false }).distancia).toBeCloseTo(800, 0);
  });
  it('labels it as approximate, rounded to 50 m', () => {
    expect(fondeo({ ...PRUEBA, quieto: false }).etiqueta).toBe('≈ 800 m · lugar aproximado');
  });
  it('stands still for who asked for less motion', () => {
    const f = fondeo({ ...PRUEBA, quieto: true }), antes = f.grupo.children.map((o) => [o.position.clone(), o.rotation.y]);
    f.mover(0); const a = f.grupo.children.map((o) => [o.position.clone(), o.rotation.y]);
    f.mover(100); const b = f.grupo.children.map((o) => [o.position.clone(), o.rotation.y]);
    expect(b).toEqual(a);
    expect(a.length).toBe(antes.length);
  });
  it('keeps the whale away from the ship and both boats', () => {
    expect(fondeo({ ...PRUEBA, quieto: false }).evitar()).toHaveLength(3);
  });
});

describe('pasoDelBote', () => {
  const a: [number, number] = [-565.7, -565.7], b: [number, number] = [0, 0];
  it('goes from the ship to the landing', () => {
    expect(pasoDelBote(0, a, b, 1)).toEqual(a);
    const fin = pasoDelBote(1, a, b, 1);
    expect(fin[0]).toBeCloseTo(0, 6); expect(fin[1]).toBeCloseTo(0, 6);
  });
  it('bends to the side it is told, keeping the bluff on the rowers\' left', () => {
    const m = pasoDelBote(0.5, a, b, 1), n = pasoDelBote(0.5, a, b, -1);
    const lado = ([x, z]: [number, number]) => Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]));
    expect(lado(m)).toBe(-lado(n));
    expect(lado(m)).not.toBe(0);
  });
});
