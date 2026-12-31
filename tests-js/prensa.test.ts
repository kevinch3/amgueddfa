import { beforeEach, describe, expect, it } from 'vitest';
import { allItems, items, numeros, setItems } from '../src/lib/catalog';
import { COLECCIONES } from '../src/lib/colecciones';
import { isDeep } from '../src/lib/pagina-unica';
import { url } from '../src/lib/paths';
import { anosDe, articulosDeEdicion, comienzo, conEisteddfod, cuantas, diaDe, enIdioma, iguales, piezas, tituloDe, fechaCorta, fechaIso, fechaLarga, legibles, mesNombre, paginasPendientes, parDe, parseNumero, resumenClaves, sinMarcas, tramos, porDecada, porMes, prensaAbierta, sinTitulo, titular, titulares, vecinos } from '../src/lib/prensa';
import { claveDe, cuantosNumeros } from '../src/lib/prensa-rotulos';
import { cuerpoHtml, titulosHtml } from '../src/lib/prensa-html';
import { articulo } from '../src/lib/prensa-search-data';
import { edicionesNombradas } from '../src/lib/prensa-ediciones';
import type { Item } from '../src/lib/types';
import es from '../src/i18n/es-AR.json';

function issue(numero: string, over: Partial<Item> = {}): Item {
  const [y, m, d] = numero.split('-').map(Number);
  return {
    id: `id${numero}`, coleccion: 'y-drafod', tipo: 'prensa', title: `Y Drafod ${numero}`, formato: 'image', src_path: 'x', alt_paths: [],
    source_url: 'https://newspapers.library.wales/view/1', source_label: 'Papurau Newydd Cymru', retrieved: '2026-11-19', note_public: '',
    restricted: false, visibilidad: 'publico', pages: 2, thumb: 't.webp', page_paths: ['p01.webp', 'p02.webp'], text_excerpt: null, table: null,
    fecha: { year: y, inferred: false, undated: false, month: m, day: d }, numero, ...over,
  };
}
const doc: Item = { ...issue('1990-01-01'), id: 'doc', coleccion: 'chubut', tipo: 'programa', numero: undefined };

const TEXT = `---
coleccion: y-drafod
fecha: 1913-11-28
numero: 1913-11-28
titulo: Y Drafod
paginas: 2
fuente: https://newspapers.library.wales/view/4021959
---

## EISTEDDFOD Plynyddol Cymry y Camwy. {#a1}
@ p=1 tipo=lista estado=transcrito lang=cy fuente=https://x/1/ ediciones=chubut/1913

Prif Ddydd yr Wyl.

\\# nid pennawd

## -I ADOLYGIAD. I {#a4}
@ p=2 tipo=noticia estado=ocr lang=cy

Hr. Gol.

## [No title] {#a8}
@ p=2 tipo=noticia estado=ocr lang=es

Un aviso largo que no tiene título pero tiene mucho texto, más que los otros artículos del número.

## Hysbyseb {#a9}
@ p=2 tipo=aviso estado=ocr lang=cy

Ar werth.
`;

// docs/reglas.md, «A press collection».
describe('a piece shown twice', () => {
  const a = (n: number, lang: string, estado: string) => ({ n, lang, estado }) as Parameters<typeof parDe>[1];

  it('pairs a translation with the original right after it, and nothing else', () => {
    const lista = [a(4, 'es', 'traducido'), a(3, 'cy', 'corregido'), a(2, 'es', 'traducido'), a(1, 'cy', 'corregido'), a(5, 'es', 'transcrito')];
    expect(lista.map((x) => parDe(lista, x)?.n)).toEqual([3, 4, 1, 2, undefined]);
  });
});

// «A press article in two languages»: a pair, a notice in two languages at once, a pair whose paragraphs
// do not go in step, and an article with no translation.
const DOS = parseNumero(`---
coleccion: y-drafod
fecha: 1919-05-23
numero: 1919-05-23
titulo: Y Drafod
---

## La crecida del río {#a9}
@ p=5 tipo=noticia estado=traducido lang=es traductor=Ann_Jones

El río creció *mucho*.

ELIAS OWEN 250

## Llif yr afon {#a1}
@ p=5 tipo=noticia estado=transcrito lang=cy ediciones=chubut/1919

Cododd yr afon.

Elias Owen, 250.

## Compañía de Irrigación. {#a8}
@ p=6 tipo=aviso estado=traducido lang=es

Se convoca á los socios.

En venta, una vaca.

## COMPAÑÍA DE IRRIGACIÓN {#a2}
@ p=6 tipo=aviso estado=transcrito lang=cy

Se convoca á los socios.

Ar werth, buwch.

## La carta {#a7}
@ p=7 tipo=noticia estado=traducido lang=es

Señores: Escribo desde el valle.

## [No title] {#a3}
@ p=7 tipo=noticia estado=corregido lang=en

Sirs,

I write from the valley.

## Sola {#a4}
@ p=8 tipo=noticia estado=transcrito lang=es

Una nota.
`);

describe('a press article in two languages', () => {
  const [par, mixto, disparejo, sola] = piezas(DOS.articulos);

  it('is one article, with the number of what was printed', () => {
    expect(piezas(DOS.articulos).map((p) => [p.a.n, p.tr?.n ?? null])).toEqual([[1, 9], [2, 8], [3, 7], [4, null]]);
    expect(cuantas(DOS)).toBe(4);
    expect(cuantas(null)).toBe(0);
  });

  it('faces its paragraphs, each in its language, and prints once what is the same in both', () => {
    expect(cuerpoHtml(par)).toBe('<div class="np-par"><p lang="es">El río creció <em>mucho</em>.</p><p lang="cy">Cododd yr afon.</p></div><p lang="es" class="np-uno">Elias Owen, 250.</p>');
    // a notice with both languages in it: what was in Spanish is already there, only the rest has its translation
    expect(cuerpoHtml(mixto)).toBe('<p lang="es" class="np-uno">Se convoca á los socios.</p><div class="np-par"><p lang="es">En venta, una vaca.</p><p lang="cy">Ar werth, buwch.</p></div>');
    expect(cuerpoHtml(sola)).toBe('<p lang="es">Una nota.</p>');
    expect([iguales('Elias Owen, 250.', 'ELIAS OWEN 250'), iguales('Elias Owen, 250.', 'ELIAS OWEN 205'), iguales('Gŵyl', 'Gwyl')]).toEqual([true, false, false]);
  });

  it('never pairs paragraphs that do not go in step: the two whole texts', () => {
    expect(cuerpoHtml(disparejo)).toBe('<div class="np-par np-enteros"><div><p lang="es">Señores: Escribo desde el valle.</p></div><div><p lang="en">Sirs,</p><p lang="en">I write from the valley.</p></div></div>');
  });

  it('is headed in both languages; once when they are the same; news without a headline by its translation', () => {
    expect(titulosHtml(par)).toBe('<span lang="es">La crecida del río</span><span lang="cy"> Llif yr afon</span>');
    expect(titulosHtml(mixto)).toBe('<span lang="es" class="np-uno">Compañía de Irrigación.</span>'); // read aloud in either language
    // only the translation has a name: it is in one language, never read by the other's voice
    expect(titulosHtml(disparejo)).toBe('<span lang="es">La carta</span>');
    expect(titulosHtml({ a: { ...mixto.a, titulo: 'Advertising' }, tr: mixto.tr })).toBe(''); // a notice is called by its kind
    expect([tituloDe(par, 'es')?.n, tituloDe(par, 'cy')?.n, tituloDe(par, 'en')?.n]).toEqual([9, 1, 9]);
    expect([enIdioma(par, 'cy').n, enIdioma(par, 'fr').n, enIdioma(sola, 'cy').n]).toEqual([1, 9, 4]);
  });

  it('a card and an edition name it once, in the language of the site', () => {
    expect(titulares(DOS, 9).map((a) => a.titulo)).toEqual(['La crecida del río', 'La carta', 'Sola']);
    expect(titulares(DOS, 9, 'cy').map((a) => a.titulo)).toEqual(['Llif yr afon', 'La carta', 'Sola']);
    const ver = (idioma: string) => articulosDeEdicion([{ item: issue('1919-05-23'), texto: DOS }], 'chubut', 1919, [], idioma).map((x) => [x.a.n, x.titulo?.titulo]);
    expect(ver('es')).toEqual([[9, 'La crecida del río']]);
    expect(ver('cy')).toEqual([[1, 'Llif yr afon']]);
    const tarjeta = [{ prensa: { coleccion: 'y-drafod', numero: '1919-05-23', pagina: 5, articulo: 9 } }];
    expect(articulosDeEdicion([{ item: issue('1919-05-23'), texto: DOS }], 'chubut', 1919, tarjeta)).toEqual([]);
  });

  it('a search finds it once a paragraph, in the language that has the words, the site’s first', () => {
    const arts = piezas(DOS.articulos).map(articulo);
    expect(arts[0]).toEqual([1, 5, 'Llif yr afon', 'cy', ['Cododd yr afon.', ''], 0, ['es', 'La crecida del río', ['El río creció mucho.', 'ELIAS OWEN 250']]]);
    expect(arts[2][4]).toEqual(['Sirs,', 'I write from the valley.']);
    expect(arts[3]).toHaveLength(5);
    // a name only the translation gives is searched when the page shows it: a notice goes by its kind
    const sinNombre = (tipo: string) => articulo({ a: { ...DOS.articulos.find((x) => x.n === 1)!, titulo: '***', tipo }, tr: DOS.articulos.find((x) => x.n === 9)! } as Parameters<typeof articulo>[0]);
    expect([sinNombre('aviso'), sinNombre('noticia')].map((x) => x[6]![1])).toEqual(['', 'La crecida del río']);
    const hallar = (q: string, idioma: string) => searchYear({ coleccion: 'y-drafod', year: 1919, numeros: [{ numero: '1919-05-23', arts }] }, q, 20, idioma).flatMap((r) => r.hits.map((h) => [h.n, h.lang, h.text]));
    expect(hallar('río creció', 'cy')).toEqual([[1, 'es', 'El río creció mucho.']]);
    expect(hallar('afon', 'es')).toEqual([[1, 'cy', 'Llif yr afon'], [1, 'cy', 'Cododd yr afon.']]);
    expect(hallar('owen', 'cy')).toEqual([[1, 'es', 'ELIAS OWEN 250']]); // printed once, found once
    expect(hallar('valle', 'es')).toEqual([[3, 'es', 'Señores: Escribo desde el valle.']]);
    expect(hallar('valle', 'en')).toEqual([[3, 'en', 'I write from the valley.']]);
  });
});

describe('the press front page', () => {
  it('every paper has the sentence of its card (the other languages have the same keys: i18n.test.ts)', () => {
    const cortas = es.prensa.corta as Record<string, string>;
    for (const c of COLECCIONES.filter((x) => x.forma === 'numeros')) expect(cortas[c.id], `prensa.corta.${c.id}`).toBeTruthy();
    for (const id of Object.keys(cortas)) expect(COLECCIONES.some((c) => c.id === id), id).toBe(true);
  });
});

describe('the press', () => {
  beforeEach(() => setItems([doc, issue('1913-11-28-2'), issue('1913-11-28'), issue('1913-12-05'), issue('1914-03-13'), issue('1914-05-01', { hidden: true })]));

  it('an issue is not a document: it has its own lists and pages', () => {
    expect(items().map((i) => i.id)).toEqual(['doc']);
    expect(allItems().map((i) => i.id)).toEqual(['doc']);
    expect(numeros('y-drafod').map((i) => i.numero)).toEqual(['1913-11-28', '1913-11-28-2', '1913-12-05', '1914-03-13']);
    expect(numeros('chubut')).toEqual([]);
    expect(prensaAbierta().map((c) => c.id)).toEqual(['y-drafod']);
    setItems([doc]);
    expect(prensaAbierta()).toEqual([]); // no issue listed: no press pages, no menu item
  });

  it('browses by year, then month, and knows an issue’s neighbours', () => {
    expect(anosDe('y-drafod')).toEqual([{ year: 1913, n: 3 }, { year: 1914, n: 1 }]);
    expect(porMes('y-drafod', 1913).map((m) => [m.month, m.numeros.map((i) => i.numero)])).toEqual([[11, ['1913-11-28', '1913-11-28-2']], [12, ['1913-12-05']]]);
    expect(vecinos('y-drafod', '1913-11-28-2')).toMatchObject({ antes: { numero: '1913-11-28' }, despues: { numero: '1913-12-05' } });
    expect(vecinos('y-drafod', '1913-11-28').antes).toBeNull();
    expect(vecinos('y-drafod', '1914-03-13').despues).toBeNull();
    expect(diaDe('1913-11-28-2')).toEqual({ year: 1913, month: 11, day: 28, nth: 2 });
    expect(() => diaDe('1913')).toThrow();
  });

  it('addresses: years are ordinary pages, an issue is built once', () => {
    expect(url('prensa/', 'cy')).toBe('/cy/prensa/');
    expect(url('y-drafod/1913/', 'cy')).toBe('/cy/prensa/y-drafod/1913/');
    expect(url('y-drafod/1913-11-28/', 'cy')).toBe('/prensa/y-drafod/1913-11-28/?l=cy');
    expect(url('y-drafod/1913-11-28-2/#a7', 'es')).toBe('/prensa/y-drafod/1913-11-28-2/#a7');
    expect(url('y-drafod/1913-11-28.md', 'cy')).toBe('/prensa/y-drafod/1913-11-28.md');
    expect(isDeep('prensa/y-drafod/1913-11-28/')).toBe(true);
    expect(isDeep('prensa/y-drafod/1913-11-28')).toBe(true);
    expect(isDeep('prensa/y-drafod/1913/')).toBe(false);
    expect(isDeep('prensa/y-drafod/')).toBe(false);
    expect(isDeep('prensa/')).toBe(false);
  });

  it('reads an issue’s text file: articles with page, kind, state, language and editions', () => {
    const n = parseNumero(TEXT);
    expect(n).toMatchObject({ coleccion: 'y-drafod', numero: '1913-11-28', fecha: '1913-11-28', titulo: 'Y Drafod' });
    expect(n.articulos.map((a) => [a.n, a.p, a.tipo, a.estado, a.lang])).toEqual([[1, 1, 'lista', 'transcrito', 'cy'], [4, 2, 'noticia', 'ocr', 'cy'], [8, 2, 'noticia', 'ocr', 'es'], [9, 2, 'aviso', 'ocr', 'cy']]);
    expect(n.articulos[0]).toMatchObject({ fuente: 'https://x/1/', ediciones: [{ coleccion: 'chubut', year: 1913 }], texto: ['Prif Ddydd yr Wyl.', '# nid pennawd'] });
    expect(n.articulos[1].fuente).toBeNull();
    expect(() => parseNumero(TEXT.replace('estado=ocr', 'estado=listo'))).toThrow(/unknown estado/);
    expect(() => parseNumero('## x')).toThrow(/front matter/);
  });

  it('a translation a person made names them; one a program made names nobody', () => {
    const n = parseNumero(TEXT.replace('estado=ocr lang=es', 'estado=traducido lang=es traductor=Ann_Jones'));
    expect(n.articulos[2].traductor).toBe('Ann Jones');
    expect(n.articulos[0].traductor).toBeNull();
  });

  it('a card shows the headlines that say what the issue holds, tidied', () => {
    const n = parseNumero(TEXT);
    expect(titular('-I ADOLYGIAD. I')).toBe('I ADOLYGIAD. I');
    expect(titular('  \\Gohebiaethau. ')).toBe('Gohebiaethau.');
    const leido = parseNumero(TEXT.replaceAll('estado=ocr', 'estado=transcrito'));
    expect(titulares(leido).map((a) => a.n)).toEqual([1, 4]); // no untitled article, no advert
    expect(titulares(leido, 1).map((a) => a.n)).toEqual([1]);
    expect(titulares(n).map((a) => a.n)).toEqual([1]); // machine text gives no headline
    expect(titulares(null)).toEqual([]);
    // A headline the machine could not read is not shown on a card; an unnamed article is called by its kind.
    expect(titulares(parseNumero(TEXT.replaceAll('estado=ocr', 'estado=transcrito').replace('-I ADOLYGIAD. I', "r_,:”,/-’:::-…-”:’:::-”’/”’é”……- ELF"))).map((a) => a.n)).toEqual([1]);
    expect([sinTitulo('[No title]'), sinTitulo('Family Notices'), sinTitulo('Advertising'), sinTitulo('—.—'), sinTitulo('Gohebiaethau.')]).toEqual([true, true, true, true, false]);
    expect(conEisteddfod(n)).toBe(true);
    expect(conEisteddfod(parseNumero(TEXT.replace('EISTEDDFOD Plynyddol', 'Cwrdd').replace(' ediciones=chubut/1913', '')))).toBe(false);
    expect(conEisteddfod(parseNumero(TEXT.replace('EISTEDDFOD Plynyddol', 'Exitoso Eistedvod').replace(' ediciones=chubut/1913', '')))).toBe(true); // El Regional's spelling
  });

  it('a headline that ends with words in brackets keeps its closing bracket', () => {
    expect(titular('LA COLONIA GALESA. [El canal del norte]')).toBe('LA COLONIA GALESA. [El canal del norte]');
    expect(titular('Y WLADFA GYMREIG. [Y gamlas (1884)] ')).toBe('Y WLADFA GYMREIG. [Y gamlas (1884)]');
    expect(titular('LA [vieja] COLONIA. [¿Quién fue?]')).toBe('LA [vieja] COLONIA. [¿Quién fue?]');
    // A bracket that closes nothing in the headline is still a stray mark, and a headline all in brackets loses both.
    expect(['GOHEBIAETHAU. ]', 'GOHEBIAETHAU. []', '[No title]', 'LA COLONIA [galesa] Y SU GENTE -'].map(titular))
      .toEqual(['GOHEBIAETHAU.', 'GOHEBIAETHAU.', 'No title', 'LA COLONIA [galesa] Y SU GENTE']);
    expect([sinTitulo('[No title]'), sinTitulo('[sin título]'), sinTitulo('LA COLONIA. [El canal]')]).toEqual([true, true, false]);
    // The anchor is read apart from the headline, brackets or not.
    const n = parseNumero('---\ncoleccion: recortes\nfecha: 1884-03-26\nnumero: 1884-03-26\ntitulo: Un diario\n---\n\n## LA COLONIA. [El canal] {#a12}\n@ p=1 tipo=noticia estado=traducido lang=es\n\nHola.\n');
    expect(n.articulos.map((a) => [a.n, a.titulo, titular(a.titulo)])).toEqual([[12, 'LA COLONIA. [El canal]', 'LA COLONIA. [El canal]']]);
  });

  it('a headline that ends with words, a year or a doubt in parentheses keeps the closing one', () => {
    const enteros = ['Del genio de Sarmiento (El Maestro)', 'NACIMIENTO DE JOSE HERNÁNDEZ (1834)', 'Y CACIQUE CREMALAN (?)', 'ARROZ CON LECHE (estilo galés.)', 'Confederación General de Trabajo (C.G.T.)', 'Y WLADFA. (Parhâd llythyr “Berwyn.”)', 'LA COLONIA (Sud) Y SU GENTE (1882)'];
    expect(enteros.map(titular)).toEqual(enteros);
    // Stray marks after it go; the bracket or parenthesis stays.
    expect(['SAN MARTIN (ELECCIONES) -', 'LA COLONIA. [El canal] —', 'FUTBOL (viene de la página 1) )'].map(titular)).toEqual(['SAN MARTIN (ELECCIONES)', 'LA COLONIA. [El canal]', 'FUTBOL (viene de la página 1)']);
    // One that closes nothing in the headline is still a stray mark, and a headline all in parentheses loses both.
    expect(['GOHEBIAETHAU. )', 'GOHEBIAETHAU. ()', 'GOHEBIAETHAU. (- )', 'LA COLONIA) (', '(DE NUESTRO CORRESPONSAL.)', 'LA COLONIA (galesa) Y SU GENTE)'].map(titular))
      .toEqual(['GOHEBIAETHAU.', 'GOHEBIAETHAU.', 'GOHEBIAETHAU.', 'LA COLONIA', 'DE NUESTRO CORRESPONSAL.', 'LA COLONIA (galesa) Y SU GENTE']);
  });

  it('only the reading from the page image is shown; pages still waiting are named', () => {
    const n = parseNumero(TEXT);
    expect(legibles(n).map((a) => a.n)).toEqual([1]);
    expect(paginasPendientes(n)).toEqual([2]);
    expect(legibles(null)).toEqual([]);
    const leido = parseNumero(TEXT.replaceAll('estado=ocr', 'estado=revisado'));
    expect(legibles(leido)).toHaveLength(4);
    expect(paginasPendientes(leido)).toEqual([]);
    expect(tramos('y *bombardio* sydd')).toEqual([{ texto: 'y ', em: false }, { texto: 'bombardio', em: true }, { texto: ' sydd', em: false }]);
    expect(tramos('2 * 3')).toEqual([{ texto: '2 * 3', em: false }]);
    expect(sinMarcas('y *Motors?* nesaf')).toBe('y Motors? nesaf');
  });

  it('dates read in the page’s language', () => {
    expect(fechaLarga('1913-11-28', ['es-AR'])).toBe('viernes, 28 de noviembre de 1913');
    expect(fechaLarga('1913-11-28-2', ['en-GB'])).toBe('Friday, 28 November 1913');
    expect(fechaCorta('1913-11-28', ['es-AR'])).toBe('viernes, 28 de noviembre');
    expect(mesNombre(11, ['es-AR'])).toBe('Noviembre');
    expect(mesNombre(11, ['es-AR'], true)).toBe('nov');
  });

  it('a clipping may lack its day or month (Recortes): read as far as known, grouped under «Sin mes»', () => {
    const recorte = (numero: string, over: Partial<Item> = {}) => issue(numero, { coleccion: 'recortes', cabecera: 'Jornada', ...over });
    setItems([recorte('2016-07-06'), recorte('2016-08-00', { cabecera: 'El Chubut' }), recorte('2016-00-00', { cabecera: 'Vistas del Valle', pages: 0, page_paths: [], thumb: null }), recorte('2011-00-00')]);
    expect(porMes('recortes', 2016).map((m) => [m.month, m.numeros.map((i) => i.numero)])).toEqual([[7, ['2016-07-06']], [8, ['2016-08-00']], [0, ['2016-00-00']]]);
    expect(anosDe('recortes')).toEqual([{ year: 2011, n: 1 }, { year: 2016, n: 3 }]);
    expect(diaDe('2016-08-00')).toEqual({ year: 2016, month: 8, day: 0, nth: 1 });
    expect(fechaLarga('2016-08-00', ['es-AR'])).toBe('agosto de 2016');
    expect(fechaLarga('2016-08-00', ['en-GB'])).toBe('August 2016');
    expect(fechaLarga('2011-00-00', ['es-AR'])).toBe('2011');
    expect(fechaCorta('2016-08-00', ['es-AR'])).toBe('agosto');
    expect(fechaCorta('2011-00-00', ['es-AR'])).toBe('2011');
    expect([fechaIso('2016-08-00'), fechaIso('2011-00-00'), fechaIso('1913-11-28-2')]).toEqual(['2016-08', '2011', '1913-11-28']);
  });

  it('years in decades: only those that have something, each with its own', () => {
    expect(porDecada([{ y: 1870 }, { y: 1857 }, { y: 1869 }, { y: 1860 }, { y: 2006 }], (a) => a.y)).toEqual([
      { desde: 1850, hasta: 1859, lista: [{ y: 1857 }] },
      { desde: 1860, hasta: 1869, lista: [{ y: 1869 }, { y: 1860 }] },
      { desde: 1870, hasta: 1879, lista: [{ y: 1870 }] },
      { desde: 2000, hasta: 2009, lista: [{ y: 2006 }] },
    ]);
    expect(porDecada([], Number)).toEqual([]);
  });

  it('an entry of a collection cut from many papers is a «recorte», never a «número»', () => {
    expect([cuantosNumeros(true, 1), cuantosNumeros(true, 12), cuantosNumeros(false, 1), cuantosNumeros(undefined, 12)]).toEqual(['1 recorte', '12 recortes', '1 número', '12 números']);
    expect([claveDe(true, 'linea.barra'), claveDe(undefined, 'linea.barra')]).toEqual(['prensa.recortes.linea.barra', 'prensa.linea.barra']);
    // every word of the second has its pair, with the same blanks
    const pares = (r: object, n: object, donde = ''): void => {
      for (const [k, v] of Object.entries(r)) {
        const otro = (n as Record<string, unknown>)[k];
        if (typeof v === 'object') { pares(v, otro as object, `${donde}${k}.`); continue; }
        expect(typeof otro, donde + k).toBe('string');
        expect(v, donde + k).not.toMatch(/número/i);
        expect(v.match(/\{\w+\}/g), donde + k).toEqual((otro as string).match(/\{\w+\}/g));
      }
    };
    pares(es.prensa.recortes, es.prensa);
  });

  it('what an entry holds: pages and articles, or text alone for a web note', () => {
    expect(resumenClaves(2, 3)).toEqual([{ key: 'prensa.n_paginas', vars: { n: 2 } }, { key: 'prensa.n_articulos', vars: { n: 3 } }]);
    expect(resumenClaves(1, 1)).toEqual([{ key: 'prensa.una_pagina' }, { key: 'prensa.un_articulo' }]);
    expect(resumenClaves(2, 0)).toEqual([{ key: 'prensa.n_paginas', vars: { n: 2 } }, { key: 'prensa.transcripcion_en_curso' }]);
    expect(resumenClaves(0, 1)).toEqual([{ key: 'prensa.resumen_sin_paginas' }]);
    expect(resumenClaves(1, 2, true)[0]).toEqual({ key: 'prensa.una_imagen' });
    expect(resumenClaves(3, 2, true)[0]).toEqual({ key: 'prensa.n_imagenes', vars: { n: 3 } });
  });
});

import { numeroHits, passage, searchYear, yearKey, type SearchYear } from '../src/lib/prensa-search';

// The «Prensa» tab of /buscar/: the videos' matching rule on headlines and paragraphs.
describe('search in the press', () => {
  const long = `${'gair '.repeat(60)}enillodd y Gadair eleni ${'arall '.repeat(60)}`.trim();
  const data: SearchYear = {
    coleccion: 'y-drafod', year: 1913,
    numeros: [
      { numero: '1913-11-28', arts: [[1, 1, 'Eisteddfod y Wladfa', 'cy', ['Prif Ddydd yr Wyl.', long]], [2, 3, 'Avisos', 'es', ['Se vende una chacra.']]] },
      { numero: '1913-12-05', arts: [[1, 2, 'Newyddion', 'cy', ['Dim byd.']]] },
    ],
  };

  it('finds a word in its own form or a Welsh mutation, in headlines and paragraphs', () => {
    const found = searchYear(data, 'cadair');
    expect(found.map((r) => [r.numero, r.total])).toEqual([['1913-11-28', 1]]);
    expect(found[0].hits[0]).toMatchObject({ n: 1, p: 1, titulo: 'Eisteddfod y Wladfa', lang: 'cy' });
    expect(searchYear(data, 'eisteddfod')[0].hits[0].text).toBe('Eisteddfod y Wladfa');
    expect(searchYear(data, 'chacra vende')[0].hits[0]).toMatchObject({ n: 2, p: 3, lang: 'es' });
    expect(searchYear(data, 'chacra gadair')).toEqual([]); // every word in the same passage
    expect(searchYear(data, ' ')).toEqual([]);
    expect(numeroHits(data.numeros[0], ['e'], 1)).toMatchObject({ total: 3, hits: [{}] });
    expect(numeroHits({ ...data.numeros[0], cab: 'Jornada' }, ['chacra'])).toMatchObject({ cab: 'Jornada', total: 1 }); // a clipping names its paper
    expect(numeroHits(data.numeros[0], ['chacra'])).not.toHaveProperty('cab');
    expect(yearKey('y-drafod', 1913)).toBe('y-drafod-1913');
  });

  it('machine text is searched but answers as its page, once a page, with no words shown', () => {
    const auto: SearchYear = { coleccion: 'y-drafod', year: 1913, numeros: [{ numero: '1913-11-28', arts: [[4, 2, '', 'cy', ['enillodd y Gadair']], [5, 2, '', 'cy', ['y gadair eto']], [6, 3, '', 'cy', ['dim']]].map((a) => [...a, 1] as SearchYear['numeros'][0]['arts'][0]) }] };
    const found = searchYear(auto, 'cadair');
    expect(found[0].total).toBe(1);
    expect(found[0].hits).toEqual([{ n: 4, p: 2, titulo: '', lang: 'cy', text: '', marks: [], auto: true }]);
  });

  it('shows a long paragraph around the found word, marks in place', () => {
    const p = passage(long, ['cadair']);
    expect(p.text.length).toBeLessThan(260);
    expect(p.text.startsWith('… ')).toBe(true);
    expect(p.text.endsWith(' …')).toBe(true);
    expect(p.marks.map(([a, b]) => p.text.slice(a, b))).toEqual(['Gadair']);
    expect(passage('Y Gadair.', ['cadair'])).toEqual({ text: 'Y Gadair.', marks: [[2, 8]] });
  });

  it('an edition lists the articles that name it, oldest first, without the ones it shows as a card', () => {
    const texto = (numero: string, eds: string, estado = 'transcrito') => parseNumero(
      `---\ncoleccion: el-regional\nfecha: ${numero}\nnumero: ${numero}\ntitulo: El Regional\n---\n\n## Uno {#a1}\n@ p=1 tipo=noticia estado=${estado} lang=es ediciones=${eds}\n\nTexto uno.\n\n## Dos {#a2}\n@ p=2 tipo=noticia estado=transcrito lang=es\n\nTexto dos.\n`);
    const n = (numero: string, eds: string, over: Partial<Item> = {}, estado?: string) => ({ item: issue(numero, { coleccion: 'el-regional', ...over }), texto: texto(numero, eds, estado) });
    const todos = [
      n('1946-11-23', 'chubut/1946'), n('1946-11-09', 'chubut/1945,chubut/1946'), n('1947-01-04', 'juventud/1946'),
      n('1946-11-02', 'chubut/1946', { visibilidad: 'solo_ficha' }), n('1946-10-19', 'chubut/1946', {}, 'ocr'), { item: issue('1946-12-14', { coleccion: 'el-regional' }), texto: null },
    ];
    const ver = (...a: Parameters<typeof articulosDeEdicion>) => articulosDeEdicion(...a).map((x) => `${x.item.numero}#a${x.a.n}`);
    expect(ver(todos, 'chubut', 1946)).toEqual(['1946-11-09#a1', '1946-11-23#a1']);
    expect(ver(todos, 'chubut', 1945)).toEqual(['1946-11-09#a1']);
    const tarjeta = (over: object) => [{ prensa: { coleccion: 'el-regional', numero: '1946-11-09', pagina: 1, articulo: null, ...over } }];
    expect(ver(todos, 'chubut', 1946, tarjeta({}))).toEqual(['1946-11-23#a1']);
    expect(ver(todos, 'chubut', 1946, tarjeta({ articulo: 2 }))).toEqual(['1946-11-09#a1', '1946-11-23#a1']);
  });

  it('the first words of an article are cut at a word, its italics unmarked', () => {
    const a = (texto: string[]) => ({ n: 1, titulo: 'x', texto, p: 1, tipo: 'noticia', estado: 'transcrito', lang: 'es', fuente: null, ediciones: [] }) as Parameters<typeof comienzo>[0];
    expect(comienzo(a(['El *Mimosa* llegó.', 'Fin.']))).toBe('El Mimosa llegó. Fin.');
    expect(comienzo(a(['uno dos, tres cuatro']), 10)).toBe('uno dos…');
  });

  it('the editions the press names, once each, from read articles only', () => {
    const uno = '---\nnumero: x\n---\n\n## A {#a1}\n@ p=1 tipo=noticia estado=transcrito lang=es ediciones=gaiman/1972,chubut/1972\n\nT.\n\n## B {#a2}\n@ p=1 tipo=noticia estado=ocr lang=es ediciones=mimosa/1950\n\nT.\n';
    const dos = '---\nnumero: y\n---\n\n## C {#a1}\n@ p=1 tipo=lista estado=revisado lang=es ediciones=chubut/1972\n\nun texto que dice ediciones=trevelin/1900\n';
    expect(edicionesNombradas([uno, dos])).toEqual([{ coleccion: 'gaiman', year: 1972, type: 'prensa' }, { coleccion: 'chubut', year: 1972, type: 'prensa' }]);
  });
});
