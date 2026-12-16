import { describe, expect, it } from 'vitest';
import { agrupar, lineasAntesDelCuerpo, shortcodesComoEnlaces, deAnio, parseShortcode, parseTime, readingMinutes, renderArticulo, version, type ArchivoCtx, type Articulo, type ArticuloData, type Lang } from '../src/lib/articulos';

const ctx: ArchivoCtx = {
  item: (id) => (id === 'aaaaaaaaaaaa' ? { title: 'Programa <1954>', href: '/eisteddfod/item/aaaaaaaaaaaa/', thumb: '/t.jpg', meta: 'Chubut · 1954' } : null),
  video: (id) => (id === 'dQw4w9WgXcQ' ? { title: 'Video', meta: 'Canal', thumb: '/v.jpg', href: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }
    : id === '0123456789ab' ? { title: 'Propio', meta: 'R', thumb: '/p.webp', href: 'https://media.amgueddfa.org/video/0123456789ab/video.mp4' } : null),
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
    expect(parseShortcode('video:0123456789ab@1:35')).toEqual({ kind: 'video', id: '0123456789ab', start: 95 });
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

const A = (slug: string, d: Partial<ArticuloData>, lang: Lang = 'es'): Articulo => ({ slug, lang, file: `${slug}.md`, body: '', data: { title: slug, autor: 'M', fecha: new Date('2026-01-01'), lang, resumen: 'r', borrador: false, ...d } });

describe('articulos: groups, versions, years', () => {
  it('agrupar: translations attach, drafts hidden, newest first', () => {
    const g = agrupar([A('a', { fecha: new Date('2026-01-01'), periodo: { desde: 1935, hasta: 1965 } }), A('a', { traducidoDe: 'es' }, 'en'), A('b', { fecha: new Date('2026-06-01'), ediciones: [{ coleccion: 'chubut', year: 1954 }] }), A('c', { borrador: true, periodo: { desde: 1, hasta: 2 } })], false);
    expect(g.map((x) => x.slug)).toEqual(['b', 'a']);
    expect(g[1].translations.en?.lang).toBe('en');
  });

  it('agrupar: drafts kept when asked', () => {
    expect(agrupar([A('c', { borrador: true, periodo: { desde: 1, hasta: 2 } })], true).map((x) => x.slug)).toEqual(['c']);
  });

  it('agrupar: a translation without original throws', () => {
    expect(() => agrupar([A('z', { traducidoDe: 'es' }, 'en')], true)).toThrow(/z/);
  });

  it('agrupar: two originals throw', () => {
    expect(() => agrupar([A('z', {}), A('z', {}, 'en')], true)).toThrow(/z/);
  });

  it('version: falls back to original, never marks it translated', () => {
    const [g] = agrupar([A('a', { periodo: { desde: 1, hasta: 2 } }), A('a', { traducidoDe: 'es' }, 'en')], true);
    expect(version(g, 'en')).toEqual({ a: g.translations.en, traducida: true });
    expect(version(g, 'zh')).toEqual({ a: g.original, traducida: false });
    expect(version(g, 'es')).toEqual({ a: g.original, traducida: false });
  });

  it('deAnio: period covers empty years; ediciones match exactly', () => {
    const g = agrupar([A('p', { periodo: { desde: 1935, hasta: 1965 } }), A('e', { ediciones: [{ coleccion: 'chubut', year: 1954 }] })], true);
    expect(deAnio(g, 'trevelin', 1950).map((x) => x.slug)).toEqual(['p']);
    expect(deAnio(g, 'chubut', 1954).map((x) => x.slug).sort()).toEqual(['e', 'p']);
    expect(deAnio(g, 'chubut', 1966)).toEqual([]);
  });
});

describe('articulos: markdown twin links', () => {
  it('shortcodesComoEnlaces turns shortcodes into plain links', () => {
    expect(shortcodesComoEnlaces('[[item:aaaaaaaaaaaa]]', ctx)).toBe('[Programa <1954>](/eisteddfod/item/aaaaaaaaaaaa/)');
    expect(shortcodesComoEnlaces('[[fuente:https://bbc.co.uk/x | Doc]]', ctx)).toBe('Doc (https://bbc.co.uk/x)');
    expect(shortcodesComoEnlaces('Ver [[edicion:chubut/1954]].', ctx)).toBe('Ver [Eisteddfod del Chubut 1954](/eisteddfod/chubut/1954/).');
    expect(shortcodesComoEnlaces('[[video:dQw4w9WgXcQ@12:30]]', ctx)).toBe('[Video](https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=750s)');
  });
  it('leaves fenced code alone', () => {
    expect(shortcodesComoEnlaces('```\n[[item:aaaaaaaaaaaa]]\n```', ctx)).toBe('```\n[[item:aaaaaaaaaaaa]]\n```');
  });
});

describe('articulos: error lines match the file', () => {
  it('lineasAntesDelCuerpo counts the header and any blank lines the loader trimmed', () => {
    const raw = '---\ntitle: x\n---\n\nUno\n[[item:b]]\n';
    expect(lineasAntesDelCuerpo(raw, 'Uno\n[[item:b]]\n')).toBe(4);
    expect(lineasAntesDelCuerpo(raw, '\nUno\n[[item:b]]\n')).toBe(3);
    expect(lineasAntesDelCuerpo('sin encabezado', 'otro')).toBe(0);
  });
});

describe('articulos: final review fixes', () => {
  it('an edicion at the start of a line stays in its paragraph, markdown processed', () => {
    const html = renderArticulo('[[edicion:chubut/1954]] fue *muy* importante\ny siguió.', 'x.md', ctx);
    expect(html).toContain('<p><a href="/eisteddfod/chubut/1954/">Eisteddfod del Chubut 1954</a> fue <em>muy</em> importante');
    expect(html).not.toContain('<!--');
  });

  it('an unclosed or bracket-broken shortcode is an error, not literal text', () => {
    expect(() => renderArticulo('[[item:aaaaaaaaaaaa]', 'x.md', ctx)).toThrow(/x\.md:1: .*sin cerrar/);
    expect(() => renderArticulo('[[fuente:https://x.org | Recorte [sic] del diario]]', 'x.md', ctx)).toThrow(/x\.md:1:/);
  });

  it('a draft translation is left out unless drafts are included', () => {
    const list = [A('a', { periodo: { desde: 1, hasta: 2 } }), A('a', { traducidoDe: 'es', borrador: true }, 'cy')];
    expect(agrupar(list, false)[0].translations.cy).toBeUndefined();
    expect(agrupar(list, true)[0].translations.cy?.lang).toBe('cy');
  });

  it('a self-hosted video card links to its time with #t=, not &t=', () => {
    const html = renderArticulo('[[video:0123456789ab@1:35]]', 'a.md', ctx);
    expect(html).toContain('href="https://media.amgueddfa.org/video/0123456789ab/video.mp4#t=95"');
    expect(renderArticulo('[[video:dQw4w9WgXcQ@1:35]]', 'a.md', ctx)).toContain('watch?v=dQw4w9WgXcQ&amp;t=95s');
  });
});
