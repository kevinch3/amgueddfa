/** Checks over whatever src/data/lugares.json holds (never over fixed counts or names). */
import { describe, expect, it } from 'vitest';
import { LUGARES, VISTAS, validar } from '../src/lib/lugares/index';
import { CARGAR } from '../src/lib/lugares/cargar';
import { bajoRecuadro, cajaDibujada, dibujar, proyectar } from '../src/lib/lugares/mapa';

describe('lugares.json', () => {
  it('is valid', () => expect(validar(LUGARES)).toEqual([]));

  it('has a 3D loader for every vista3d, and a vista3d for every loader', () => {
    expect([...VISTAS].sort()).toEqual(Object.keys(CARGAR).sort());
  });

  it('keeps markers in the same frame from touching once nudged', () => {
    for (const zona of ['valle', 'madryn', 'cordillera', 'meseta'] as const) {
    const valle = LUGARES.filter((l) => l.zona === zona).map((l) => {
      const [x, y] = proyectar(zona, l.lon, l.lat);
      const [dx, dy] = l.desplazamiento ?? [0, 0];
      return { s: l.slug, x: x + dx, y: y + dy, r: l.destacado ? 7.5 : 5.3 };
    });
    for (let i = 0; i < valle.length; i++)
      for (let j = i + 1; j < valle.length; j++) {
        const d = Math.hypot(valle[i].x - valle[j].x, valle[i].y - valle[j].y);
        expect(d, `${valle[i].s} / ${valle[j].s}`).toBeGreaterThanOrEqual(Math.max(10, valle[i].r + valle[j].r + 0.5));
      }
    }
  });

  it('says where an approximate position comes from', () => {
    for (const l of LUGARES.filter((l) => l.precision === 'aproximada')) expect(l.fuente_posicion.length, l.slug).toBeGreaterThan(20);
  });

  it('links related places both ways', () => {
    const por = new Map(LUGARES.map((l) => [l.slug, l]));
    for (const l of LUGARES) for (const r of l.relacionado ?? []) expect(por.get(r)?.relacionado ?? [], `${r} → ${l.slug}`).toContain(l.slug);
  });

  it('draws every marker whole inside its own box, and valley markers clear of the insets', () => {
    for (const l of LUGARES) {
      const [x0, y0] = dibujar(l.zona, l.lon, l.lat);
      const [dx, dy] = l.desplazamiento ?? [0, 0];
      const x = x0 + dx, y = y0 + dy, r = l.destacado ? 7.5 : 5.3;
      const c = cajaDibujada(l.zona);
      expect(x - r >= c.x && x + r <= c.x + c.w && y - r >= c.y && y + r <= c.y + c.h, `${l.slug} dentro`).toBe(true);
      if (l.zona === 'valle') expect(bajoRecuadro(x, y, r), `${l.slug} bajo un recuadro`).toBe(false);
    }
  });
});
