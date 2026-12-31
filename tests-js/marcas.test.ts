import { describe, expect, it } from 'vitest';
import { marcar, trozos, type Lado, type Texto } from '../src/lib/marcas';
import { conPalabra, conParametro, palabraDe } from '../src/lib/palabra';
import { enlaceHallazgo } from '../src/lib/prensa-search';

describe('the word searched, in the address', () => {
  it('goes before the anchor and beside the language', () => {
    expect(conPalabra('/prensa/y-drafod/1913-11-28/#a2', 'Pugh')).toBe('/prensa/y-drafod/1913-11-28/?q=Pugh#a2');
    expect(conPalabra('/prensa/y-drafod/1913-11-28/?l=cy#p3', 'Pugh')).toBe('/prensa/y-drafod/1913-11-28/?l=cy&q=Pugh#p3');
    expect(conPalabra('/buscar/?q=a&en=prensa', 'Pugh')).toBe('/buscar/?q=Pugh&en=prensa');
  });
  it('goes with a result to its article, or to the page image of an automatic text', () => {
    expect(enlaceHallazgo('/prensa/y-drafod/1913-11-28/', 'Pugh', { n: 2, p: 3 })).toBe('/prensa/y-drafod/1913-11-28/?q=Pugh#a2');
    expect(enlaceHallazgo('/prensa/y-drafod/1913-11-28/?l=cy', 'Pugh', { n: 2, p: 3 })).toBe('/prensa/y-drafod/1913-11-28/?l=cy&q=Pugh#a2');
    expect(enlaceHallazgo('/prensa/y-drafod/1913-11-28/', 'Pugh', { n: 2, p: 3, auto: true })).toBe('/prensa/y-drafod/1913-11-28/?q=Pugh#p3');
  });
  it('goes away when blank, leaving no trace', () => {
    expect(conPalabra('/prensa/y-drafod/?q=Pugh', ' ')).toBe('/prensa/y-drafod/');
    expect(conPalabra('/prensa/y-drafod/1913-11-28/?l=cy&q=Pugh#a2', '')).toBe('/prensa/y-drafod/1913-11-28/?l=cy#a2');
  });
  it('the order of the letters goes the same way, and leaves the anchor', () => {
    expect(conParametro('/prensa/cartas/#jones-1866', 'orden', 'ano')).toBe('/prensa/cartas/?orden=ano#jones-1866');
    expect(conParametro('/prensa/cartas/?orden=ano#jones-1866', 'orden', '')).toBe('/prensa/cartas/#jones-1866');
  });
  it('comes back as it was typed, whatever it holds', () => {
    for (const q of ['Glyndŵr', 'a&b=c#d?e', '<img src=x onerror=alert(1)>', '100% «sí»']) {
      const href = conPalabra('/prensa/y-drafod/#a1', q);
      expect(href).not.toMatch(/[<>]/);
      expect(href.endsWith('#a1'), href).toBe(true);
      expect(palabraDe(new URL(href, 'https://x.org').search)).toBe(q);
    }
    expect(palabraDe('')).toBe('');
  });
});

describe('what is marked in an article', () => {
  const de = (lado: Lado, ...textos: string[]): Texto[] => textos.map((texto) => ({ texto, lado, lang: 'cy' }));
  const es = (...textos: string[]): Texto[] => textos.map((texto) => ({ texto, lado: 'ambos', lang: 'es' }));
  const llega = (textos: Texto[], q: string) => marcar(textos, q).textos.flatMap(({ i, rangos, ir }) => (ir === undefined ? [] : [[i, textos[i].texto.slice(...rangos[ir])]]));
  const ver = (textos: Texto[], q: string) => marcar(textos, q).textos.map(({ i, rangos }) => [i, ...rangos.map(([a, b]) => textos[i].texto.slice(a, b))]);

  it('every occurrence, whatever its accents and case', () => {
    expect(ver(de('ambos', 'Nada.', 'PUGH y la señora Púgh.', 'pugh'), 'Pugh')).toEqual([[1, 'PUGH', 'Púgh'], [2, 'pugh']]);
  });
  it('only where every word is, as the search answers', () => {
    expect(ver(de('ambos', 'Juan Pugh', 'Juan solo'), 'juan pugh')).toEqual([[0, 'Juan', 'Pugh']]);
  });
  it('names the Welsh forms that are not the word typed, once each', () => {
    expect(marcar(de('ambos', 'y Gadair, y gadair, ei chadair', 'Cadair'), 'cadair').formas).toEqual(['Gadair', 'chadair']);
    expect(marcar(de('ambos', 'Cadair'), 'cadair').formas).toEqual([]);
  });
  it('says when only one of the two languages has it', () => {
    expect(marcar([...de('traduccion', 'el sillón'), ...de('original', 'y gadair')], 'cadair').solo).toBe('original');
    expect(marcar([...de('traduccion', 'el sillón'), ...de('original', 'y gadair')], 'sillon').solo).toBe('traduccion');
    expect(marcar([...de('traduccion', 'Pugh'), ...de('original', 'Pugh')], 'pugh').solo).toBeNull();
    expect(marcar(de('ambos', 'Pugh'), 'pugh').solo).toBeNull();
  });
  it('nothing for a word that is not there, or no word at all', () => {
    for (const q of ['zzz', '', ' ', 'a', '<>']) expect(marcar(de('ambos', 'Un texto a secas'), q)).toEqual({ textos: [], formas: [], parecidas: [], solo: null });
  });
  it('in Spanish, only the word as typed when the article has it: no Welsh form of it', () => {
    const casos: [string, string, string][] = [['gente', 'El presidente y la gente', 'gente'], ['gales', 'Especiales de Gales', 'Gales'], ['boda', 'La moda de la boda', 'boda']];
    for (const [q, texto, tal] of casos) {
      const textos = es(texto.replace(tal, 'nada'), texto);
      expect(ver(textos, q), q).toEqual([[1, tal]]);
      expect(llega(textos, q), q).toEqual([[1, tal]]);
      expect(marcar(textos, q), q).toMatchObject({ formas: [], parecidas: [] });
    }
  });
  it('without the word as typed, marks what the search found and does not call it Welsh', () => {
    expect(ver(es('Tarifas especiales'), 'gales')).toEqual([[0, 'ales']]);
    expect(marcar(es('Tarifas especiales', 'Horas habituales'), 'gales')).toMatchObject({ formas: [], parecidas: ['especiales', 'habituales'] });
    expect(marcar(es('ULTIMA MODA'), 'boda')).toMatchObject({ formas: [], parecidas: ['MODA'] });
    expect(llega(es('ULTIMA MODA'), 'boda')).toEqual([[0, 'MODA']]);
  });
  it('goes to the word as typed before a Welsh form, and to a form before another word', () => {
    expect(llega(de('ambos', 'y Gadair', 'y Gadair, neu Cadair'), 'cadair')).toEqual([[1, 'Cadair']]);
    expect(ver(de('ambos', 'y Gadair', 'y Gadair, neu Cadair'), 'cadair')).toEqual([[0, 'Gadair'], [1, 'Gadair', 'Cadair']]);
    expect(llega([...es('especiales'), ...de('ambos', 'i Ales')], 'gales')).toEqual([[1, 'Ales']]);
    expect(marcar([...es('especiales'), ...de('ambos', 'i Ales')], 'gales')).toMatchObject({ formas: ['Ales'], parecidas: [] });
  });
  it('goes to a word that starts with the one typed before one that only has it inside', () => {
    expect(llega(es('El precio vigente', 'Mucha gente'), 'gente')).toEqual([[1, 'gente']]);
    expect(llega(es('El precio vigente'), 'gente')).toEqual([[0, 'gente']]);
    expect(ver(es('El precio vigente', 'Mucha gente'), 'gente')).toEqual([[0, 'gente'], [1, 'gente']]);
    // The better mark is in a paragraph without every word: it still goes to one that has them all.
    expect(llega([...es('vigente en la boda'), ...de('ambos', 'gente, foda')], 'gente boda')).toHaveLength(1);
  });
  it('with several words, always goes somewhere when the search answered', () => {
    expect(llega(es('gente de moda', 'presidente en la boda'), 'gente boda').length).toBeGreaterThan(0);
    expect(ver(es('gente de moda', 'gente en la boda'), 'gente boda')).toEqual([[1, 'gente', 'boda']]);
  });
});

describe('marks over text in several pieces (words in italics)', () => {
  const cortar = (partes: string[], rangos: [number, number][]) => trozos(partes.map((p) => p.length), rangos).map((x) => [x.nodo, partes[x.nodo].slice(x.desde, x.hasta)]);
  it('cuts a mark where the pieces change', () => {
    expect(cortar(['El ', 'Mimosa', ' llegó'], [[3, 9]])).toEqual([[1, 'Mimosa']]);
    expect(cortar(['El Mim', 'osa', ' llegó'], [[3, 9], [10, 12]])).toEqual([[0, 'Mim'], [1, 'osa'], [2, 'll']]);
  });
  it('leaves an empty piece alone', () => expect(cortar(['', 'Pugh'], [[0, 4]])).toEqual([[1, 'Pugh']]));
});
