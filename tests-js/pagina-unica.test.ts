import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, LOCALES, LOCALE_INFO } from '../src/lib/i18n';
import { IDIOMA_KEY, LANG_PARAM, RETIRED_LANGS, isDeep, localizeHref, translateText, withLang, decodeEntities } from '../src/lib/pagina-unica';
import { alternates, url } from '../src/lib/paths';
import { translateHtml, translatedCopies } from '../scripts/paginas_unicas.mjs';

const LANGS = ['cy', 'en', 'zh'];

// The head script of a deep page (src/layouts/Base.astro) that picks the visitor's language, run as the browser runs it.
describe('the language a deep page opens in', () => {
  const base = readFileSync(join(__dirname, '..', 'src', 'layouts', 'Base.astro'), 'utf8');
  const script = base.match(/<script is:inline define:vars=\{\{ key: IDIOMA_KEY, param: LANG_PARAM, tags, def: DEFAULT_LOCALE \}\}>([\s\S]*?)<\/script>/)!;
  const tags = Object.fromEntries(LOCALES.map((l) => [l, LOCALE_INFO[l].tag]));
  function open(search: string, kept: string | null) {
    const html = { lang: 'es-AR', setAttribute: () => {}, classList: { add: () => {}, remove: () => {} } };
    const store = { getItem: () => kept, setItem: (_: string, v: string) => { kept = v; } };
    new Function('location', 'localStorage', 'document', 'setTimeout', 'key', 'param', 'tags', 'def', script[1])(
      { search }, store, { documentElement: html }, () => {}, IDIOMA_KEY, LANG_PARAM, tags, DEFAULT_LOCALE);
    return { lang: html.lang, kept };
  }

  it('is the one asked for, else the last one read, else Spanish', () => {
    expect(open('?l=cy', 'en')).toEqual({ lang: 'cy-AR', kept: 'cy' });
    expect(open('', 'en')).toEqual({ lang: 'en-GB', kept: 'en' });
    expect(open('', null)).toEqual({ lang: 'es-AR', kept: null });
  });

  it('is never one the site no longer has: asked for or kept, it counts as none (#537)', () => {
    for (const l of RETIRED_LANGS) {
      expect(open(`?l=${l}`, null), l).toEqual({ lang: 'es-AR', kept: null });
      expect(open('', l).lang, l).toBe('es-AR');
      expect(open(`?l=${l}`, l).lang, l).toBe('es-AR');
      expect(open(`?l=${l}`, 'cy'), l).toEqual({ lang: 'cy-AR', kept: 'cy' });
    }
  });
});

// docs/reglas.md, rule 4: a deep page is built once, at its Spanish address.
describe('deep pages built once', () => {
  it('knows which pages are deep', () => {
    expect(isDeep('eisteddfod/item/abc/')).toBe(true);
    expect(isDeep('/fuente/0123/#aportes')).toBe(true);
    expect(isDeep('eisteddfod/item/')).toBe(false);
    expect(isDeep('eisteddfod/item/abc.md')).toBe(false);
    expect(isDeep('eisteddfod/chubut/1937/')).toBe(false);
  });

  it('links to a deep page carry the language; other pages get its prefix', () => {
    expect(url('item/abc/', 'cy')).toBe('/eisteddfod/item/abc/?l=cy');
    expect(url('item/abc/#p2', 'zh')).toBe('/eisteddfod/item/abc/?l=zh#p2');
    expect(url('item/abc/', 'es')).toBe('/eisteddfod/item/abc/');
    expect(url('fuente/0123/', 'en')).toBe('/fuente/0123/?l=en');
    expect(url('chubut/1937/', 'cy')).toBe('/cy/eisteddfod/chubut/1937/');
    expect(url('item/abc.md', 'cy')).toBe('/eisteddfod/item/abc.md');
    expect(withLang('/fuente/x/?a=1&l=cy#h', 'en')).toBe('/fuente/x/?a=1&l=en#h');
    expect(withLang('/fuente/x/?l=cy', 'es')).toBe('/fuente/x/');
    expect(alternates('/cy/eisteddfod/item/abc/').map((a) => a.href)).toEqual(['/eisteddfod/item/abc/', '/eisteddfod/item/abc/?l=cy', '/eisteddfod/item/abc/?l=en', '/eisteddfod/item/abc/?l=zh']);
  });

  it('rewrites a deep page’s links for a visitor in another language', () => {
    expect(localizeHref('/eisteddfod/chubut/1937/', 'cy', '', LANGS)).toBe('/cy/eisteddfod/chubut/1937/');
    expect(localizeHref('/eisteddfod/item/x/', 'cy', '', LANGS)).toBe('/eisteddfod/item/x/?l=cy');
    expect(localizeHref('/eisteddfod/datos/documentos.json', 'cy', '', LANGS)).toBe('/eisteddfod/datos/documentos.json');
    expect(localizeHref('/cy/eisteddfod/', 'cy', '', LANGS)).toBe('/cy/eisteddfod/');
    expect(localizeHref('https://example.org/', 'cy', '', LANGS)).toBe('https://example.org/');
    expect(localizeHref('#p2', 'cy', '', LANGS)).toBe('#p2');
    expect(localizeHref('/eisteddfod/', 'es', '', LANGS)).toBe('/eisteddfod/');
  });

  it('swaps labels keeping their spacing, by position when a word translates two ways', () => {
    const dict = { Fuente: 'Ffynhonnell', Normal: ['Normal', 'Normale'], 'Fuente: ': '来源：' };
    expect(translateText('  Fuente\n', dict)).toBe('  Ffynhonnell\n');
    expect(translateText('Fuente: ', dict)).toBe('来源：');
    expect(translateText('Otro', dict)).toBeNull();
    const seen = new Map<string, number>();
    expect([translateText('Normal', dict, seen), translateText('Normal', dict, seen), translateText('Normal', dict, seen)]).toEqual(['Normal', 'Normale', 'Normale']);
    expect(decodeEntities('Mae&#39;r &amp; &lt;b&gt; &#x41;')).toBe("Mae'r & <b> A");
  });

  it('never touches archive text: anything inside an element with its own language', () => {
    const html = '<html lang="es-AR"><head><title>Fuente | Amgueddfa</title></head><body><h2>Fuente</h2><h1 lang="es">Fuente</h1>'
      + '<a href="/eisteddfod/chubut/1937/" aria-label="Fuente">x</a><a href="/eisteddfod/item/y/">y</a>'
      + '<span lang="es-AR" data-idioma-actual>Español</span><a href="/" data-idioma="cy">Cymraeg</a>'
      + '<p data-solo-traducida hidden>Nota</p></body></html>';
    const out = translateHtml(html, { Fuente: 'Ffynhonnell', 'Fuente | Amgueddfa': 'Ffynhonnell | Amgueddfa', Nota: 'Nodyn' }, 'cy');
    expect(out).toContain('<html lang="cy-AR" data-idioma="cy">');
    expect(out).toContain('<title>Ffynhonnell | Amgueddfa</title>');
    expect(out).toContain('<h2>Ffynhonnell</h2><h1 lang="es">Fuente</h1>');
    expect(out).toContain('<a href="/cy/eisteddfod/chubut/1937/" aria-label="Ffynhonnell">');
    expect(out).toContain('<a href="/eisteddfod/item/y/?l=cy">');
    expect(out).toContain('<span lang="cy-AR" data-idioma-actual>Cymraeg</span>');
    expect(out).toContain('<a href="/" data-idioma="cy" aria-current="true">');
    expect(out).toContain('<p data-solo-traducida>Nodyn</p>');
  });
});

// A translated copy the build keeps is a file it uploads: the deploy log says how many (#297).
describe('translated copies the build keeps', () => {
  const SCRIPT = join(__dirname, '..', 'scripts', 'paginas_unicas.mjs');
  const page = (title: string, h1: string, extra = '') => `<!DOCTYPE html><html lang="es-AR"><head><title>${title}</title></head><body><h1>${h1}</h1>${extra}</body></html>`;
  let dist: string;
  const put = (path: string, html: string) => {
    mkdirSync(dirname(join(dist, path)), { recursive: true });
    writeFileSync(join(dist, path), html);
  };
  const run = () => spawnSync(process.execPath, [SCRIPT, dist], { encoding: 'utf8' });
  const fake = (cyCopy: string) => {
    dist = mkdtempSync(join(tmpdir(), 'paginas-unicas-'));
    put('eisteddfod/item/a/index.html', page('Ficha', 'Hola'));
    put('cy/eisteddfod/item/a/index.html', cyCopy);
    // A translated deep page with no Spanish page: nothing to check it against, so it stays.
    put('cy/fuente/b/index.html', page('Ffynhonnell', 'Helo'));
    put('cy/eisteddfod/chubut/1937/index.html', page('Chubut', 'Chubut')); // not a deep page
  };
  afterEach(() => rmSync(dist, { recursive: true, force: true }));

  it('counts the deep pages left in the language folders', () => {
    fake(page('Ffeil', 'Helo'));
    expect(translatedCopies(dist)).toBe(2);
  });

  it('prints how many it kept when the swap reproduces every page', () => {
    fake(page('Ffeil', 'Helo'));
    const r = run();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/1 translated copies removed, 1 kept/);
    expect(translatedCopies(dist)).toBe(1);
  });

  it('prints how many it kept when the swap fails', () => {
    fake(page('Ffeil', 'Helo', '<p>ychwanegol</p>'));
    const r = run();
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/2 translated copies kept/);
  });
});
