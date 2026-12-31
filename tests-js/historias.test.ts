import { describe, expect, it } from 'vitest';
import catalogo from '../src/data/catalog.json';
import { setItems } from '../src/lib/catalog';
import { RECORTE } from '../src/lib/colonia-1882';
import { EN_PORTADA, HISTORIAS, enPortada, hayLista, historias, type Historia } from '../src/lib/historias';
import { t } from '../src/lib/i18n';
import type { Item } from '../src/lib/types';

const relato = (id: string): Historia => ({ id, url: `${id}/`, titulo: 'prensa.titulo', texto: 'prensa.lema' });
const varios = (n: number) => Array.from({ length: n }, (_, k) => relato(`r${k + 1}`));

describe('the stories of the press', () => {
  it('up to three are all on the front page, and there is no page of their own', () => {
    for (const n of [0, 1, EN_PORTADA]) {
      expect(enPortada(varios(n))).toHaveLength(n);
      expect(hayLista(varios(n)), String(n)).toBe(false);
    }
  });

  it('from the fourth on, the front page keeps the first three and the rest wait in the list', () => {
    for (const n of [4, 30]) {
      expect(enPortada(varios(n)).map((h) => h.id)).toEqual(['r1', 'r2', 'r3']);
      expect(hayLista(varios(n)), String(n)).toBe(true);
    }
  });

  it('every story of the file leads to one of our own pages and has its words, with every number filled in', () => {
    expect(new Set(HISTORIAS.map((h) => h.id)).size).toBe(HISTORIAS.length);
    for (const h of HISTORIAS) expect(h.url, h.id).toMatch(/^[a-z0-9-]+\/([\w-]+\/)?$/);
    for (const h of historias()) {
      expect(t(h.titulo), h.id).toBeTruthy(); // t() throws on a missing key
      expect(t(h.texto, h.vars), h.id).not.toMatch(/[{}]|NaN|Infinity/);
    }
  });

  it('the letters, 1882 and the plebiscite are told from the press, whatever else is added', () => {
    const lista = historias();
    expect(lista.map((h) => h.id)).toEqual(expect.arrayContaining(['cartas', 'colonia-1882', 'plebiscito-1902']));
    const de = (id: string) => lista.find((h) => h.id === id)!;
    expect(['cartas', 'colonia-1882', 'plebiscito-1902'].map((id) => de(id).url)).toEqual(['prensa/cartas/', 'prensa/colonia-1882/', 'plebiscito-1902/']);
    expect(de('plebiscito-1902').solo_castellano).toBe(true); // the page is in Spanish only (#312)
    const { total, desde, hasta } = de('cartas').vars!;
    expect(total).toBeGreaterThan(0);
    expect(desde).toBeLessThanOrEqual(hasta);
  });

  it('a story is told only while the clipping it is drawn from is public', () => {
    const recorte = { id: 'x', coleccion: 'recortes', tipo: 'prensa', numero: RECORTE.numero, visibilidad: 'publico', restricted: false, fecha: { year: 1883 } } as Item;
    const cuenta = (lista: Item[]) => { setItems(lista); return historias().some((h) => h.id === 'colonia-1882'); };
    try {
      expect(cuenta([recorte])).toBe(true);
      expect(cuenta([{ ...recorte, visibilidad: 'solo_ficha' }])).toBe(false);
      expect(cuenta([])).toBe(false);
    } finally {
      setItems(catalogo as unknown as Item[]);
    }
  });
});
