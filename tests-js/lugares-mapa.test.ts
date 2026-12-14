import { describe, expect, it } from 'vitest';
import { validar, type Lugar } from '../src/lib/lugares/index';
import { MARCOS, cajaDibujada, dibujar, proyectar, type Zona } from '../src/lib/lugares/mapa';
import { filtrar } from '../src/lib/lugares/hub';

describe('proyectar', () => {
  it('puts the frame corners at the frame edges', () => {
    const m = MARCOS.valle;
    const [x0, y0] = proyectar('valle', m.lon0, m.lat0);
    expect(x0).toBeCloseTo(m.x, 6);
    expect(y0).toBeCloseTo(m.y, 6);
    const [x1] = proyectar('valle', m.lon1, m.lat0);
    expect(x1).toBeCloseTo(m.x + m.ancho, 6);
  });

  it('keeps distance ratios (x shrinks by cos lat)', () => {
    const [x1, y1] = proyectar('valle', -65.5, -43.2);
    const [x2] = proyectar('valle', -65.4, -43.2);
    const [, y3] = proyectar('valle', -65.5, -43.3);
    const medio = (MARCOS.valle.lat0 + MARCOS.valle.lat1) / 2;
    expect((x2 - x1) / (y3 - y1)).toBeCloseTo(Math.cos((Math.abs(medio) * Math.PI) / 180), 6);
  });

  it('never overlaps two inset boxes', () => {
    const cajas = (['madryn', 'cordillera', 'meseta'] as Zona[]).map((z) => {
      const m = MARCOS[z];
      const [, y1] = proyectar(z, m.lon0, m.lat1);
      return { z, x0: m.x, x1: m.x + m.ancho, y0: m.y, y1 };
    });
    for (let i = 0; i < cajas.length; i++)
      for (let j = i + 1; j < cajas.length; j++) {
        const a = cajas[i], b = cajas[j];
        const separadas = a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;
        expect(separadas, `${a.z}/${b.z}`).toBe(true);
      }
  });
});

describe('validar', () => {
  const ok: Lugar = {
    slug: 'a', nombre: 'A', donde: 'Gaiman', tipo: 'capilla', destacado: false,
    lat: -43.29, lon: -65.49, precision: 'osm', fuente_posicion: 'n1', zona: 'valle',
    resumen: 'x', fuentes: [{ texto: 'OSM', url: 'https://www.openstreetmap.org/node/1' }],
  };
  it('accepts a valid place', () => expect(validar([ok])).toEqual([]));
  it('rejects duplicate slugs', () => expect(validar([ok, ok]).join()).toMatch(/slug/));
  it('rejects a position outside its zone', () => expect(validar([{ ...ok, zona: 'madryn' }]).join()).toMatch(/fuera/));
  it('rejects a bad tipo', () => expect(validar([{ ...ok, tipo: 'templo' as Lugar['tipo'] }]).join()).toMatch(/tipo/));
  it('rejects a source without URL', () => expect(validar([{ ...ok, fuentes: [{ texto: 'x', url: '' }] }]).join()).toMatch(/url/));
  it('rejects a relacionado to an unknown slug', () => expect(validar([{ ...ok, relacionado: ['zz'] }]).join()).toMatch(/relacionado/));
});

describe('filtrar', () => {
  const items = [
    { tipo: 'capilla', destacado: true },
    { tipo: 'cementerio', destacado: false },
    { tipo: 'sitio', destacado: false },
  ];
  it("shows everything for 'todos'", () => expect(filtrar(items, 'todos')).toEqual([true, true, true]));
  it('shows one type', () => expect(filtrar(items, 'capilla')).toEqual([true, false, false]));
  it('shows the highlighted places', () => expect(filtrar(items, 'destacado')).toEqual([true, false, false]));
  it('shows everything for an unknown filter', () => expect(filtrar(items, 'xx')).toEqual([true, true, true]));
});

describe('validar: insets', () => {
  const base: Lugar = {
    slug: 'a', nombre: 'A', donde: 'x', tipo: 'capilla', destacado: false,
    lat: -43.29, lon: -65.49, precision: 'osm', fuente_posicion: 'n1', zona: 'valle',
    resumen: 'x', fuentes: [{ texto: 'OSM', url: 'https://www.openstreetmap.org/node/1' }],
  };
  it('rejects a valley place that would be drawn under an inset box', () =>
    expect(validar([{ ...base, lon: -65.9, lat: -43.12 }]).join()).toMatch(/recuadro/));
});

describe('dibujar', () => {
  it('draws insets below their title, inside their drawn box', () => {
    for (const z of ['madryn', 'cordillera', 'meseta'] as Zona[]) {
      const m = MARCOS[z], c = cajaDibujada(z);
      const [x, y] = dibujar(z, (m.lon0 + m.lon1) / 2, (m.lat0 + m.lat1) / 2);
      expect(x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h, z).toBe(true);
    }
  });
});
