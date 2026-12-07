import { describe, expect, it } from 'vitest';
import { parseShortcode, parseTime, readingMinutes, renderArticulo, type ArchivoCtx } from '../src/lib/articulos';

const ctx: ArchivoCtx = {
  item: (id) => (id === 'aaaaaaaaaaaa' ? { title: 'Programa <1954>', href: '/eisteddfod/item/aaaaaaaaaaaa/', thumb: '/t.jpg', meta: 'Chubut · 1954' } : null),
  video: (id) => (id === 'dQw4w9WgXcQ' ? { title: 'Video', meta: 'Canal', thumb: '/v.jpg', href: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } : null),
  edicion: (c, y) => (c === 'chubut' && y === 1954 ? { href: '/eisteddfod/chubut/1954/', label: 'Eisteddfod del Chubut 1954' } : null),
  t: (key, vars) => key + (vars ? JSON.stringify(vars) : ''),
};

describe('articulos: shortcodes and rendering', () => {
  it('parseTime', () => {
    expect(parseTime('12:30')).toBe(750);
    expect(parseTime('1:02:03')).toBe(3723);
    expect(parseTime('12:75')).toBeNaN();
    expect(parseTime('abc')).toBeNaN();
  });

  it('parseShortcode shapes', () => {
    expect(parseShortcode('item:aaaaaaaaaaaa')).toEqual({ kind: 'item', id: 'aaaaaaaaaaaa' });
    expect(parseShortcode('video:dQw4w9WgXcQ@12:30')).toEqual({ kind: 'video', id: 'dQw4w9WgXcQ', start: 750 });
    expect(parseShortcode('fuente:https://bbc.co.uk/x | Documental BBC (1957)')).toEqual({ kind: 'fuente', url: 'https://bbc.co.uk/x', desc: 'Documental BBC (1957)' });
    expect(parseShortcode('edicion:chubut/1954')).toEqual({ kind: 'edicion', coleccion: 'chubut', year: 1954 });
    expect(parseShortcode('foto:x')).toBeNull();
  });

  it('renders cards and markdown', () => {
    const html = renderArticulo('# T\n\nTexto *ok*.\n\n[[item:aaaaaaaaaaaa]]\n\nVer [[edicion:chubut/1954]].\n\n[[video:dQw4w9WgXcQ@12:30]]\n', 'a.md', ctx);
    expect(html).toContain('<em>ok</em>');
    expect(html).toContain('class="art-embed"');
    expect(html).not.toMatch(/<p>\s*<a class="art-embed"/);
    expect(html).toContain('href="/eisteddfod/chubut/1954/"');
    expect(html).toContain('data-start="750"');
    expect(html).toContain('data-videos');
  });

  it('fuente URL is not autolinked into the shortcode', () => {
    const html = renderArticulo('[[fuente:https://bbc.co.uk/x | Doc]]', 'a.md', ctx);
    expect(html).toContain('class="art-fuente"');
    expect(html).toContain('href="https://bbc.co.uk/x"');
    expect(html).not.toContain('[[');
  });

  it('collects every error with file:line', () => {
    expect(() => renderArticulo('ok\n\n[[item:bbbbbbbbbbbb]]\n\n[[video:dQw4w9WgXcQ@12:75]]', 'x.md', ctx)).toThrow(/x\.md:3:.*x\.md:5:/s);
  });

  it('lineOffset shifts reported lines', () => {
    expect(() => renderArticulo('[[item:bbbbbbbbbbbb]]', 'x.md', ctx, 10)).toThrow(/x\.md:11: documento inexistente/);
  });

  it('block shortcode mid-sentence is an error', () => {
    expect(() => renderArticulo('ver [[item:aaaaaaaaaaaa]] acá', 'x.md', ctx)).toThrow(/x\.md:1: .*solo en su línea/);
  });

  it('unknown shortcode is an error', () => {
    expect(() => renderArticulo('[[foto:x]]', 'x.md', ctx)).toThrow(/x\.md:1: shortcode desconocido/);
  });

  it('shortcodes in fenced code stay literal', () => {
    const html = renderArticulo('```\n[[item:bbbbbbbbbbbb]]\n```', 'x.md', ctx);
    expect(html).toContain('[[item:bbbbbbbbbbbb]]');
  });

  it('escapes titles and descriptions', () => {
    const html = renderArticulo('[[fuente:https://x.org | <b>a & "b"</b>]]', 'x.md', ctx);
    expect(html).toContain('&lt;b&gt;a &amp; &quot;b&quot;&lt;/b&gt;');
    expect(renderArticulo('[[item:aaaaaaaaaaaa]]', 'x.md', ctx)).toContain('Programa &lt;1954&gt;');
  });

  it('readingMinutes', () => {
    expect(readingMinutes('palabra '.repeat(401))).toBe(3);
    expect(readingMinutes('')).toBe(1);
  });
});
