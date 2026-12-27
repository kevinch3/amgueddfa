import { describe, expect, it } from 'vitest';
import { citaDe, imagenPropia, minuto } from '../src/lib/fuente-imagen';
import type { Item } from '../src/lib/types';

const S = 'https://amgueddfa.org';
const doc = (o: Partial<Item>) => ({ id: '0123456789ab', coleccion: 'chubut', page_paths: ['a/p01.webp'], ...o }) as Item;

describe('citaDe', () => {
  it('reads a document, a page and an article of this site', () => {
    expect(citaDe(`${S}/eisteddfod/item/0123456789ab/`)).toEqual({ tipo: 'documento', id: '0123456789ab' });
    expect(citaDe(`${S}/item/0123456789ab/`)).toEqual({ tipo: 'documento', id: '0123456789ab' });
    expect(citaDe(`${S}/prensa/el-regional/1972-09-04/#p12`)).toEqual({ tipo: 'prensa', numero: 'el-regional/1972-09-04', pagina: 12, articulo: null });
    expect(citaDe(`${S}/prensa/y-drafod/1916-10-20/#a3`)).toEqual({ tipo: 'prensa', numero: 'y-drafod/1916-10-20', pagina: null, articulo: 3 });
  });
  it('reads a video and its second, also inside the words of a source without address', () => {
    expect(citaDe('https://www.youtube.com/watch?v=ic1PvNhkZTM&t=695s')).toEqual({ tipo: 'video', id: 'ic1PvNhkZTM', segundo: 695 });
    expect(citaDe('https://youtu.be/ic1PvNhkZTM?t=1m5s')).toEqual({ tipo: 'video', id: 'ic1PvNhkZTM', segundo: 65 });
    expect(citaDe('https://www.youtube.com/watch?v=ic1PvNhkZTM')).toEqual({ tipo: 'video', id: 'ic1PvNhkZTM', segundo: null });
    expect(citaDe(null, 'Video (0:44:51): https://www.youtube.com/watch?v=E3IKngL7rRA&t=2691s; confirmado')).toEqual({ tipo: 'video', id: 'E3IKngL7rRA', segundo: 2691 });
  });
  it('reads a page of the National Library of Wales', () => {
    const u = 'https://newspapers.library.wales/view/3544901/3544908/96/';
    expect(citaDe(u)).toEqual({ tipo: 'articulo', url: u });
  });
  it('is null for anything else', () => {
    for (const u of [null, 'https://example.org/item/0123456789ab/', `${S}/eisteddfod/`]) expect(citaDe(u, 'Un libro, p. 14')).toBeNull();
  });
});

describe('imagenPropia', () => {
  const issue = doc({ id: 'ffffffffffff', coleccion: 'y-drafod', numero: '1916-10-20', page_paths: ['b/p01.webp', 'b/p02.webp'] });
  const docs = [doc({}), issue, doc({ id: 'eeeeeeeeeeee', page_paths: [] })];
  const ver = (u: string) => imagenPropia(citaDe(u)!, docs, (i) => i.page_paths, (_i, a) => (a === 3 ? 2 : null))?.img ?? null;
  it('gives the cited page, or the first one', () => {
    expect(ver(`${S}/item/0123456789ab/`)).toBe('a/p01.webp');
    expect(ver(`${S}/prensa/y-drafod/1916-10-20/#p1`)).toBe('b/p01.webp');
    expect(ver(`${S}/prensa/y-drafod/1916-10-20/#a3`)).toBe('b/p02.webp');
    expect(ver(`${S}/prensa/y-drafod/1916-10-20/`)).toBe('b/p01.webp');
  });
  it('gives the image of an article the press holds', () => {
    const c = { tipo: 'articulo', url: 'u' } as const;
    expect(imagenPropia(c, docs, (i) => i.page_paths, () => null, () => ({ item: issue, p: 2 }))?.img).toBe('b/p02.webp');
    expect(imagenPropia(c, docs, (i) => i.page_paths, () => null, () => null)).toBeNull();
  });
  it('gives nothing for a page it lacks, a document without images or one it does not hold', () => {
    for (const u of ['prensa/y-drafod/1916-10-20/#p9', 'item/eeeeeeeeeeee/', 'item/dddddddddddd/']) expect(ver(`${S}/${u}`)).toBeNull();
  });
});

it('writes a second of a video as people read it', () => {
  expect([5, 695, 6051].map(minuto)).toEqual(['0:05', '11:35', '1:40:51']);
});
