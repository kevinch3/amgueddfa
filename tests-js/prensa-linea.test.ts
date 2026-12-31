import { describe, expect, it } from 'vitest';
import { HITOS, TITULOS_CON_EPOCAS, epocasDe, linea, tira, tramoTexto, tramos, type Nota } from '../src/lib/prensa-linea';
import { COLECCIONES } from '../src/lib/colecciones';
import es from '../src/i18n/es-AR.json';

describe('press timeline', () => {
  it('joins consecutive years', () => {
    expect(tramos([1969, 1946, 1947, 1946])).toEqual([[1946, 1947], [1969, 1969]]);
    expect(tramos([])).toEqual([]);
  });

  it('the strip of the front page starts at the first year held, a column per year up to today', () => {
    const s = tira([1859, 1858, 1862, 1858], 1905)!;
    expect([s.desde, s.hasta, s.columnas]).toEqual([1858, 1862, 48]);
    expect(s.tramos).toEqual([{ col: 1, fin: 3, anos: '1858–1859' }, { col: 5, fin: 6, anos: '1862' }]);
    expect(s.decadas).toEqual([{ col: 3, ano: 1860 }, { col: 23, ano: 1880 }]); // 1900 has no room for its label
    expect(tira([], 2026)).toBeNull();
    expect([tramoTexto([1913, 1919]), tramoTexto([1914, 1914])]).toEqual(['1913–1919', '1914']);
  });

  it('a paper of many years has a bar per year over the years it came out', () => {
    const l = linea(['1946-05-25', '1946-06-01', '1972-07-09'], { epocas: [{ desde: '1946', hasta: '1948' }, { desde: '1949', hasta: '1968', dudoso: true }, { desde: '1969', hasta: null }], hitos: [] }, 2026, [{ ano: 1865, id: 'x' }, { ano: 1955, id: 'y' }])!;
    expect([l.unidad, l.desde, l.hasta, l.columnas]).toEqual(['ano', 1946, 2026, 81]);
    expect(l.barras.map((b) => [b.col, b.ano, b.n])).toEqual([[1, 1946, 2], [27, 1972, 1]]);
    expect(l.bandas).toEqual([{ col: 1, fin: 3, dudoso: false }, { col: 4, fin: 23, dudoso: true }, { col: 24, fin: 81, dudoso: false }]);
    expect(l.hitos.map((h) => h.id)).toEqual(['y']); // a mark outside the paper's years is left out
  });

  it('a paper of a few years is drawn by month', () => {
    const l = linea(['1914-05-02', '1914-05-09', '1915-01-02'], { epocas: [{ desde: '1914-05', hasta: '1915-01' }], hitos: [] }, 2026, [])!;
    expect([l.unidad, l.columnas]).toEqual(['mes', 24]);
    expect(l.barras.map((b) => [b.col, b.ano, b.mes, b.n])).toEqual([[5, 1914, 5, 2], [13, 1915, 1, 1]]);
    expect(l.bandas).toEqual([{ col: 5, fin: 13, dudoso: false }]);
    expect(l.marcas.map((m) => [m.ano, m.mes])).toEqual([[1914, 1], [1914, 4], [1914, 7], [1914, 10], [1915, 1], [1915, 4], [1915, 7], [1915, 10]]);
  });

  it('a period in doubt can cut the line of a paper, and keeps the years around it', () => {
    const nota = { id: 'x', fuentes: [] };
    const l = linea(['1913-01-03'], { epocas: [{ desde: '1891', hasta: '1894-05' }, { desde: '1894-06', hasta: '1896-09', dudoso: true, nota }, { desde: '1896-10', hasta: null }], hitos: [] }, 2026, [])!;
    expect(l.bandas).toEqual([{ col: 1, fin: 4, dudoso: false }, { col: 4, fin: 6, dudoso: true }, { col: 6, fin: 136, dudoso: false }]);
    expect(l.notas).toEqual([nota]);
  });

  it("a mark of every line leads to its page, with no note; a paper's own mark has its note under its line", () => {
    const nota = { id: 'p', fuentes: [{ titulo: 'T', fecha: '1902-03-07', url: 'recortes/1902-03-07/' }] };
    const marca = { ano: 1902, id: 'p', url: 'p/' };
    const l = linea(['1901-01-01', '1903-01-01'], { epocas: [], hitos: [] }, 2026, [marca])!;
    expect(l.notas).toEqual([]);
    expect(l.hitos[0].url).toBe('p/');
    expect(linea(['1901-01-01', '1903-01-01'], { epocas: [], hitos: [{ ...marca, nota }] }, 2026, [])!.notas).toEqual([nota]);
  });

  it('only the fullest bar of a run carries its number, and one issue still shows', () => {
    const l = linea([...Array(3).fill('1972-01-01'), ...Array(5).fill('1973-01-01'), '1982-01-01'], { epocas: [], hitos: [] }, 2026, [])!;
    expect(l.barras.map((b) => b.rotulo)).toEqual([false, true, true]);
    expect(l.barras[2].alto).toBeGreaterThanOrEqual(8);
    expect(linea([], { epocas: [], hitos: [] }, 2026)).toBeNull();
  });

  it('the hand-kept file names press collections, ordered periods and marks with a text', () => {
    const textos = es.prensa.linea.hitos as Record<string, string>;
    const notas = es.prensa.linea.notas as Record<string, string>;
    const nota = (n: Nota, id: string) => {
      expect(notas[n.id], id).toBeTruthy();
      expect(n.fuentes.length, id).toBeGreaterThan(0);
      // always one of the museum's own pages, given to url(); that page names its own source
      for (const f of n.fuentes) { expect(f.titulo).toBeTruthy(); expect(f.fecha).toMatch(/^\d{4}(-\d\d-\d\d)?$/); expect(f.url).toMatch(/^[a-z0-9-]+\/([\w-]+\/)?$/); }
    };
    for (const h of HITOS) { expect(textos[h.id], h.id).toBeTruthy(); if (h.url) expect(h.url, h.id).toMatch(/^[a-z0-9-]+\/$/); expect(h.nota, h.id).toBeUndefined(); }
    for (const id of TITULOS_CON_EPOCAS) {
      expect(COLECCIONES.find((c) => c.id === id)?.grupo, id).toBe('prensa');
      const { epocas, hitos } = epocasDe(id);
      for (const h of hitos) { expect(textos[h.id], h.id).toBeTruthy(); if (h.nota) nota(h.nota, h.id); }
      for (const [i, e] of epocas.entries()) {
        expect(e.desde).toMatch(/^\d{4}(-\d\d)?$/);
        if (e.hasta) expect(e.hasta >= e.desde, id).toBe(true);
        if (e.nota) nota(e.nota, id);
        if (i) expect(epocas[i - 1].hasta! < e.desde, id).toBe(true);
      }
    }
  });
});
