import { describe, expect, it } from 'vitest';
import { COLECCIONES, FAMILIA_LIST, FAMILIAS, familia, familiaDe, idsDe, miembros, paises, PRINCIPALES, type Coleccion, type Familia } from '../src/lib/colecciones';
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

  it('the Cwrdd Cystadleuol de Trelew joins with public winners (2026-12-28)', () => {
    expect(familiaDe('trelew')).toBe('otros');
    expect(miembros('otros')).toEqual(expect.arrayContaining(['dolavon', 'gaiman', 'trelew']));
    expect(url('trelew/1959/', 'es')).toBe('/eisteddfod/otros/trelew/1959/');
  });

  it('every group page is listed, with its kind; a collection only joins a listed one', () => {
    for (const f of FAMILIA_LIST) {
      expect(['grupo', 'pais'], f.id).toContain(f.clase);
      if (f.clase === 'pais') expect(f.pais, f.id).toMatch(/^[A-Z]{2}$/);
      expect(COLECCIONES.map((c) => c.id), f.id).not.toContain(f.id);
      expect(f.id).not.toBe('mundo');
    }
    for (const c of COLECCIONES) if (c.familia) expect(familia(c.familia), c.id).toBeDefined();
    expect(familia('otros')?.clase).toBe('grupo');
  });

  it('«Eisteddfodau en el mundo»: a country shows once it has a festival, and lives under its country page', () => {
    expect(paises()).toEqual([]); // none yet: no block on the home, no page
    const fams: Familia[] = [{ id: 'otros', clase: 'grupo' }, { id: 'australia', clase: 'pais', pais: 'AU' }, { id: 'canada', clase: 'pais', pais: 'CA' }];
    const cols = [{ id: 'ballarat', familia: 'australia' }, { id: 'dolavon', familia: 'otros' }] as Coleccion[];
    expect(paises(fams, cols).map((p) => p.id)).toEqual(['australia']);
    expect(url('mundo/', 'es')).toBe('/eisteddfod/mundo/');
    expect(url('mundo/', 'cy')).toBe('/cy/eisteddfod/mundo/');
  });
});
