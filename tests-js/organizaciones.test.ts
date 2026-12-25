import { describe, expect, it } from 'vitest';
import lugares from '../src/data/lugares.json';
import { deLugar, dominio, ORGANIZACIONES, REVISADO, telHref, textoWeb, validar, type Organizacion } from '../src/lib/organizaciones';
import { FESTIVAL_IDS } from '../src/lib/colecciones';

const SLUGS = lugares.map((l) => l.slug);
const org = (over: Partial<Organizacion>): Organizacion => ({ id: 'x', nombre: 'X', fuente: 'https://x.org/', web: 'https://x.org/', lugares: ['a'], ...over });
const errores = (over: Partial<Organizacion>) => validar([org(over)], ['chubut'], ['a']);

describe('organizaciones.json', () => {
  it('is valid, and says when it was checked', () => {
    expect(validar(ORGANIZACIONES, FESTIVAL_IDS, SLUGS)).toEqual([]);
    expect(REVISADO).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
  });

  it('gives every place someone to ask', () => {
    expect(SLUGS.filter((s) => deLugar(s).length === 0)).toEqual([]);
  });
});

describe('validar', () => {
  it('accepts a good entry and names each problem', () => {
    expect(errores({})).toEqual([]);
    expect(errores({ fuente: '' })).toEqual(['x: falta fuente']);
    expect(errores({ web: undefined })).toEqual(['x: sin contacto']);
    expect(errores({ web: 'x.org' })).toEqual(['x: web inválida']);
    expect(errores({ correo: 'x@' })).toEqual(['x: correo inválido']);
    expect(errores({ telefono: '442-0139' })).toEqual(['x: telefono inválido']);
    expect(errores({ lugares: ['b'] })).toEqual(['x: lugar desconocido (b)']);
    expect(errores({ lugares: [], colecciones: ['z'] })).toEqual(['x: colección desconocida (z)']);
    expect(validar([org({}), org({})], [], ['a'])).toEqual(['x: id repetido']);
  });
});

describe('addresses', () => {
  it('dials a landline with its trunk 0, and a mobile, from anywhere', () => {
    expect(telHref('0280 442-0139')).toBe('tel:+542804420139');
    expect(telHref('+54 9 280 482-4263')).toBe('tel:+5492804824263');
  });
  it('names a page inside a bigger site, so two links to one site never read alike', () => {
    expect(textoWeb({ nombre: 'Molino', web: 'https://trevelin.tur.ar/' })).toBe('trevelin.tur.ar');
    expect(textoWeb({ nombre: 'Molino', web: 'https://trevelin.tur.ar/molino' })).toBe('Molino (trevelin.tur.ar)');
  });
  it('shows a page by its domain', () => expect(dominio('https://www.gaiman.tur.ar/x')).toBe('gaiman.tur.ar'));
});
