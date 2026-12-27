import { siteSources } from '../src/lib/fuentes-site';
import { describe, expect, it } from 'vitest';
import data from '../src/data/fuentes-capturas.json';
import { captura, capturaUrl, type Captura } from '../src/lib/capturas';
import { compactTarget, contributionSourceKey, sourceSlug } from '../src/lib/fuentes';
import { citations, sourceSlug as scriptSlug } from '../scripts/fuentes/paginas.mjs';

const all = data as Record<string, Captura>;

describe('captures of cited pages (#197)', () => {
  it('the scripts name a source page as the site does', () => {
    for (const [url, cs] of citations() as Map<string, any[]>) {
      expect(scriptSlug(url)).toBe(sourceSlug(url));
      for (const c of cs) expect(contributionSourceKey(c)).toBe(url);
    }
  });

  it('every capture belongs to a source page and says what it shows', () => {
    // a page the facts cite, one the archive took a document from, or an archived copy (guardar.mjs --lista)
    const cited = siteSources();
    expect(Object.keys(all).length).toBeGreaterThan(80);
    for (const [slug, c] of Object.entries(all)) {
      expect(cited.has(slug), slug).toBe(true);
      expect(c.titulo.length, slug).toBeGreaterThan(5);
      expect(c.texto.length, slug).toBeGreaterThan(10);
      expect(c.fecha).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(c.w).toBe(420);
      expect(c.h).toBeGreaterThan(50);
    }
  });

  it('a page without one has none', () => {
    expect(captura('00000000000000')).toBeNull();
    expect(capturaUrl('0a')).toBe('https://media.amgueddfa.org/capturas/0a.webp');
  });
});

describe('compactTarget: where the small «fuente» link goes', () => {
  const ref = (href: string | null, original: string | null) => ({ label: 'x', own: true, href, original });
  it('the source page, which outlives the cited one', () => {
    expect(compactTarget(ref('/fuente/a/', 'https://diario.example/1'))).toEqual({ href: '/fuente/a/', external: false });
  });
  it('a page of this site opens directly', () => {
    expect(compactTarget(ref('/fuente/a/', 'https://amgueddfa.org/item/1/'))).toEqual({ href: 'https://amgueddfa.org/item/1/', external: false });
    expect(compactTarget(ref('/fuente/a/', 'https://amgueddfa.org.example/x'))!.href).toBe('/fuente/a/');
  });
  it('the cited page when the build made no source page yet; nothing for a book', () => {
    expect(compactTarget(ref('https://diario.example/1', 'https://diario.example/1'))).toEqual({ href: 'https://diario.example/1', external: true });
    expect(compactTarget(ref(null, null))).toBeNull();
  });
});
