import { describe, expect, it } from 'vitest';
import { marco } from '../src/lib/lugares/geo';
import { ALTA_MAR, alturaDelAgua, mecer } from '../src/lib/lugares/olas';
import { azimutDe, haciaElSol, solDeFrente, solEn } from '../src/lib/lugares/sol';

describe('solEn', () => {
  it('puts the midday sun of Chubut to the north, high in December and low in June', () => {
    for (const dia of [355, 172, 80]) expect(Math.abs(((solEn(dia, 12).azimut + 180) % 360) - 180)).toBeLessThan(0.01);
    expect(solEn(355, 12).altura).toBeCloseTo(70.1, 0);
    expect(solEn(172, 12).altura).toBeCloseTo(23.3, 0);
  });
  it('rises in the east and sets in the west', () => {
    const m = solEn(80, 8), t = solEn(80, 16);
    expect(m.azimut).toBeGreaterThan(40); expect(m.azimut).toBeLessThan(90);
    expect(t.azimut).toBeCloseTo(360 - m.azimut, 5);
    expect(solEn(355, 1).altura).toBeLessThan(0);
  });
  it('lights the front of a place, from one side, in daylight', () => {
    for (const hacia of [0, 45, 90, 270, 315]) {
      const s = solDeFrente(hacia), d = Math.abs(((s.azimut - hacia + 540) % 360) - 180);
      expect(d, String(hacia)).toBeGreaterThan(15); expect(d, String(hacia)).toBeLessThan(75); expect(s.altura).toBeGreaterThan(15);
    }
    expect(solDeFrente(180).altura).toBeGreaterThan(10);
  });
  it('reads back the azimuth of a direction of the scene', () => {
    for (const eje of [0, 48, -120]) for (const a of [10, 95, 200, 300]) { const [x, , z] = haciaElSol({ azimut: a, altura: 0 }, eje); expect(azimutDe(x, z, eje)).toBeCloseTo(a, 6); }
  });
});

describe('haciaElSol', () => {
  it('turns with the frame of the scene as marco does', () => {
    for (const eje of [0, 48, -75.7, 224.2]) {
      const [x, y, z] = haciaElSol({ azimut: 0, altura: 0 }, eje), [mx, mz] = marco(eje)([0, 1]);
      expect(x).toBeCloseTo(mx, 6); expect(z).toBeCloseTo(mz, 6); expect(y).toBeCloseTo(0, 6);
    }
  });
  it('is a unit direction, straight up at the zenith', () => {
    expect(Math.hypot(...haciaElSol({ azimut: 123, altura: 37 }, 20))).toBeCloseTo(1, 9);
    expect(haciaElSol({ azimut: 200, altura: 90 })[1]).toBeCloseTo(1, 9);
  });
});

describe('mecer', () => {
  it('keeps the ship near the water, moving, and never tips it over', () => {
    const v = Array.from({ length: 400 }, (_, i) => mecer(ALTA_MAR, 42.6, 7.8, i / 4));
    for (const m of v) { expect(Math.abs(m.alza)).toBeLessThan(0.6); expect(Math.abs(m.cabeceo)).toBeLessThan(0.05); expect(Math.abs(m.balanceo)).toBeLessThan(0.12); }
    expect(new Set(v.map((m) => m.cabeceo.toFixed(3))).size).toBeGreaterThan(10);
  });
  it('lifts the bow when the crest is under it', () => {
    const olas = [{ hacia: [1, 0] as [number, number], largo: 80, alto: 1 }];
    expect(alturaDelAgua(olas, 20, 0, 0)).toBeCloseTo(0.5, 6);
    expect(mecer(olas, 40, 8, 0).cabeceo).toBeGreaterThan(0);
  });
});
