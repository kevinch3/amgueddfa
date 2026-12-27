import { describe, expect, it } from 'vitest';
import { ESPECIES, POR_ZONA } from '../src/lib/lugares/aves';
import { Mascara } from '../src/lib/lugares/entorno';

describe('Mascara: where nothing is planted', () => {
  it('marks a triangle, inside and edges, and leaves the rest free', () => {
    const m = new Mascara(20); m.triangulo([-5, -5], [5, -5], [0, 8]);
    expect(m.libre(0, 0)).toBe(false); expect(m.libre(-5, -5)).toBe(false); expect(m.libre(9, 9)).toBe(true); expect(m.libre(-5, 6)).toBe(true);
  });
  it('keeps the asked distance from a wall and the width of a road', () => {
    const m = new Mascara(20); m.tramo(-15, 0, 15, 0, 3);
    expect(m.libre(0, 2.5)).toBe(false); expect(m.libre(0, 4.5)).toBe(true); expect(m.libre(0, 4.5, 2)).toBe(false);
  });
  it('has nothing beyond its edge', () => {
    expect(new Mascara(10).libre(10.5, 0)).toBe(false);
  });
  it('takes a triangle that is a line, or far away, without hanging', () => {
    const m = new Mascara(5); m.triangulo([0, 0], [1, 1], [2, 2]); m.triangulo([-900, -900], [900, -900], [0, 900]);
    expect(m.libre(4, 4)).toBe(false);
  });
});

describe('birds', () => {
  it('every zone flies species that exist, and no condor outside the mountains', () => {
    for (const [zona, lista] of Object.entries(POR_ZONA)) {
      expect(lista.length).toBeGreaterThan(2);
      for (const e of lista) expect(ESPECIES[e], `${zona}: ${e}`).toBeDefined();
      expect(lista.includes('cóndor')).toBe(zona === 'cordillera');
    }
  });
});
