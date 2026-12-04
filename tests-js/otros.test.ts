import { describe, expect, it } from 'vitest';
import { FAMILIAS, familiaDe, idsDe, miembros, PRINCIPALES } from '../src/lib/colecciones';
import { festivalPath } from '../src/lib/catalog';
import { url } from '../src/lib/paths';

describe('«Otros eisteddfodau»: small festivals grouped under one collection page', () => {
  it('Dolavon is a member of otros; the four large festivals stand alone', () => {
    expect(FAMILIAS).toEqual(['otros']);
    expect(familiaDe('dolavon')).toBe('otros');
    expect(familiaDe('chubut')).toBeNull();
    expect(miembros('otros')).toContain('dolavon');
    expect(PRINCIPALES).toEqual(['chubut', 'juventud', 'mimosa', 'trevelin']);
    expect(idsDe('eisteddfod')).toContain('dolavon'); // still a collection for facts, forms and the database
  });

  it('a member lives at /eisteddfod/otros/<id>/, callers keep writing "<id>/…"', () => {
    expect(url('dolavon/', 'es')).toBe('/eisteddfod/otros/dolavon/');
    expect(url('dolavon/1982/', 'es')).toBe('/eisteddfod/otros/dolavon/1982/');
    expect(url('dolavon/1982/', 'cy')).toBe('/cy/eisteddfod/otros/dolavon/1982/');
    expect(url('otros/', 'es')).toBe('/eisteddfod/otros/');
    expect(url('chubut/1937/', 'es')).toBe('/eisteddfod/chubut/1937/');
    expect(url('contribuir?f=dolavon', 'es')).toBe('/eisteddfod/contribuir?f=dolavon');
    expect(url('general/dolavon/', 'es')).toBe('/eisteddfod/general/dolavon/');
  });

  it('the route parameter of a collection page names its place', () => {
    expect(festivalPath('dolavon')).toBe('otros/dolavon');
    expect(festivalPath('chubut')).toBe('chubut');
  });

  it('Gaiman joins as a second member (2026-12-04)', () => {
    expect(familiaDe('gaiman')).toBe('otros');
    expect(miembros('otros')).toEqual(expect.arrayContaining(['dolavon', 'gaiman']));
    expect(url('gaiman/1982/', 'es')).toBe('/eisteddfod/otros/gaiman/1982/');
  });
});
