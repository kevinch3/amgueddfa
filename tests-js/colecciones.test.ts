import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import raw from '../src/data/catalog.json';
import videosData from '../src/data/videos.json';
import { COLECCIONES, FESTIVAL_IDS, FORMAS, GRUPOS, PUBLIC_WINNERS, TIPOS, VIDEO_TEXT_FESTIVALS, VISIBILIDADES, YEAR_MIN, coleccion, desdeDe, yearMax } from '../src/lib/colecciones';
import { EISTEDDFOD_SEGMENTS, url } from '../src/lib/paths';
import { LOCALES, LOCALE_INFO } from '../src/lib/i18n';
import { RETIRED_LANGS } from '../src/lib/pagina-unica';
import { CATEGORIES, FESTIVALS, YEAR_MAX } from '../src/lib/contrib';
import { EDITABLE_FESTIVALS } from '../src/lib/transcript-draft';
import { PUBLIC_WINNERS as WINNERS_EXPORT } from '../scripts/export_approved.mjs';
import type { Item } from '../src/lib/types';

const messages = (l: (typeof LOCALES)[number]) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'src', 'i18n', `${LOCALE_INFO[l].tag}.json`), 'utf8'));

// docs/reglas.md, rule 1: a collection exists only as an entry in src/data/colecciones.json.
describe('collection list', () => {
  it('ids are unique, lower-case words, and every field holds a known value', () => {
    const ids = COLECCIONES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of COLECCIONES) {
      expect(c.id).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(GRUPOS, c.id).toContain(c.grupo);
      expect(FORMAS, c.id).toContain(c.forma);
      expect(VISIBILIDADES, c.id).toContain(c.visibilidad_por_defecto);
      expect(c.tipos.length, c.id).toBeGreaterThan(0);
      for (const tp of c.tipos) expect(TIPOS, `${c.id}: ${tp}`).toContain(tp);
      expect(typeof c.ganadores_publicos, c.id).toBe('boolean');
      expect(typeof c.texto_de_videos, c.id).toBe('boolean');
      expect(c.pais, c.id).toMatch(/^[A-Z]{2}$/);
      expect(c.idiomas.length, c.id).toBeGreaterThan(0);
      for (const l of c.idiomas) expect(l, c.id).toMatch(/^[a-z]{2}$/);
      if (c.desde !== undefined) expect(c.desde, c.id).toBeGreaterThanOrEqual(YEAR_MIN);
    }
  });

  it('a collection id never collides with a page of its group or a language', () => {
    for (const c of COLECCIONES) {
      expect(['item', 'general', 'buscar', 'tareas', 'ranking', 'contribuir', 'datos', 'fuente', 'articulos', 'mundo', 'otros', 'prensa', 'eisteddfod'], c.id).not.toContain(c.id);
      expect([...LOCALES, ...RETIRED_LANGS] as readonly string[], c.id).not.toContain(c.id);
    }
  });

  // Rule 3: a type is translated in every language before any record uses it.
  it('every type and every collection has its name in every language', () => {
    for (const l of LOCALES) {
      const m = messages(l);
      for (const tp of TIPOS) expect(m.categorias?.[tp], `${l} categorias.${tp}`).toBeTruthy();
      for (const c of COLECCIONES) {
        expect(m.festivales?.[c.id], `${l} festivales.${c.id}`).toBeTruthy();
        expect(m.festivales_cy?.[c.id], `${l} festivales_cy.${c.id}`).toBeTruthy();
        if (c.grupo === 'eisteddfod') expect(m.festivales_corto?.[c.id], `${l} festivales_corto.${c.id}`).toBeTruthy();
      }
    }
  });

  it('every catalog item and video belongs to a listed collection, with a type that collection uses', () => {
    for (const i of (raw as { items: Item[] }).items) {
      const c = coleccion(i.coleccion);
      expect(c, i.id).toBeDefined();
      expect(c!.tipos, `${i.id} ${i.tipo}`).toContain(i.tipo);
    }
    for (const v of (videosData as { videos: { id: string; coleccion: string }[] }).videos) {
      expect(coleccion(v.coleccion)?.tipos, v.id).toContain('video');
    }
  });

  it('the coleccion lists of the site and the scripts all come from it', () => {
    expect(FESTIVALS).toEqual(FESTIVAL_IDS);
    expect(FESTIVAL_IDS).toEqual(['chubut', 'dolavon', 'gaiman', 'juventud', 'mimosa', 'trelew', 'trevelin']);
    expect([...PUBLIC_WINNERS]).toEqual(['chubut', 'trelew', 'trevelin']);
    expect(WINNERS_EXPORT).toEqual([...PUBLIC_WINNERS]);
    expect([...EDITABLE_FESTIVALS]).toEqual([...VIDEO_TEXT_FESTIVALS]);
    for (const f of FESTIVAL_IDS) expect(EISTEDDFOD_SEGMENTS.has(f), f).toBe(true);
    expect(url('chubut/1937/', 'es')).toBe('/eisteddfod/chubut/1937/');
  });

  it('a press collection lives under /prensa/, and is not one of the festivals', () => {
    expect(coleccion('y-drafod')).toMatchObject({ grupo: 'prensa', forma: 'numeros', tipos: ['prensa'] });
    expect(FESTIVAL_IDS).not.toContain('y-drafod');
    expect(EISTEDDFOD_SEGMENTS.has('y-drafod')).toBe(false);
    expect(url('y-drafod/', 'es')).toBe('/prensa/y-drafod/');
    expect(url('y-drafod/1913/', 'cy')).toBe('/cy/prensa/y-drafod/1913/');
    expect(url('prensa/', 'es')).toBe('/prensa/');
  });

  it('year bounds: never a fixed last year, a floor per collection (#257)', () => {
    expect(yearMax(new Date('2027-01-01T12:00:00Z'))).toBe(2028);
    expect(YEAR_MAX).toBe(new Date().getFullYear() + 1);
    expect(desdeDe('chubut')).toBe(1865);
    expect(desdeDe('no-such')).toBe(YEAR_MIN);
    expect(YEAR_MIN).toBe(1850);
  });

  it("the contribution form's categories are the document types every coleccion uses", () => {
    for (const c of COLECCIONES.filter((x) => x.grupo === 'eisteddfod')) for (const cat of CATEGORIES) expect(c.tipos, `${c.id} ${cat}`).toContain(cat);
    expect(CATEGORIES).toEqual(['programa', 'programa-del-dia', 'preliminares', 'bases', 'resultados', 'otros']);
  });
});
