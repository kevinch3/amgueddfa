import { afterEach, describe, expect, it } from 'vitest';
import datosRaw from '../src/data/cartas.json';
import { anosSinCarta, armar, cita, citaDe, cuando, cuentaCartas, cuentaPersona, diaCarta, enlaceParte, firma, leible, mismaFuente, nombreDe, personas, rotuloSerie, serieDe, type CartasDatos } from '../src/lib/cartas';
import { numeros } from '../src/lib/catalog';
import { COLECCIONES, coleccion } from '../src/lib/colecciones';
import { LOCALES, setLocale, t } from '../src/lib/i18n';
import { isDeep } from '../src/lib/pagina-unica';
import { url } from '../src/lib/paths';
import { legibles, parseNumero, textoDe } from '../src/lib/prensa';
import type { Item } from '../src/lib/types';

const V = 'https://newspapers.library.wales/view';
const datos = datosRaw as unknown as CartasDatos;
afterEach(() => setLocale('es'));

function issue(numero: string, articulos: [n: number, fuente: string, lang: string, texto: string, estado?: string][], over: Partial<Item> = {}) {
  const item = { id: numero, coleccion: 'recortes', numero, visibilidad: 'publico', restricted: false, fecha: { year: Number(numero.slice(0, 4)) }, ...over } as Item;
  const texto = parseNumero(`---\ncoleccion: recortes\nfecha: ${numero}\nnumero: ${numero}\ntitulo: Y Drych\n---\n${articulos.map(([n, f, l, x, e]) => `\n## UNA CARTA {#a${n}}\n@ p=1 tipo=noticia estado=${e ?? (l === 'es' ? 'traducido' : 'corregido')} lang=${l} fuente=${f}\n\n${x}\n`).join('')}`);
  return { item, texto };
}
const r = (numero: string, p: string) => ({ coleccion: 'recortes', numero, fuente: `${V}/${p}/` });
const SERIE: CartasDatos = {
  personas: [
    { id: 'ana', nombre: 'Ana', anual: true, cartas: [
      { id: 'a1', escrita: '1877-05-12', recortes: [r('1877-07-26', '1/2/3'), r('1877-08-02', '4/5/6')] },
      { id: 'a2', escrita: '1880-08-20', recortes: [r('1880-11-04', '7/8/4')] },
      { id: 'a3', escrita: '1881-06-00', recortes: [r('1881-09-01', '9/9/1')] },
    ] },
    { id: 'de-paso', cartas: [
      { id: 'b1', autor: ['Berta'], escrita: null, recortes: [r('1875-02-18', '10/11/1')] },
      { id: 'c1', autor: ['Carlos', 'Dora'], escrita: null, recortes: [r('1882-11-30', '12/13/1')] },
    ] },
  ],
  cita: { carta: 'a1', es: ['Llegó mi madre', 'el viento.'], cy: ['Daeth fy mam', 'y gwynt.'] },
};
const NUMEROS = [
  issue('1875-02-18', [[2, `${V}/10/11/1/`, 'es', 'Hola.']]),
  issue('1877-07-26', [[2, `${V}/1/2/3/`, 'es', 'Uno. Llegó mi madre con *todo*\nel viento. Fin.'], [1, `${V}/1/2/3/`, 'cy', 'Un. Daeth fy mam gyda y gwynt. Diwedd.']]),
  issue('1877-08-02', [[2, `${V}/4/5/6/`, 'es', 'Dos.']]),
  issue('1880-11-04', [[2, `${V}/7/9/40/`, 'es', 'Otra nota del mismo día.']]), // same day, another page: not the letter
  issue('1881-09-01', [[2, `${V}/9/9/1/`, 'es', 'Tres.']]),
];
const con = (extra: ReturnType<typeof issue>[] = []) => armar(SERIE, () => [...NUMEROS, ...extra]);

// docs/reglas.md, «Cartas de la colonia».
describe('the letters of the colony', () => {
  it('a letter can be read when its clipping is in the press, and only then', () => {
    const [ana, paso] = con();
    expect(ana.lista.map(leible)).toEqual([true, false, true]);
    expect(paso.lista.map(leible)).toEqual([true, false]);
    // the clipping arrives, filed as the second of that day: the letter opens by itself
    const luego = con([issue('1880-11-04-2', [[2, `${V}/7/8/4/`, 'es', 'La carta.']])]);
    expect(luego[0].lista[1].partes[0]).toMatchObject({ numero: '1880-11-04-2', articulo: 2, primero: true });
    expect(enlaceParte(luego[0].lista[1].partes[0]!)).toBe('/prensa/recortes/1880-11-04-2/');
    // or as one more article of the issue: the link goes to the article
    const junto = armar(SERIE, () => [issue('1880-11-04', [[2, `${V}/7/9/40/`, 'es', 'Otra.'], [4, `${V}/7/8/4/`, 'es', 'La carta.']])]);
    expect(enlaceParte(junto[0].lista[1].partes[0]!)).toBe('/prensa/recortes/1880-11-04/#a4');
  });

  it('a held clipping, or one with only machine text, opens nothing', () => {
    expect(leible(con([issue('1880-11-04-2', [[2, `${V}/7/8/4/`, 'es', 'x']], { visibilidad: 'solo_ficha' })])[0].lista[1])).toBe(false);
    expect(leible(con([issue('1880-11-04-2', [[2, `${V}/7/8/4/`, 'cy', 'x', 'ocr']])])[0].lista[1])).toBe(false);
  });

  it('knows a page at the source, with or without the article number', () => {
    expect(mismaFuente(`${V}/1/2/3/`, `${V}/1/2/3/Patagonia`)).toBe(true);
    expect(mismaFuente(`${V}/1/2`, `${V}/1/2/3/`)).toBe(true);
    expect(mismaFuente(`${V}/1/2/3/`, `${V}/1/2/33/`)).toBe(false);
    expect(mismaFuente(`${V}/1/2/3/`, `${V}/1/20/3/`)).toBe(false);
    expect(mismaFuente(null, null)).toBe(false);
  });

  it('the clipping’s page: its place in the series and the letters before and after that can be read', () => {
    const lista = con();
    const [uno] = serieDe(lista, 'recortes', '1877-07-26');
    expect(rotuloSerie(uno)).toBe('Cartas de Ana, carta 1 de 3, parte 1 de 2');
    expect(uno.antes).toBeNull();
    expect(uno.despues).toMatchObject({ tipo: 'parte', parte: { numero: '1877-08-02' } });
    const [dos] = serieDe(lista, 'recortes', '1877-08-02');
    expect(dos.antes).toMatchObject({ tipo: 'parte', parte: { numero: '1877-07-26' } });
    expect(dos.despues).toMatchObject({ tipo: 'carta', carta: { id: 'a3' } }); // the second one is skipped: not here yet
    const [tres] = serieDe(lista, 'recortes', '1881-09-01');
    expect(rotuloSerie(tres)).toBe('Cartas de Ana, carta 3 de 3');
    expect(tres.antes).toMatchObject({ tipo: 'carta', carta: { id: 'a1' }, parte: { numero: '1877-07-26' } });
    expect(tres.despues).toBeNull();
    // who wrote once has no series to walk
    const [sola] = serieDe(lista, 'recortes', '1875-02-18');
    expect(rotuloSerie(sola)).toBe('Cartas de la colonia: Berta');
    expect([sola.antes, sola.despues]).toEqual([null, null]);
    expect(serieDe(lista, 'recortes', '1880-11-04')).toEqual([]); // another note of that day
    expect(serieDe(lista, 'y-drafod', '1877-07-26')).toEqual([]);
  });

  it('dates: written, or published when the paper does not say', () => {
    const [ana, paso] = con();
    expect(ana.lista.map(cuando)).toEqual(['12 de mayo de 1877', '20 de agosto de 1880', 'junio de 1881']);
    expect(cuando(paso.lista[0])).toBe('Publicada el 18 de febrero de 1875');
    expect(paso.lista[1].ano).toBe(1882);
    expect(firma(paso.lista[1])).toBe('Carlos y Dora');
    expect(anosSinCarta(SERIE.personas[0])).toEqual([1878, 1879]);
  });

  it('says how many can be read only while some cannot', () => {
    const [ana, paso] = con();
    expect(cuentaCartas([...ana.lista, ...paso.lista])).toBe('5 cartas, de 1875 a 1882. Para leer: 3.');
    expect(cuentaCartas(ana.lista.filter(leible))).toBe('2 cartas, de 1877 a 1881.');
    expect(cuentaPersona(ana.lista)).toBe('3 cartas · 2 para leer');
    expect(cuentaPersona(ana.lista.filter(leible))).toBe('2 cartas');
    expect(cuentaPersona([ana.lista[1]])).toBe('1 carta · En preparación');
  });

  it('who signed only with an asterisk is told in words, never as «* (1876)»', () => {
    const carta = (id: string, k: number, autor?: string[]) => ({ id, ...(autor && { autor }), escrita: null, recortes: [r(`1876-0${k}-01`, `${k}/1/1`)] });
    const lista = armar({ personas: [
      { id: 'x', nombre: '* (1876)', cartas: [carta('x1', 1), carta('x2', 2)] },
      { id: 'de-paso', cartas: [carta('y1', 3, ['* (1885)'])] },
    ] }, () => [1, 2, 3].map((k) => issue(`1876-0${k}-01`, [[2, `${V}/${k}/1/1/`, 'es', 'Hola.']])));
    expect(firma(lista[0].lista[0])).toBe('Firmó con un asterisco (1876)');
    expect(firma(lista[1].lista[0])).toBe('Firmó con un asterisco (1885)');
    expect(rotuloSerie(serieDe(lista, 'recortes', '1876-02-01')[0])).toBe('Cartas firmadas con un asterisco (1876), carta 2 de 2');
    expect(rotuloSerie(serieDe(lista, 'recortes', '1876-03-01')[0])).toBe('Cartas de la colonia: firmó con un asterisco (1885)');
    expect(nombreDe('Sallwg')).toBe('Sallwg');
    for (const l of LOCALES) {
      setLocale(l);
      expect(nombreDe('* (1876)')).toMatch(/^[^*]+1876[^*]+$/);
    }
  });

  it('the quotation is cut from the letter itself, and waits for it', () => {
    expect(citaDe(SERIE, con(), 'es')).toMatchObject({ texto: 'Llegó mi madre con todo el viento.', traducida: true, parte: { numero: '1877-07-26' } });
    expect(citaDe(SERIE, con(), 'cy')).toMatchObject({ texto: 'Daeth fy mam gyda y gwynt.', traducida: false });
    expect(citaDe(SERIE, armar(SERIE, () => []), 'es')).toBeNull();
  });

  it('the page is an ordinary page of the press, in every language', () => {
    expect(isDeep('prensa/cartas/')).toBe(false);
    expect(url('prensa/cartas/', 'cy')).toBe('/cy/prensa/cartas/');
    expect(COLECCIONES.map((c) => c.id)).not.toContain('cartas'); // it would take the page's address
  });
});

describe('src/data/cartas.json', () => {
  const cartas = datos.personas.flatMap((p) => p.cartas);

  it('ids are unique, dates are in order, and every text exists in every language', () => {
    const ids = [...datos.personas.map((p) => p.id), ...cartas.map((c) => c.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of datos.personas) {
      expect(p.cartas.map(diaCarta), p.id).toEqual(p.cartas.map(diaCarta).sort());
      expect(p.cartas.every((c) => Boolean(p.nombre) !== Boolean(c.autor?.length)), p.id).toBe(true);
    }
    for (const l of LOCALES) {
      setLocale(l);
      for (const p of datos.personas) expect(t(`cartas.personas.${p.id}`)).toBeTruthy();
      for (const c of cartas) expect(t(`cartas.resumen.${c.id}`)).toBeTruthy();
    }
  });

  it('points to a press collection, to a page at the source, and to a day after the letter was written', () => {
    // One printed piece may hold letters by several writers (a paper printed them together), never one writer twice.
    const fuentes = datos.personas.flatMap((p) => p.cartas.flatMap((c) => c.recortes.map((x) => `${x.fuente} ${c.autor?.join('|') ?? p.id}`)));
    expect(new Set(fuentes).size).toBe(fuentes.length);
    const cabecera = new Map(numeros('recortes').map((i) => [i.numero!.slice(0, 10), i.cabecera]));
    for (const c of cartas) {
      for (const x of c.recortes) {
        expect(coleccion(x.coleccion)?.forma, c.id).toBe('numeros');
        expect(mismaFuente(x.fuente, x.fuente), x.fuente).toBe(true);
        if (x.coleccion === 'recortes' && cabecera.get(x.numero) === 'Y Drych') expect(new Date(`${x.numero}T00:00:00Z`).getUTCDay(), `${c.id}: Y Drych came out on Thursdays`).toBe(4);
        if (c.escrita) expect(x.numero > c.escrita, c.id).toBe(true);
      }
    }
  });

  it('every clipping it names exists: a readable one is in the catalog, and a day already there is the same issue at the source', () => {
    const numeroFuente = (f: string | null) => f?.match(/\/view\/(\d+)\//)?.[1];
    for (const c of personas().flatMap((p) => p.lista)) {
      c.recortes.forEach((x, k) => {
        const parte = c.partes[k];
        const delDia = numeros(x.coleccion).filter((i) => i.numero!.slice(0, 10) === x.numero);
        if (parte) expect(delDia.map((i) => i.numero), c.id).toContain(parte.numero);
        for (const i of delDia) {
          const fuentes = textoDe(x.coleccion, i.numero!)?.articulos.map((a) => numeroFuente(a.fuente)) ?? [];
          if (fuentes.length) expect(fuentes, `${c.id}: ${i.numero}`).toContain(numeroFuente(x.fuente));
        }
      });
    }
  });

  it('every clipping signed by someone of the series is one of their letters', () => {
    const dichos = new Set(personas().flatMap((p) => p.lista.flatMap((c) => c.partes.map((x) => x?.numero))));
    const FIRMAS = /(hugh williams|w\. ?h\. williams|gutyn ebrill|t\. ?g\. ?prichard|sallwg|lewis davies|edward owen)/i;
    const sueltas = numeros('recortes').filter((i) => i.cabecera === 'Y Drych' && !dichos.has(i.numero!)
      && legibles(textoDe('recortes', i.numero!)).some((a) => FIRMAS.test(a.titulo) || (a.texto[0].length < 90 && FIRMAS.test(a.texto[0])) || FIRMAS.test(a.texto.at(-1)?.slice(-40) ?? '')));
    expect(sueltas.map((i) => i.numero)).toEqual([]);
  });

  it('the quotation is found as soon as its letter can be read, in both languages', () => {
    const c = personas().flatMap((p) => p.lista).find((x) => x.id === datos.cita!.carta)!;
    expect(c, datos.cita!.carta).toBeDefined();
    if (!c.partes.every(Boolean)) return;
    for (const l of ['es', 'cy'] as const) expect(cita(l)?.texto, `${c.id}, ${l}: put its first and last words in cartas.json as the clipping prints them`).toBeTruthy();
  });

  it('says which years of a yearly writer have no letter: never one that has', () => {
    for (const p of datos.personas.filter((x) => x.anual)) {
      const con = new Set(p.cartas.map((c) => Number(diaCarta(c).slice(0, 4))));
      const sinCarta = anosSinCarta(p);
      expect(sinCarta.filter((y) => p.cartas.some((c) => c.recortes.some((r) => Number(r.numero.slice(0, 4)) === y)))).toEqual([]);
      expect(sinCarta.every((y) => y > Math.min(...con) && y < Math.max(...con))).toBe(true);
    }
  });
});
