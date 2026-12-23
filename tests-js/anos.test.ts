import { afterEach, describe, expect, it } from 'vitest';
import { cobertura, epocas, queHay, vista, type Ano, type EdicionAno } from '../src/lib/anos';
import { DEFAULT_LOCALE, setLocale } from '../src/lib/i18n';

const ed = (slug: string, year: number, o: Partial<EdicionAno> = {}): EdicionAno => ({
  slug, year, grupo: ['dolavon', 'gaiman'].includes(slug) ? 'otros' : slug, hizo: 'si', hay: 'material', base: 'nada',
  state: 'some', catState: 'some', papeles: 0, programa: false, videos: 0, imagen: null, ...o,
});
const img = (n: string) => ({ page: `${n}/p01.webp`, thumb: `${n}/thumb.webp` });
const ano = (year: number, ...ediciones: EdicionAno[]): Ano => ({ year, ediciones });

afterEach(() => setLocale(DEFAULT_LOCALE));

describe('a year on the album', () => {
  const y1982 = ano(1982, ed('chubut', 1982), ed('juventud', 1982, { imagen: img('j') }), ed('dolavon', 1982), ed('gaiman', 1982));

  it('opens its own page when it gathers several editions, else the edition', () => {
    expect(vista(y1982)).toEqual({ href: '/eisteddfod/1982/', texto: 'Chubut, Juventud, Dolavon y Gaiman', imagen: 'j/thumb.webp', noSeHizo: false });
    expect(vista(ano(1984, ed('chubut', 1984)))!.href).toBe('/eisteddfod/chubut/1984/');
    setLocale('cy');
    expect(vista(y1982)!.href).toBe('/cy/eisteddfod/1982/');
  });

  it('with a festival chosen, opens that edition; «otros» with two of them, the year', () => {
    expect(vista(y1982, 'juventud')).toEqual({ href: '/eisteddfod/juventud/1982/', texto: 'Juventud', imagen: 'j/thumb.webp', noSeHizo: false });
    expect(vista(y1982, 'chubut')!.imagen).toBeNull();
    expect(vista(y1982, 'otros')).toMatchObject({ href: '/eisteddfod/1982/', texto: 'Dolavon y Gaiman' });
    expect(vista(y1982, 'mimosa')).toBeNull();
  });

  it('says when it was not held, and leaves a not-held edition out of the names', () => {
    expect(vista(ano(1896, ed('chubut', 1896, { hizo: 'no', hay: 'datos' })))).toMatchObject({ texto: 'Ese año no se hizo', noSeHizo: true });
    expect(vista(ano(1932, ed('chubut', 1932, { hizo: 'no' }), ed('trevelin', 1932)))!.texto).toBe('Trevelin');
  });
});

describe('decades', () => {
  it('go newest first, with each run of unknown years in one line', () => {
    const e = epocas([ano(1954, ed('chubut', 1954)), ano(1965, ed('chubut', 1965)), ano(1967, ed('chubut', 1967))]);
    expect(e.map((x) => [x.from, x.to])).toEqual([[1960, 1969], [1950, 1959]]);
    expect(e[0].filas.map((f) => (f.tipo === 'ano' ? f.ano.year : [f.from, f.to]))).toEqual([1967, [1966, 1966], 1965, [1955, 1964]]);
  });
  it('are cards only when more than half of their years have an image', () => {
    const i = (y: number, si: boolean) => ano(y, ed('chubut', y, { imagen: si ? img(String(y)) : null }));
    expect(epocas([i(1980, true), i(1981, false)])[0].tarjetas).toBe(false);
    expect(epocas([i(1980, true), i(1981, true), i(1982, false)])[0].tarjetas).toBe(true);
    expect(epocas([])).toEqual([]);
  });
});

describe('what there is, in a sentence', () => {
  it('lists the programa, the papers and the videos', () => {
    expect(queHay(ed('chubut', 2019, { hay: 'programa', programa: true, papeles: 10, videos: 102 }))).toBe('Tenemos el programa completo, 10 documentos y 102 videos.');
    expect(queHay(ed('chubut', 1985, { programa: true }))).toBe('Tenemos parte del programa.');
    expect(queHay(ed('trevelin', 2012, { videos: 1 }))).toBe('Tenemos 1 video.');
    expect(queHay(ed('chubut', 1880, { hay: 'datos' }))).toBe('Solo datos.');
  });
  it('colours videos as material and hidden documents as nothing to see', () => {
    expect(cobertura({ hay: 'material' })).toBe('some');
    expect(cobertura({ hay: 'reservado' })).toBe('none');
    expect(cobertura({ hay: 'programa' })).toBe('full');
  });
});
