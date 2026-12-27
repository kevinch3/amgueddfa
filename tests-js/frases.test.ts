import { describe, expect, it } from 'vitest';
import { FRASES, frasesDe } from '../src/lib/frases';

describe('sentences quoted from social network posts (#458)', () => {
  it('each one has its author, its day and few words', () => {
    for (const [url, fs] of Object.entries(FRASES)) {
      expect(url).toMatch(/^https:\/\/www\.facebook\.com\//);
      expect(fs.length, url).toBeGreaterThan(0);
      for (const f of fs) {
        expect(f.autor.length, url).toBeGreaterThan(3);
        expect(f.fecha, url).toMatch(/^\d{4}-\d\d-\d\d$/);
        expect(['es', 'cy']).toContain(f.lang);
        expect(f.texto.length, url).toBeGreaterThan(15);
        expect(f.texto.length, url).toBeLessThan(500);
      }
    }
  });
  it('a source without one has none', () => {
    expect(frasesDe(null)).toEqual([]);
    expect(frasesDe('https://example.org/')).toEqual([]);
  });
});
