import { describe, expect, it } from 'vitest';
import { COLONIA, RECORTE, edades, enEdadEscolar, figuras, largos, nacidos, personas } from '../src/lib/colonia-1882';
import { textoDe } from '../src/lib/prensa';
import { LOCALES } from '../src/lib/i18n';
import es from '../src/i18n/es-AR.json';

describe('«La colonia en 1882, en números»', () => {
  it('the parts add up to the whole', () => {
    expect(personas).toBe(COLONIA.hombres + COLONIA.mujeres);
    expect(nacidos.gales + nacidos.colonia + nacidos.otros).toBe(personas);
    expect(edades.reduce((n, e) => n + e.n, 0)).toBe(personas);
    expect(enEdadEscolar).toBe(339);
  });

  it('every number of the report is in the clipping it links to', () => {
    const arts = textoDe('recortes', RECORTE.numero)?.articulos;
    if (!arts) return; // the clipping is not here
    const texto = JSON.stringify(arts.find((a) => `a${a.n}` === RECORTE.es));
    const { animales, casas, nacidos: n, edades: e, escuela, ademas, familias, hombres, mujeres } = COLONIA;
    const { caballos: _suma, ...sueltos } = animales; // 1,177 horses and 726 mares
    for (const v of [familias, hombres, mujeres, personas, ...Object.values(sueltos), ...Object.values(casas), ...Object.values(n).flat(), ...Object.values(e).flat(), ...Object.values(escuela), ...Object.values(ademas)])
      expect(texto, String(v)).toMatch(new RegExp(`(?<![\\d,])${v.toLocaleString('en-US')}(?!\\d|,\\d)`));
  });

  it('every number has its words', () => {
    const w = es.colonia1882 as Record<string, any>;
    for (const g of ['ano', 'casas', 'animales', 'escuela', 'oficios', 'ademas'] as const) expect(Object.keys(w[g]), g).toEqual(Object.keys(COLONIA[g]));
    expect(Object.keys(w.edades)).toEqual(edades.map((x) => x.id));
    expect(LOCALES.length).toBe(7);
  });

  it('figures and bars', () => {
    expect([figuras(791, 10), figuras(3, 10), figuras(0, 10)]).toEqual([79, 1, 0]);
    expect(largos([50, 200])).toEqual([25, 100]);
  });
});
