import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { conjuntoDe, desdeArriba } from '../src/lib/lugares/geo';
import { VISTAS } from '../src/lib/lugares/tipos';

describe('the three views of a place', () => {
  it('are Frente, Conjunto and Planta, in that order', () => {
    expect(Object.entries(VISTAS)).toEqual([['frente', 'Frente'], ['conjunto', 'Conjunto'], ['planta', 'Planta']]);
  });

  it('every place gives a front and a plan, at most an overview besides, and names none of them', () => {
    const dir = path.join(__dirname, '../src/lib/lugares/sitios');
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8'), i = src.lastIndexOf('vistas: {'), j = src.indexOf('\n    },', i);
      expect(i, f).toBeGreaterThan(0);
      const claves = [...src.slice(i, j).matchAll(/^\s{6}(\w+):/gm)].map((m) => m[1]);
      expect(['frente,conjunto,planta', 'frente,planta'], f).toContain(claves.join());
      expect(src, f).not.toMatch(/vistaInicial|sinVista/);
    }
  });
});

describe('conjuntoDe', () => {
  const planta = desdeArriba([40, -30], 100, [0, 1]);
  it('looks at what the front view looks at, from above and to one side, on the front view\'s side', () => {
    const c = conjuntoDe({ target: { x: 10, y: 3, z: -5 }, pos: { x: 10, y: 4, z: 40 } }, planta);
    expect(c.target).toEqual({ x: 10, y: 2, z: -5 });
    expect(c.pos.y).toBeCloseTo(30, 6); // as far as the plan is high
    expect(Math.hypot(c.pos.x - 10, c.pos.z + 5)).toBeCloseTo(50, 6);
    expect(c.pos.z).toBeGreaterThan(-5); // still on the side the front is seen from
    expect(Math.abs(c.pos.x - 10)).toBeGreaterThan(20); // and turned, so two faces show
  });
  it('still gives a view when the front camera stands right over its target', () => {
    const c = conjuntoDe({ target: { x: 10, y: 0, z: -5 }, pos: { x: 10, y: 50, z: -5 } }, planta);
    expect(Math.hypot(c.pos.x - 10, c.pos.z + 5)).toBeCloseTo(50, 6);
  });
});
