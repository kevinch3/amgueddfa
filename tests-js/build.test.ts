import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { escapeHtml } from '../src/lib/articulos';
import raw from '../src/data/catalog.json';
import approved from '../data/approved/contributions.json';
import editionsData from '../data/approved/editions.json';
import { editionCover, festivalPath, numeros, referencias, undocumented, yearRange } from '../src/lib/catalog';
import { splitFuente, type Contribution } from '../src/lib/contrib';
import { anos, cobertura, fichaEdicion, grupos, paginaDeAno, vista } from '../src/lib/anos';
import { decades } from '../src/lib/timeline';
import { applyVideoReports, videoUrl, type Video } from '../src/lib/videos';
import { editionVideos } from '../src/lib/videos-data';
import videosData from '../src/data/videos.json';
import { transcribedIds, transcriptionDoc } from '../src/lib/transcripciones';
import { PUBLIC_WINNERS, winnerIds, winnersDoc } from '../src/lib/ganadores';
import { festivalSummary, rollOfHonour, type EditionRow } from '../src/lib/festival';
import { applyTags } from '../src/lib/tags';
import type { FestivalSlug, Item } from '../src/lib/types';
import { MEDIA_BASE, collectionPrefix } from '../src/lib/paths';
import { RETIRED_LANGS, decodeEntities, isDeep } from '../src/lib/pagina-unica';
import { cuando, enlaceParte, leible, personas } from '../src/lib/cartas';
import { enPortada, hayLista, historias } from '../src/lib/historias';
import { anosDe, iguales, legibles, paginasPendientes, piezas, porMes, prensaAbierta, textoDe } from '../src/lib/prensa';
import { claveDe, cuantosNumeros } from '../src/lib/prensa-rotulos';
import type { SearchYear } from '../src/lib/prensa-search';
import { fold } from '../src/lib/video-transcript';
import { itemHref } from '../src/lib/enlace';
import { deepPages, readDict, translateHtml } from '../scripts/paginas_unicas.mjs';
import { FESTIVAL_IDS, coleccion, familiaDe } from '../src/lib/colecciones';
import { DEFAULT_LOCALE, LOCALES, LOCALE_INFO, setLocale, t } from '../src/lib/i18n';
import { CLAIM, EVALUATED, WCAG } from '../src/lib/accesibilidad';
import { AJUSTES, OPCIONES } from '../src/lib/lectura';
import { CABECERA_KEY, dibujarCabecera } from '../src/lib/cabecera';
import { frasesDe } from '../src/lib/frases';
import { siteSources } from '../src/lib/fuentes-site';
import { isPublic } from '../src/lib/visibilidad';
import { LUGARES, VISTAS } from '../src/lib/lugares';
import { BARCOS, CAPITULOS, esLibro, llenar, naves, repetidas, textos } from '../src/lib/barcos';
import { DATOS as PLEBISCITO, SIN_JS } from '../src/lib/plebiscito';
import { LISTAS_DIARIOS } from '../src/lib/barcos/listas';
import { PASAJEROS, sucesos } from '../src/lib/barcos/pasajeros';
import { valores } from '../src/lib/barcos/valores';
import { deLugar, ORGANIZACIONES, telHref } from '../src/lib/organizaciones';
import { loadEnv } from 'vite';

const DIST = join(__dirname, '..', 'dist');
const everything = (raw as { items: Item[] }).items;
// Documents; the issues of press collections have their own pages (the press case below).
const catalog = everything.filter((i) => !i.numero);
// Where items sit once approved corrections (tags) apply, as the pages see them.
const placed = applyTags(catalog, approved as any[]);
const FESTIVALS: FestivalSlug[] = [...FESTIVAL_IDS];
const festivalName: Record<FestivalSlug, string> = { chubut: 'Eisteddfod del Chubut', dolavon: 'Eisteddfod de Dolavon', gaiman: 'Minieisteddfod de Gaiman', juventud: 'Eisteddfod de la Juventud', mimosa: 'Eisteddfod Mimosa Porth Madryn', trelew: 'Cwrdd Cystadleuol de Trelew', trevelin: 'Eisteddfod de Trevelin' };
/**
 * Where a page or file of the Eisteddfod archive is built since it moved under
 * /eisteddfod/ (#189): "chubut/1937/index.html" → "eisteddfod/chubut/1937/index.html",
 * "cy/item/x/index.html" → "cy/eisteddfod/item/x/index.html", "index.html" → the
 * archive home. Site-wide paths stay as they are.
 */
const at = (p: string): string => {
  const parts = p.replace(/^\/+/, '').split('/');
  const lead = LOCALES.includes(parts[0] as never) && parts[0] !== DEFAULT_LOCALE ? [parts.shift()!] : [];
  const first = parts[0] ?? '';
  const moved = first === 'index.html' ? parts.length === 1 : first !== '' && collectionPrefix(first) !== '';
  // A small festival lives under its group page («Otros eisteddfodau»): dolavon/1985/ → otros/dolavon/1985/.
  const fam = familiaDe(first);
  return [...lead, ...(moved ? ['eisteddfod'] : []), ...(fam ? [fam] : []), ...parts].join('/');
};

const distPath = (...parts: string[]) => join(DIST, at(join(...parts)));
const OTHER_LANGS = LOCALES.filter((l) => l !== DEFAULT_LOCALE) as string[];
const dicts = new Map<string, Record<string, string | string[]>>();
/**
 * A translated deep page (docs/reglas.md, rule 4) is not a file: the visitor's browser
 * builds it from the Spanish page with the build's dictionary, by the rules the build
 * checked against every translated render (scripts/paginas_unicas.mjs).
 */
function deepIn(rel: string): string | null {
  const parts = rel.split('/');
  if (!OTHER_LANGS.includes(parts[0])) return null;
  const rest = parts.slice(1).join('/');
  if (!isDeep(rest.replace(/index\.html$/, ''))) return null;
  if (!dicts.has(parts[0])) dicts.set(parts[0], readDict(DIST, parts[0]));
  return translateHtml(readFileSync(join(DIST, rest), 'utf8'), dicts.get(parts[0])!, parts[0]);
}
const read = (p: string) => {
  const rel = at(p);
  return deepIn(rel) ?? readFileSync(join(DIST, rel), 'utf8');
};
/** Every built HTML page (media excluded). */
const htmlFiles = (d = DIST): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? (n === 'media' ? [] : htmlFiles(p)) : n.endsWith('.html') ? [p] : [];
  });

// Same rule the pages use (catalog + approved material), tested on its own in catalog.test.ts.
const range = (f: FestivalSlug): [number, number] => yearRange(f);

describe('static build', () => {
  beforeAll(() => {
    // Vitest exports BASE_URL/MODE/DEV/PROD/SSR into process.env; a child Astro build
    // would pick them up and drop the site base, so build with a clean env.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([k]) => !/^(BASE_URL|MODE|DEV|PROD|SSR|VITEST.*|TEST)$/.test(k)),
    );
    execSync('npm run build', { cwd: join(__dirname, '..'), stdio: 'pipe', maxBuffer: 256 * 1024 * 1024, env: { ...env, NODE_ENV: 'production' } });
  }, 300_000);

  it('the built site stays under the size budget (docs/reglas.md, rule 6)', async () => {
    // The build's last step (scripts/presupuesto.mjs) fails on the same rule; tested alone in presupuesto.test.ts.
    const { measure, overBudget } = await import('../scripts/presupuesto.mjs');
    expect(overBudget(measure(DIST).total)).toEqual([]);
  });

  it('every page can be shared: a picture that exists and a description that is not the site\'s general one (docs/reglas.md)', () => {
    const malas: string[] = [];
    for (const f of htmlFiles()) {
      const html = readFileSync(f, 'utf8');
      if (!html.includes('property="og:title"')) continue; // a redirect, not a page
      const p = f.slice(DIST.length + 1);
      const imagen = html.match(/<meta property="og:image" content="(https:\/\/[^"]+)"/)?.[1];
      const texto = html.match(/<meta property="og:description" content="([^"]*)"/)?.[1];
      if (!imagen || !texto) malas.push(`${p}: no picture or description`);
      else if (!imagen.startsWith(MEDIA_BASE) && !existsSync(join(DIST, decodeURIComponent(new URL(imagen).pathname)))) malas.push(`${p}: ${imagen} is not in the site`);
      if (!html.includes('name="robots" content="noindex"')) {
        const l = LOCALES.find((x) => x !== DEFAULT_LOCALE && p.startsWith(`${x}/`)) ?? DEFAULT_LOCALE;
        setLocale(l);
        if (texto === t('sitio.descripcion')) malas.push(`${p}: the site's general description`);
      }
    }
    setLocale(DEFAULT_LOCALE);
    expect(malas.slice(0, 20)).toEqual([]);
  });

  it('the header carries the signed-out session link in its HTML, so filling it on load does not shift the page (#173)', () => {
    // #sesion used to be empty until session.ts filled it after the first paint; on a desktop screen its width
    // pushed the header menus to a second row and the whole page down 52 px (CLS 0.61, Web Analytics 2026-11-25).
    for (const l of LOCALES) {
      const html = read(l === DEFAULT_LOCALE ? 'index.html' : `${l}/index.html`);
      setLocale(l);
      const m = html.match(/<div id="sesion"[^>]*>([\s\S]*?)<\/div>/);
      expect(m?.[1] ?? '', l).toMatch(new RegExp(`<a [^>]*class="sesion-link"[^>]*>${t('sesion.ingresar')}</a>`));
    }
    setLocale(DEFAULT_LOCALE);
  });

  it('a signed-in header is drawn before the first paint, by a script in <head> that never waits for the stylesheet (#173)', () => {
    // Drawn by session.ts after the first paint, the signed-in row (name, points, Administrar, Salir) pushed the
    // menus to a second row and the page down 49 px (CLS 0.62 on a desktop screen, 0.08 on a phone).
    const script = `<script>${dibujarCabecera()}</script>`;
    // The museum hub, the archive home, a few other pages and languages, as built.
    const pages = ['index.html', 'eisteddfod/index.html', 'buscar/index.html', 'cookies/index.html', 'cy/index.html', 'en/eisteddfod/index.html'];
    for (const p of pages) {
      const html = readFileSync(join(DIST, p), 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      expect(head.indexOf(script), p).toBeGreaterThan(-1);
      expect(head.indexOf(script), p).toBeLessThan(head.indexOf('rel="stylesheet"'));
      expect(html.indexOf('id="sesion"'), p).toBeGreaterThan(head.length);
    }
    expect(read('cookies/index.html')).toContain(CABECERA_KEY);
  });

  it('the footer keeps the line of its "Último cambio" from the first paint, out of sight until it is written (#173)', () => {
    // Added after the first paint, it made the footer taller; on a short page the footer sits at the bottom, so it moved.
    for (const p of ['index.html', 'buscar/index.html', 'cy/index.html']) {
      const html = readFileSync(join(DIST, p), 'utf8');
      expect(html, p).toMatch(/<p id="ultimo-cambio"[^>]* hidden>(&nbsp;|\u00a0)<\/p>/);
      expect(html.slice(0, html.indexOf('</head>')), p).toContain('<noscript><style>.site-foot #ultimo-cambio[hidden] { display: none; }</style></noscript>');
    }
    const css = readdirSync(join(DIST, '_astro')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(DIST, '_astro', f), 'utf8')).join('\n');
    const rule = css.match(/#ultimo-cambio\[hidden\]\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toMatch(/display:\s*block/);
    expect(rule).toMatch(/visibility:\s*hidden/);
  });

  it('the search tabs and the room for the search box are in the first paint, not added after it (#173)', () => {
    const html = read('buscar/index.html');
    const tabs = html.match(/<div [^>]*data-buscar-tabs[^>]*>/)?.[0] ?? '';
    expect(tabs).not.toBe('');
    expect(tabs).not.toMatch(/\shidden/);
    // Without scripts the tabs do nothing, so they stay out of sight.
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head).toContain('<noscript><style>div[data-buscar-tabs] { display: none; }</style></noscript>');
    const css = readdirSync(join(DIST, '_astro')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(DIST, '_astro', f), 'utf8')).join('\n');
    // Pagefind's box: 64px × --pagefind-ui-scale 0.8 (the minifier writes 51.2px).
    expect(css + html).toMatch(/#buscador\s*\{[^}]*min-height:\s*(51\.2px|calc\(64px\s*\*\s*0?\.8\))/);
  });

  it('the Eisteddfod archive lives under /eisteddfod/, the root is the museum hub, old addresses forward (#189)', () => {
    const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
    // The hub links the collection; the archive home is the album of years.
    expect(raw('index.html')).toContain('href="/eisteddfod/"');
    expect(raw('index.html')).not.toContain('data-album');
    expect(raw('eisteddfod/index.html')).toContain('data-album');
    expect(raw('cy/index.html')).toContain('href="/cy/eisteddfod/"');
    // Every built archive page has a forwarding page at its old address, in every language.
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
    let checked = 0;
    for (const l of LOCALES) {
      const root = join(DIST, ...(l === DEFAULT_LOCALE ? [] : [l]), 'eisteddfod');
      for (const file of walk(root)) {
        const rel = file.slice(root.length + 1);
        if (rel === 'index.html') continue; // the old home is the hub now
        if (/^\d{4}\//.test(rel)) { // a year's page is newer than the move: nothing forwards to it
          expect(existsSync(join(DIST, ...(l === DEFAULT_LOCALE ? [] : [l]), rel)), rel).toBe(false);
          continue;
        }
        if (rel.endsWith('.html') && readFileSync(file, 'utf8').includes('location.replace(')) continue; // itself a forwarding page (a festival that moved under «Otros»)
        const old = join(DIST, ...(l === DEFAULT_LOCALE ? [] : [l]), rel);
        expect(existsSync(old), old).toBe(true);
        checked++;
      }
    }
    // Translated deep pages are not built (rule 4): the 404 page forwards their old addresses.
    expect(checked).toBeGreaterThan(4000);
    const stub = raw('chubut/1937/index.html');
    expect(stub).toContain('location.replace("/eisteddfod/chubut/1937/" + location.search + location.hash)');
    expect(stub).toContain('<link rel="canonical" href="https://amgueddfa.org/eisteddfod/chubut/1937/">');
    expect(stub).toContain('<meta name="robots" content="noindex">');
    expect(raw('item/' + catalog.find((i) => !i.restricted)!.id + '/index.html')).toContain('location.replace("/eisteddfod/item/');
    // A translated deep page is not built (rule 4): the 404 page sends its old and new addresses to the Spanish page with ?l=.
    expect(existsSync(join(DIST, 'cy', 'item', catalog.find((i) => !i.restricted)!.id))).toBe(false);
    expect(raw('404.html')).toContain('q.set(param, lead)');
    // Files cannot forward: open data and Markdown twins are copied, byte for byte.
    expect(raw('datos/ediciones.json')).toBe(raw('eisteddfod/datos/ediciones.json'));
    expect(raw('chubut/1937.md')).toBe(raw('eisteddfod/chubut/1937.md'));
    // Pages link straight to the new addresses, never through a forwarding page.
    const OLD = /href="\/(?:[a-z]{2}\/)?(?:chubut|juventud|mimosa|trevelin|item|general|tareas|ranking|contribuir|datos)[/"?#]/;
    for (const p of ['eisteddfod/index.html', 'eisteddfod/chubut/1937/index.html', 'cy/eisteddfod/chubut/index.html', 'ingresar/index.html', 'objetivos/index.html', 'index.html']) {
      expect(raw(p), p).not.toMatch(OLD);
    }
    // A missing old-shaped address still finds its way (404 fallback).
    expect(raw('404.html')).toContain("'eisteddfod/'");
  });

  it('edition page lists its programa with media', () => {
    const html = read('chubut/2024/index.html');
    expect(html).toContain('Programa');
    expect(html).toContain('media/');
  });

  it('page images open in the shared lightbox, falling back to the image link', () => {
    const item = catalog.find((i) => !i.restricted && (i.pages ?? 0) > 1 && i.formato === 'pdf');
    expect(item).toBeDefined();
    const html = read(`item/${item!.id}/index.html`);
    expect(html).toContain('data-lb-hash');
    const links = html.match(/<a[^>]*class="page-btn"[^>]*>/g) ?? [];
    expect(links.length).toBe(item!.pages);
    for (const a of links) {
      expect(a).toContain('data-lb="item"');
      expect(a).toMatch(/href="https?:\/\/[^"]+\.webp"/);
    }
    expect(html).not.toContain('<dialog'); // built on first use by lightbox.ts
  });

  it('a document filed as several images is read as one run of pages from any of them', () => {
    const ids = ['65a7ca076a8a', '7338abc7d1fd', 'f50b80faa5fb', '754ddafad9e3', '7422abadd75f']; // Dolavon 1985: cover, two spreads, two text pages
    for (const id of ids) {
      const html = read(`item/${id}/index.html`);
      const links = html.match(/<a[^>]*class="page-btn"[^>]*>/g) ?? [];
      expect(links.map((a) => /media\/([0-9a-f]{12})\//.exec(a)?.[1]), id).toEqual(ids);
      expect(html).toContain('5/5');
    }
    expect(read(`item/${ids[1]}/index.html`)).toContain('data-here');
    expect(read(`item/${ids[0]}/index.html`)).not.toContain('data-here');
  });

  it('«Otros eisteddfodau» gathers the small festivals; Dolavon lives under it and its old address forwards', () => {
    const hub = read('otros/index.html');
    expect(hub).toContain('href="/eisteddfod/otros/dolavon/"');
    expect(hub).toContain('href="/eisteddfod/otros/dolavon/1985/"');
    expect(existsSync(distPath('otros/dolavon/1985/index.html'))).toBe(true);
    const ed = read('otros/dolavon/1985/index.html');
    expect(ed).toMatch(/<nav class="crumbs"[\s\S]*href="\/eisteddfod\/otros\/"[\s\S]*href="\/eisteddfod\/otros\/dolavon\/"/);
    expect(readFileSync(join(DIST, 'eisteddfod/dolavon/1985/index.html'), 'utf8')).toContain('location.replace("/eisteddfod/otros/dolavon/1985/"');
    const home = read('index.html');
    expect(home).toContain('href="/eisteddfod/otros/"');
    expect(home).not.toContain('id="fest-dolavon"');
  });

  it('articles: a published one is in the menu and on its year page, with its winners; drafts are nowhere', () => {
    expect(existsSync(distPath('articulos/los-anos-sin-eisteddfod/index.html'))).toBe(false);
    const art = readFileSync(distPath('articulos/del-tren-al-gorsedd-1904/index.html'), 'utf8');
    expect(art).toContain('por <strong>Meirion Griffiths</strong>');
    expect(art.match(/class="art-datos"/g)).toHaveLength(2);
    const y1904 = readFileSync(distPath('chubut/1904/index.html'), 'utf8');
    expect(y1904).toContain('href="/eisteddfod/articulos/del-tren-al-gorsedd-1904/"');
    expect(y1904).toMatch(/<dt>Soprano<\/dt>\s*<dd>Myfanwy Evans<\/dd>/);
    const y1954 = readFileSync(distPath('chubut/1954/index.html'), 'utf8');
    expect(y1954).not.toContain('Artículos sobre este período');
    expect(y1954).toContain('href="/eisteddfod/articulos/"');
  });

  it('trevelin 2011 edition exists', () => {
    expect(existsSync(distPath('trevelin/2011/index.html'))).toBe(true);
  });

  it('every catalog id has an item page', () => {
    const missing = catalog.filter((i) => !existsSync(distPath('item', i.id, 'index.html')));
    expect(missing.map((i) => i.id)).toEqual([]);
  });

  it('restricted item pages never reference their media', () => {
    const restricted = catalog.filter((i) => i.restricted);
    expect(restricted.length).toBeGreaterThan(0);
    for (const i of restricted) {
      const html = read(`item/${i.id}/index.html`);
      expect(html).not.toMatch(new RegExp(`<img[^>]*media/${i.id}`));
      expect(html).not.toContain(`media/${i.id}`);
      expect(html).toContain('Disponible tras revisión');
      expect(html).toContain('id="liberado"');
    }
  });

  it('the album has every year the archive knows something about, once, in every language', () => {
    const list = anos();
    expect(list.length).toBeGreaterThan(0);
    for (const l of LOCALES) {
      const page = read(l === DEFAULT_LOCALE ? 'index.html' : `${l}/index.html`);
      const years = [...page.matchAll(/<li data-ano="(\d{4})"/g)].map((m) => Number(m[1]));
      expect(years, l).toEqual(list.map((a) => a.year).reverse());
    }
    const html = read('index.html');
    for (const f of FESTIVALS) expect(html, f).toContain(`value="${familiaDe(f) ?? f}"`);
    // Every link of the album is a built page, whichever festival is chosen.
    const hrefs = new Set(list.flatMap((a) => ['', ...grupos(list)].flatMap((g) => vista(a, g)?.href ?? [])));
    for (const h of hrefs) expect(existsSync(join(DIST, h, 'index.html')), h).toBe(true);
    // Never an image of a document that is not public.
    for (const i of catalog.filter((x) => x.restricted)) expect(html).not.toContain(`media/${i.id}/`);
    expect(html).toContain('/eisteddfod/contribuir');
    // Hidden for now (#183): "Programas que buscamos", its menu link, and "Últimos aportes".
    expect(html).not.toContain('id="recientes"');
    expect(html).not.toContain('id="buscados"');
    expect(html).not.toContain('#buscados');
    // The footer no longer carries the "correct or remove" line (#186).
    expect(html).not.toContain('Si sos de una de las asociaciones');
  });

  it('a year with several eisteddfodau has its page, with both states in words; a year with one has none', () => {
    const list = anos();
    for (const a of list) {
      const file = join(DIST, 'eisteddfod', String(a.year), 'index.html');
      expect(existsSync(file), String(a.year)).toBe(paginaDeAno(a));
      if (!paginaDeAno(a)) continue;
      const html = readFileSync(file, 'utf8');
      expect([...html.matchAll(/data-edicion="([a-z-]+)"/g)].map((m) => m[1]), String(a.year)).toEqual(a.ediciones.map((e) => e.slug));
      for (const e of a.ediciones) expect(html).toContain(`href="/eisteddfod/${festivalPath(e.slug)}/${a.year}/"`);
      for (const i of catalog.filter((x) => x.restricted && x.fecha.year === a.year)) expect(html).not.toContain(`media/${i.id}/`);
    }
  });

  it('a festival page says what the archive knows: numbers, roll of honour, structured data', () => {
    const editions = editionsData as EditionRow[];
    for (const f of FESTIVALS) {
      const page = read(`${f}/index.html`);
      const s = festivalSummary(approved as any[], editions, f);
      const honour = rollOfHonour(approved as any[], f, PUBLIC_WINNERS.includes(f));
      // One row per year with an approved winner; none where winners are not public (#29).
      expect((page.match(/<tr data-honor=/g) ?? []).length, f).toBe(honour.length);
      if (!PUBLIC_WINNERS.includes(f)) expect(page, f).not.toContain('data-festival-honor');
      expect(page.includes('data-festival-numeros'), f).toBe(s.held > 0);
      // The archive's collection about the festival; it lists the year pages that are Events.
      const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
      const types = ld['@graph'].map((n: any) => n['@type']);
      expect(types, f).toEqual(['CollectionPage', 'BreadcrumbList']);
      expect((ld['@graph'][0].hasPart ?? []).length, f).toBe(s.eventYears.length);
      const desc = page.match(/<meta name="description" content="([^"]*)"/)![1];
      expect(desc.length, f).toBeLessThanOrEqual(160);
    }
    // A written introduction shows on every language's page, each of its references resolved.
    for (const file of readdirSync(join(__dirname, '..', 'src', 'content', 'festivales')).filter((n) => /^[a-z]+\.md$/.test(n))) {
      const f = file.replace(/\.md$/, '');
      for (const l of ['', ...OTHER_LANGS]) {
        const page = readFileSync(distPath(l, f, 'index.html'), 'utf8');
        expect(page, `${l}/${f}`).toContain('data-festival-intro');
        expect(page.match(/data-festival-intro[\s\S]*?<\/section>/)![0], `${l}/${f}`).not.toContain('[[');
      }
    }
  });

  it('every coleccion has a timeline and a general page; edition pages carry mount points', () => {
    for (const f of FESTIVALS) {
      expect(existsSync(distPath(f, 'index.html')), f).toBe(true);
      expect(existsSync(distPath('general', f, 'index.html')), f).toBe(true);
      const [a, b] = range(f);
      const page = read(`${f}/index.html`);
      const rows = page.match(/<li class="tl-[a-z_]+" data-coleccion=/g) ?? [];
      expect(rows.length, f).toBe(b - a + 1);
      expect(page).toContain(`contribuir?f=${f}"`);
    }
    // Collapsed decades follow the data: whatever is empty today, zero or many.
    let total = 0;
    for (const f of FESTIVALS) {
      const [a, b] = range(f);
      const want = decades(a, b, (y) => undocumented(f, y) && cobertura(fichaEdicion(f, y)) === 'none').filter((d) => d.empty).length;
      total += want;
      expect((read(`${f}/index.html`).match(/data-decada-vacia/g) ?? []).length, f).toBe(want);
    }
    expect(total).toBeGreaterThanOrEqual(0);
    // Early years without a built page land on a 404 that explains why.
    expect(read('404.html')).toContain('id="no-encontrada"');
    expect(read('contribuir/index.html')).toContain('data-firsts=');
    const ed = read('chubut/2024/index.html');
    for (const id of ['hechos', 'recuerdos', 'aportes', 'sesion']) expect(ed).toContain(`id="${id}"`);
    const item = catalog.find((i) => !i.restricted && i.formato === 'pdf')!;
    expect(read(`item/${item.id}/index.html`)).toContain('id="tarea"');
  });

  it('the cover heads its year page and leads that year in the timeline', () => {
    // Every edition with a cover (per editionCover, tested in catalog.test.ts) shows it.
    const editions = [...new Set(catalog.filter((i) => i.fecha.year !== null).map((i) => `${i.coleccion}/${i.fecha.year}`))];
    let checked = 0;
    for (const e of editions) {
      const [f, y] = e.split('/') as [FestivalSlug, string];
      const cover = editionCover(f, Number(y));
      const year = read(`${e}/index.html`);
      if (!cover) {
        expect(year, e).not.toContain('class="tapa"');
        continue;
      }
      checked++;
      expect(year, e).toContain(`class="tapa" src="${cover.page}"`);
      expect(year, e).toContain(`<a class="tapa-link" href="${cover.page}" data-lb="tapa">`);
      const fest = read(`${f}/index.html`);
      const row = fest.slice(fest.indexOf(`data-year="${y}"`));
      expect(row.match(/<img src="([^"]+)"/)?.[1], e).toBe(cover.thumb);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('dates are typed as day, month by name, and year (no locale-dependent date picker)', () => {
    const html = read('contribuir/index.html');
    expect(html).not.toContain('type="date"');
    expect(html).toContain('name="date_day"');
    expect(html).toContain('name="date_month"');
    expect(html).toContain('name="date_year"');
    expect(html).toContain('>diciembre</option>');
  });

  it('signed-out visitors get a three-step picture of how contributing works, in every language', () => {
    const steps = (f: string) => {
      const html = read(f);
      const sec = html.slice(html.indexOf('id="contrib-pasos"'), html.indexOf('id="contrib-gate"'));
      return { sec, items: sec.match(/<li[ >]/g)?.length ?? 0 };
    };
    const es = steps('contribuir/index.html');
    expect(es.items).toBe(3);
    expect(es.sec).toMatch(/^id="contrib-pasos"[^>]*hidden/); // shown by the script only when signed out
    expect(es.sec).toContain('Cómo funciona');
    expect(es.sec.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(3); // the drawings are decorative
    expect(read('contribuir/index.html')).not.toContain('Para contribuir tenés que ingresar');
    for (const [l, title] of [['cy', "Sut mae'n gweithio"], ['en', 'How it works'], ['zh', '参与方式']]) {
      const s = steps(`${l}/contribuir/index.html`);
      expect(s.items, l).toBe(3);
      expect(s.sec.replace(/&#39;/g, "'"), l).toContain(title);
    }
  });

  it('the Datos tab collects several facts with a shared Fuente', () => {
    const html = read('contribuir/index.html');
    expect(html).toContain('+ Agregar otro dato');
    expect(html).toContain('name="fuente"');
    expect(html).toContain('id="c-lista"');
    expect(html).toContain('name="date_month"');
  });

  it('video corrections: admin Videos tab; edit control on Chubut but not Juventud or Mimosa', () => {
    const admin = read('admin/index.html');
    expect(admin).toContain('id="atab-videos"');
    expect(admin).toContain('id="apanel-videos"');
    expect(read('chubut/2024/index.html')).toContain('data-rep-editar');
    for (const f of ['juventud', 'mimosa']) {
      for (const y of readdirSync(distPath(f))) {
        const p = `${f}/${y}/index.html`;
        if (existsSync(distPath(p))) expect(read(p), p).not.toContain('data-rep-editar');
      }
    }
  });

  it('perfil links video corrections to the moment', () => {
    const dir = distPath('_astro');
    const js = readdirSync(dir).filter((n) => n.startsWith('perfil.astro') && n.endsWith('.js')).map((n) => readFileSync(join(dir, n), 'utf8')).join('');
    expect(js).toContain('video_text');
    expect(js).toMatch(/video-hash\.[\w-]+\.js/);
  });

  it('admin has a tab to load facts directly, credited to someone', () => {
    const html = read('admin/index.html');
    expect(html).toContain('Cargar datos');
    expect(html).toContain('id="a-acreditar"');
    expect(html).toContain('id="a-agregar"');
  });

  it('pages carry canonical, social tags and structured data; private pages are noindex', () => {
    const year = read('chubut/1937/index.html');
    expect(year).toContain('<link rel="canonical" href="https://amgueddfa.org/eisteddfod/chubut/1937/"');
    expect(year).toContain('<meta property="og:title"');
    expect(year).toContain('"@type":"Event"');
    expect(year).toContain('"@type":"BreadcrumbList"');
    // An edition with no evidence of having taken place is never asserted as an Event.
    const early = read('chubut/1865/index.html');
    expect(early).toContain('"@type":"CollectionPage"');
    expect(early).not.toContain('"@type":"Event"');
    expect(year).toMatch(/<meta name="description" content="Eisteddfod del Chubut 1937\./);
    // An Event always has what Google requires: a date and a place (#16); and every edition with both is one.
    let events = 0;
    for (const f of readdirSync(DIST).filter((d) => statSync(distPath(d)).isDirectory())) {
      for (const y of readdirSync(distPath(f)).filter((d) => /^\d{4}$/.test(d) && existsSync(distPath(f, d, 'index.html')))) {
        const html = read(`${f}/${y}/index.html`);
        if (!html.includes('"@type":"Event"')) continue;
        events++;
        expect(html, `${f}/${y}`).toContain('"startDate":');
        expect(html, `${f}/${y}`).toContain('"location":');
        expect(html, `${f}/${y}`).toContain('"eventStatus":');
        expect(html, `${f}/${y}`).toContain('"description":');
      }
    }
    expect(events).toBeGreaterThan(0);
    expect(readdirSync(distPath('item')).filter((id) => existsSync(distPath('item', id, 'index.html'))).some((id) => read(`item/${id}/index.html`).includes('"@type":"Event"'))).toBe(false);
    const facts = (approved as any[]).filter((x) => x.type === 'fact');
    for (const c of facts.filter((x) => x.payload?.field === 'start_date')) {
      const venue = facts.some((x) => x.coleccion === c.coleccion && x.year === c.year && x.payload?.field === 'venue');
      const html = read(`${c.coleccion}/${c.year}/index.html`);
      if (venue) expect(html, `${c.coleccion} ${c.year}`).toContain(`"startDate":"${c.payload.value}"`);
      else expect(html, `${c.coleccion} ${c.year}`).not.toContain('"@type":"Event"');
    }
    const prog = catalog.find((i) => i.tipo === 'programa' && !i.restricted && i.fecha.year !== null && i.thumb)!;
    const itemPage = read(`item/${prog.id}/index.html`);
    expect(itemPage).toContain('"@type":"ArchiveComponent"');
    expect(itemPage).toContain(`<meta property="og:image" content="${MEDIA_BASE}/media/${prog.thumb}"`);
    expect(read('index.html')).toContain('ArchiveOrganization');
    for (const p of ['admin', 'perfil', 'ingresar', 'contribuir']) expect(read(`${p}/index.html`), p).toContain('<meta name="robots" content="noindex"');
    expect(read('404.html')).toContain('<meta name="robots" content="noindex"');
    // A noindex page names no canonical of its own (the 404 page would point to /404/).
    expect(read('404.html')).not.toContain('rel="canonical"');
    expect(read('404.html')).not.toContain('property="og:url"');
    expect(year).not.toContain('content="noindex"');
    for (const i of catalog.filter((x) => x.restricted)) {
      const page = read(`item/${i.id}/index.html`);
      expect(page, i.id).not.toMatch(/og:image" content="[^"]*\/media\//);
      expect(page, i.id).not.toContain('application/ld+json');
    }
  });

  it('machine text (OCR) shows only on public items with no transcription, labelled as unreviewed', () => {
    const ocrIds = existsSync(join(__dirname, '..', 'src', 'data', 'ocr'))
      ? readdirSync(join(__dirname, '..', 'src', 'data', 'ocr')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))
      : [];
    const byId = new Map(catalog.map((i) => [i.id, i] as const));
    const human = new Set(transcribedIds());
    for (const id of ocrIds) {
      const it = byId.get(id);
      if (!it) continue;
      const page = read(`item/${id}/index.html`);
      if (it.restricted || human.has(id) || it.text_excerpt) expect(page, id).not.toContain('data-ocr');
      else {
        const ocr = JSON.parse(readFileSync(join(__dirname, '..', 'src', 'data', 'ocr', `${id}.json`), 'utf8'));
        if (ocr.pages.some((p: any) => p.text.trim() && (p.conf ?? 0) >= 75)) expect(page, id).toContain('Texto automático (sin revisar)');
        else expect(page, id).not.toContain('data-ocr');
      }
    }
  });

  it('site search: one Spanish Pagefind index over year and document pages, a /buscar/ page in every language', () => {
    expect(existsSync(distPath('pagefind', 'pagefind-ui.js'))).toBe(true);
    expect(existsSync(distPath('pagefind', 'pagefind-entry.json'))).toBe(true);
    const entry = JSON.parse(read('pagefind/pagefind-entry.json'));
    expect(Object.keys(entry.languages)).toEqual(['es']);
    // Spanish pages are indexed; the translations (same documents) are not, so results are not repeated 7 times.
    expect(read('chubut/1937/index.html')).toContain('data-pagefind-body');
    expect(read('cy/chubut/1937/index.html')).not.toContain('data-pagefind-body');
    // A year page's hits sit under its category sections ("Resultados (1)"), so the Categoría facet counts the
    // page under each category it shows; otherwise the filter says "Resultados (0)" beside a Resultados hit.
    const y1919 = read('chubut/1919/index.html');
    expect(y1919).toContain('data-pagefind-filter="categoria[content]" content="Resultados"');
    expect(y1919).toContain('data-pagefind-filter="categoria[content]" content="Programa"');
    expect(y1919).not.toContain('data-pagefind-filter="categoria[content]" content="Preliminares"');
    const pub = catalog.find((i) => !i.restricted && !i.hidden)!;
    expect(read(`item/${pub.id}/index.html`)).toContain('data-pagefind-body');
    for (const i of catalog.filter((x) => x.restricted || x.hidden)) {
      if (existsSync(distPath('item', i.id, 'index.html'))) expect(read(`item/${i.id}/index.html`), i.id).not.toContain('data-pagefind-body');
    }
    for (const page of ['index.html', 'tareas/index.html', 'ranking/index.html']) expect(read(page), page).not.toContain('data-pagefind-body');
    expect(read('buscar/index.html')).toContain('id="buscador"');
    expect(read('cy/buscar/index.html')).toContain('data-prefix="/cy/"');
    expect(readFileSync(join(DIST, 'index.html'), 'utf8')).toContain('href="/buscar"');
  });

  it('search is the whole museum\'s: /buscar/ at the root, old addresses forward, a section filter on every indexed page', () => {
    const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
    expect(raw('buscar/index.html')).toContain('id="buscador"');
    expect(raw('en/buscar/index.html')).toContain('data-prefix="/en/"');
    expect(raw('buscar/index.html')).toContain("openFilters: ['sección']");
    // The archive's old search address forwards, keeping ?q=, in every language.
    expect(raw('eisteddfod/buscar/index.html')).toContain('location.replace("/buscar/" + location.search + location.hash)');
    expect(raw('en/eisteddfod/buscar/index.html')).toContain('location.replace("/en/buscar/"');
    // The front page searches without scripts: a plain GET form to /buscar/.
    const museo = raw('index.html');
    expect(museo).toMatch(/<form[^>]*role="search"[^>]*action="\/buscar"/);
    expect(museo).toMatch(/<input[^>]*type="search"[^>]*name="q"/);
    const seccion = (html: string) => [...html.matchAll(/data-pagefind-filter="sección\[content\]" content="([^"]+)"/g)].map((m) => m[1]);
    expect(seccion(read('chubut/1937/index.html'))).toEqual(['Eisteddfod']);
    const vista = LUGARES.find((l) => l.vista3d)!.vista3d!;
    expect(seccion(raw('lugares/index.html'))).toEqual(['Lugares']);
    expect(seccion(raw(`lugares/${vista}/index.html`))).toEqual(['Lugares']);
    expect(seccion(museo)).toEqual([]); // not indexed, so no filter
    // A press clipping is Prensa, and names no festival.
    const recorte = catalog.find((i) => !i.restricted && !i.hidden && coleccion(i.coleccion)?.grupo === 'prensa' && existsSync(distPath('item', i.id, 'index.html')) && !read(`item/${i.id}/index.html`).includes('location.replace('));
    if (recorte) {
      const html = read(`item/${recorte.id}/index.html`);
      expect(seccion(html), recorte.id).toEqual(['Prensa']);
      expect(html, recorte.id).not.toContain('data-pagefind-filter="eisteddfod[content]"');
    }
    const doc = catalog.find((i) => !i.restricted && !i.hidden && coleccion(i.coleccion)?.grupo === 'eisteddfod')!;
    expect(seccion(read(`item/${doc.id}/index.html`))).toEqual(['Eisteddfod']);
    expect(read(`item/${doc.id}/index.html`)).toContain('data-pagefind-filter="eisteddfod[content]"');
  });

  it('Markdown twins: one per year page and public document, never a restricted one', () => {
    const yearMd = read('chubut/1937.md');
    expect(yearMd).toMatch(/^---\n/);
    expect(yearMd).toContain('# Eisteddfod del Chubut 1937');
    expect(yearMd).toContain('realizada: true');
    expect(read('chubut/1937/index.html')).toContain('<link rel="alternate" type="text/markdown" href="https://amgueddfa.org/eisteddfod/chubut/1937.md"');
    expect(read('chubut/1865.md')).toContain('realizada: null');
    for (const f of ['chubut', 'juventud', 'mimosa', 'trevelin']) {
      for (const y of readdirSync(distPath(f)).filter((d) => /^\d{4}$/.test(d))) expect(existsSync(distPath(f, `${y}.md`)), `${f} ${y}`).toBe(true);
    }
    const pub = catalog.find((i) => !i.restricted && !i.hidden && transcribedIds().includes(i.id))!;
    const itemMd = read(`item/${pub.id}.md`);
    expect(itemMd).toContain('## Transcripción');
    expect(itemMd).toContain('Derechos del documento:');
    for (const i of catalog.filter((x) => x.restricted || x.hidden)) expect(existsSync(distPath('item', `${i.id}.md`)), i.id).toBe(false);
    // No restricted id leaks into any edition twin.
    const restricted = catalog.filter((x) => x.restricted).map((x) => x.id);
    for (const f of ['chubut', 'juventud', 'mimosa', 'trevelin']) {
      for (const md of readdirSync(distPath(f)).filter((d) => d.endsWith('.md'))) {
        const body = readFileSync(distPath(f, md), 'utf8');
        for (const id of restricted) expect(body, `${f}/${md}`).not.toContain(id);
      }
    }
  });

  it('robots.txt, sitemap, open data and llms.txt expose public content only', () => {
    const robots = read('robots.txt');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Sitemap: https://amgueddfa.org/sitemap.xml');
    expect(robots).toContain('Disallow: /admin/');
    // Pages that say noindex themselves are not blocked: a crawler must fetch them to read it.
    for (const p of ['perfil', 'ingresar', 'contribuir']) expect(robots, p).not.toContain(`/${p}/`);
    // AI crawlers are welcome, and share the * group (a group of their own would drop the Disallows).
    expect(robots).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=yes');
    expect(robots.split('\n\n').filter((g) => g.includes('User-agent:')).length).toBe(1);
    expect(robots).toContain('User-agent: Google-Extended');

    const sitemap = read('sitemap.xml');
    expect(sitemap).toContain('<loc>https://amgueddfa.org/eisteddfod/chubut/1937/</loc>');
    const pub = catalog.find((i) => !i.restricted)!;
    expect(sitemap).toContain(`<loc>https://amgueddfa.org/eisteddfod/item/${pub.id}/</loc>`);
    expect(sitemap).not.toContain('/admin/');
    expect(sitemap).not.toContain('/contribuir/');
    // Years with nothing in the archive (no documents, no approved facts) keep their page but stay out of the sitemap.
    expect(sitemap).toContain('<loc>https://amgueddfa.org/eisteddfod/chubut/1865/</loc>');
    const emptyYear = (eds0: any) => eds0.ediciones.find((e: any) => e.documentos === 0 && e.datos.length === 0);
    const empty = emptyYear(JSON.parse(read('datos/ediciones.json')));
    expect(empty).toBeTruthy();
    expect(sitemap).not.toContain(`<loc>${empty.url}</loc>`);

    const eds = JSON.parse(read('datos/ediciones.json'));
    const docs = JSON.parse(read('datos/documentos.json'));
    const e1937 = eds.ediciones.find((e: any) => e.eisteddfod === 'chubut' && e.ano === 1937);
    for (const e of eds.ediciones) expect(typeof e.tiene_transcripcion).toBe('boolean');
    // Rights are never silently empty; transcriptions carry their own licence.
    for (const d of docs.documentos) {
      expect(typeof d.derechos, d.id).toBe('string');
      expect(d.derechos.length, d.id).toBeGreaterThan(0);
      expect(typeof d.tiene_transcripcion, d.id).toBe('boolean');
      if (d.tiene_transcripcion) expect(d.licencia_transcripcion, d.id).toBe('CC BY-SA 4.0');
      else expect(d, d.id).not.toHaveProperty('licencia_transcripcion');
    }
    expect(docs.documentos.some((d: any) => d.tiene_transcripcion)).toBe(true);
    expect(read('llms.txt')).toContain('realizada');
    expect(read('llms.txt')).toContain('.md');
    expect(e1937.url).toBe('https://amgueddfa.org/eisteddfod/chubut/1937/');
    // Documents count catalog items plus approved community uploads of that year.
    for (const e of eds.ediciones) {
      const ups = (approved as any[]).filter((c) => c.type === 'upload' && c.coleccion === e.eisteddfod && c.year === e.ano).length;
      const cat = [...placed, ...referencias()].filter((i) => !i.restricted && !i.hidden && i.coleccion === e.eisteddfod && i.fecha.year === e.ano).length;
      expect(e.documentos, `${e.eisteddfod} ${e.ano}`).toBe(cat + ups);
    }
    // "realizada" is only true/false when known; unknown editions say null.
    const status = new Map((editionsData as any[]).map((e) => [`${e.coleccion}:${e.year}`, e.status]));
    for (const e of eds.ediciones) {
      const known = status.get(`${e.eisteddfod}:${e.ano}`);
      const hasFact = (approved as any[]).some((c) => c.type === 'fact' && c.coleccion === e.eisteddfod && c.year === e.ano && c.payload?.field === 'edicion_realizada');
      if (!known && !hasFact) expect(e.realizada, `${e.eisteddfod} ${e.ano}`).toBeNull();
      if (known === 'held') expect(e.realizada).toBe(true);
      if (known === 'not_held') expect(e.realizada).toBe(false);
    }
    // Every approved fact with a fuente keeps it in the data file (zero or many, whatever the data is).
    const withFuente = (approved as any[]).filter((c) => c.type === 'fact' && c.payload?.fuente).length;
    expect(eds.ediciones.flatMap((e: any) => e.datos).filter((d: any) => d.fuente).length).toBe(withFuente);
    expect(docs.documentos.length).toBe(placed.filter((i) => !i.restricted && !i.hidden).length);
    for (const i of catalog.filter((x) => x.restricted)) {
      expect(sitemap, i.id).not.toContain(`/item/${i.id}/`);
      expect(read('datos/documentos.json'), i.id).not.toContain(i.id);
    }

    const llms = read('llms.txt');
    expect(llms).toContain('https://amgueddfa.org/eisteddfod/datos/ediciones.json');
    expect(llms).toContain('https://amgueddfa.org/eisteddfod/datos/documentos.json');
  });

  it('Lugares is listed: indexable, in the sitemap, llms.txt, search and the navigation; the leaderboard is not in the navigation', () => {
    const sitemap = read('sitemap.xml');
    for (const p of ['lugares/', ...VISTAS.map((s) => `lugares/${s}/`)]) {
      const html = read(`${p}index.html`);
      expect(html, p).not.toContain('<meta name="robots" content="noindex"');
      expect(html, p).toContain('rel="canonical"');
      expect(html, p).toContain('data-pagefind-body');
      expect(html, p).not.toContain('Vista previa');
      expect(sitemap, p).toContain(`/${p}</loc>`);
    }
    expect(read('llms.txt')).toContain('/lugares/');
    const nav = read('index.html').split('class="site-nav"')[1].split('</nav>')[0];
    expect(nav).toContain('/lugares');
    expect(nav).not.toContain('/ranking');
    expect(existsSync(distPath('ranking', 'index.html'))).toBe(true);
  });

  it('the museum is the home: logo and Inicio lead to /, Eisteddfod is a section with its own links, the front page shows the places', () => {
    const navOf = (html: string) => html.split('class="site-nav"')[1].split('</nav>')[0];
    const museo = readFileSync(join(DIST, 'index.html'), 'utf8'); // read() takes index.html to the archive home
    for (const [page, html] of [['/', museo], ['eisteddfod/', read('index.html')], ['lugares/', read('lugares/index.html')]] as const) {
      expect(html, page).toContain('<a class="brand" href="/"');
      const nav = navOf(html);
      expect(nav, page).toContain('href="/eisteddfod/"');
      expect(nav, page).toContain('href="/buscar"'); // search is the whole museum's
      expect(nav, page).not.toContain('/eisteddfod/tareas');
    }
    // quick tasks show only inside the Eisteddfod section
    const sub = read('index.html').split('class="sub-nav"')[1].split('</nav>')[0];
    expect(sub).toContain('/eisteddfod/tareas');
    expect(sub).not.toContain('buscar');
    expect(read('lugares/index.html')).not.toContain('class="sub-nav"');
    const root = museo;
    expect(root).toMatch(/<figure[^>]*lm-mapa/);
    for (const l of LUGARES.filter((x) => x.vista3d)) expect(root, l.slug).toContain(`href="/lugares/${l.vista3d}"`);
    expect(root.split('Entrar a la colección del Eisteddfod').length - 1).toBe(1); // the press card has its own button
  });

  it('Barcos is a section: on the front page, in Punta Cuevas, the sitemap and llms.txt, not in the main menu; its index lists every ship', () => {
    const html = read('barcos/index.html');
    expect(html).toContain('data-pagefind-body');
    expect(html).toMatch(/<meta property="og:image" content="[^"]*\/barcos\/mimosa\.jpg"/);
    for (const f of ['mimosa.webp', 'mimosa.jpg']) expect(existsSync(join(DIST, 'barcos', f)), f).toBe(true);
    expect(read('sitemap.xml')).toContain('/barcos/</loc>');
    expect(read('llms.txt')).toContain('/barcos/');
    for (const [p, a] of [['index.html', '/barcos'], ['cy/index.html', '/cy/barcos']]) {
      const portada = readFileSync(join(DIST, p), 'utf8'); // the museum's front page; read() maps index.html to the archive's
      const [menu, resto] = [portada.split('class="site-nav"')[1].split('</nav>')[0], portada.split('<main')[1]];
      expect(menu, p).not.toContain('/barcos');
      expect(resto, p).toContain(`href="${a}`);
    }
    for (const l of LUGARES.filter((x) => x.ver_tambien)) {
      expect(existsSync(join(DIST, l.ver_tambien!.ruta, 'index.html')), l.slug).toBe(true);
      for (const p of ['lugares/index.html', `lugares/${l.vista3d}/index.html`]) expect(read(p), p).toContain(l.ver_tambien!.texto);
    }
    const lista = html.split('class="barcos')[1].split('</article>')[0];
    for (const b of BARCOS.barcos) expect(lista.split(`${b.nombre}, ${b.anio}`).length - 1, b.id).toBeGreaterThan(0);
    for (const b of naves(BARCOS)) {
      expect(lista, b.id).toContain(`href="/barcos/${b.id}`);
      for (const p of ['sitemap.xml', 'llms.txt']) expect(read(p), `${p} ${b.id}`).toContain(`/barcos/${b.id}/`);
    }
    expect(lista).not.toMatch(/\{\w+\}/);
  });

  it('each ship has a page: the same chapters, its whole text without JavaScript, its own picture, and the dead always in sight', () => {
    const plano = (x: string) => x.replace(/<[^>]+>/g, '').replaceAll('&#39;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&').replace(/\s+/g, ' ');
    for (const b of naves(BARCOS)) {
      const html = read(`barcos/${b.id}/index.html`), pagina = html.split('data-barco=')[1].split('</article>')[0], texto = plano(pagina);
      expect(html, b.id).toContain('data-pagefind-body');
      expect(html.match(/<h1[ >]/g), b.id).toHaveLength(1);
      expect(html, b.id).toMatch(new RegExp(`<meta property="og:image" content="[^"]*/barcos/${b.id}\\.jpg"`));
      expect(existsSync(join(DIST, 'barcos', `${b.id}.jpg`)), b.id).toBe(true);
      if (b.modelo) expect(existsSync(join(DIST, 'barcos', `${b.id}.webp`)), b.id).toBe(true);
      const ids = [...pagina.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size, b.id).toBe(ids.length);
      expect(ids.filter((i) => CAPITULOS.some((c) => c.id === i)), b.id).toEqual(CAPITULOS.map((c) => c.id));
      for (const [, a] of pagina.matchAll(/href="#([^"]+)"/g)) expect(ids, `${b.id}#${a}`).toContain(a);
      // every sentence of the data, its blanks filled, and none of them twice
      const v = valores(b), frases = [...(b.presentacion ?? []), ...Object.values(textos(b)).flat()].map((x) => llenar(x, v));
      for (const x of frases) expect(texto, b.id).toContain(x.replace(/\s+/g, ' '));
      expect(repetidas(frases), b.id).toEqual([]);
      expect(pagina, b.id).not.toMatch(/\{\w+\}/);
      expect(pagina.split(' data-paso').length - 1 - (pagina.includes('data-pasos') ? 1 : 0), b.id).toBe(b.viaje.pasos.length);
      if (!b.modelo) expect(plano(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '')), b.id).not.toMatch(/\b3\s?D\b|tres dimensiones/i); // what it does not have is not announced
      expect(pagina, b.id).not.toMatch(/<(div|li|details)[^>]* hidden/); // hiding is the script's job
      // the names of the dead are never inside a fold
      const muertos = b.familias.lista === 'pasajeros' ? sucesos(PASAJEROS, 'murio').map(({ p }) => p.nombre) : (b.murieron.personas ?? []).map((x) => x.quien);
      const aLaVista: string[] = [];
      let dentro = 0;
      for (const [x, , nombre] of pagina.matchAll(/<details|<\/details>|<li (data-murio)="([^"]+)"/g)) { if (x === '<details') dentro++; else if (x === '</details>') dentro--; else if (!dentro) aLaVista.push(nombre); }
      expect(aLaVista.sort(), b.id).toEqual(muertos.sort());
      const libros = [...b.barco.fuentes, ...b.viaje.fuentes].filter(esLibro);
      for (const l of libros) expect(texto, l.titulo).toContain(`${l.autor}, ${l.titulo} (`);
      // a source in our press opens the issue, at the article it names
      for (const [, dir, , ancla] of pagina.matchAll(/href="\/(prensa\/[^"#]+)(#([^"]+))?"/g)) {
        expect(existsSync(join(DIST, dir, 'index.html')), dir).toBe(true);
        if (ancla) expect(readFileSync(join(DIST, dir, 'index.html'), 'utf8'), `${dir}#${ancla}`).toContain(`id="${ancla}"`);
      }
    }
  });

  it('the plebiscite of 1902: whole without JavaScript, its anchors and links lead somewhere, the map credits its data, and it is listed', () => {
    const html = read('plebiscito-1902/index.html');
    expect(html).toContain('"@type":"Organization","name":"Amgueddfa"');
    expect(html).toMatch(/<meta property="og:image" content="[^"]*\/plebiscito-1902\/compartir\.jpg"/);
    const banda = html.split('data-pasos')[1].split('</details>')[0];
    for (const p of PLEBISCITO.pasos) {
      expect(banda, p.id).toContain(`data-ir="${p.id}"`);
      expect(banda.split(`data-paso="${p.id}"`)[1]?.slice(0, 200), p.id).toContain(p.titulo);
    }
    expect(banda).not.toMatch(/<li data-paso[^>]* hidden/); // hiding is the script's job
    const capas = [...banda.matchAll(/<g data-en="([^"]*)"( hidden)?/g)];
    expect(capas.length).toBeGreaterThan(10);
    for (const [, ids, oculta] of capas) expect(Boolean(oculta), ids).toBe(!ids.split(' ').includes(SIN_JS));
    for (const u of ['https://www.openstreetmap.org/copyright', 'https://opendatacommons.org/licenses/odbl/1-0/']) expect(banda).toContain(`href="${u}"`);
    expect(read('creditos/index.html')).toContain('https://www.openstreetmap.org/copyright');

    const articulo = html.split('id="articulo"')[1].split('</article>')[0];
    const secciones = [...articulo.matchAll(/<h2 id="(s-[^"]+)">/g)].map((m) => m[1]);
    expect(secciones.length).toBeGreaterThan(8);
    for (const id of secciones) expect(articulo, id).toContain(`data-copiar-enlace="${id}"`);
    const internos = [...articulo.matchAll(/href="\/([^"#]*)"/g)].map((m) => m[1]);
    expect(internos.filter((u) => u.startsWith('prensa/')).length).toBeGreaterThan(10);
    for (const u of new Set(internos)) expect(existsSync(join(DIST, u, 'index.html')), u).toBe(true);

    expect(html).toContain('data-pagefind-filter="sección[content]" content="Historia"');
    expect(read('sitemap.xml')).toContain('/plebiscito-1902/</loc>');
    expect(read('sitemap.xml')).not.toContain('/en/plebiscito-1902/'); // Spanish only (#312)
    expect(read('llms.txt')).toContain('/plebiscito-1902/');
    for (const [p, a] of [['index.html', '/plebiscito-1902'], ['lugares/capilla-bethel-trevelin/index.html', '/plebiscito-1902'], ['en/index.html', '/en/plebiscito-1902']]) {
      const pagina = readFileSync(join(DIST, p), 'utf8');
      expect(pagina.split('<main')[1], p).toContain(`href="${a}`);
      expect(pagina.split('class="site-nav"')[1].split('</nav>')[0], p).not.toContain('plebiscito');
    }
  });

  it('a box that only works with JavaScript is in the page from the start, so nothing moves when it wakes, and is hidden without it', () => {
    for (const [p, marca] of [['index.html', 'data-album-menus'], ['barcos/pasajeros/index.html', 'data-buscar'], ['barcos/mimosa/index.html', 'data-buscar'], ['barcos/pasajeros-1874-1875/index.html', 'data-buscar']]) {
      const html = read(p);
      expect(html.match(new RegExp(`<form [^>]*${marca}[^>]*>`))?.[0], p).not.toMatch(/ hidden/);
      expect(html.split('</head>')[0], p).toMatch(/<noscript><style>[^<]*display: none/);
    }
  });

  it('the Mimosa passengers page has every name without JavaScript, and is linked from Barcos, the sitemap and llms.txt', () => {
    const html = read('barcos/pasajeros/index.html'), bloque = html.split('data-pasajeros')[1].split('</article>')[0];
    expect(html).toContain('data-pagefind-body');
    for (const p of ['barcos/index.html', 'barcos/mimosa/index.html']) expect(read(p), p).toMatch(/href="\/barcos\/pasajeros[/"]/);
    expect(read('sitemap.xml')).toContain('/barcos/pasajeros/</loc>');
    expect(read('llms.txt')).toContain('/barcos/pasajeros/');
    expect(existsSync(join(DIST, 'barcos/pasajeros-1890.webp'))).toBe(true);
    const gente = [...PASAJEROS.familias.flatMap((x) => x.personas), ...PASAJEROS.esperaban];
    for (const x of PASAJEROS.presentacion ?? []) expect(bloque).toContain(x);
    expect(bloque.split('data-persona=').length - 1).toBe(gente.length);
    expect(bloque).not.toMatch(/<li[^>]* hidden/); // hiding is the script's job
    for (const [, dir, , ancla] of bloque.matchAll(/href="\/(prensa\/[^"#]+)(#([^"]+))?"/g)) {
      expect(existsSync(join(DIST, dir, 'index.html')), dir).toBe(true);
      if (ancla) expect(readFileSync(join(DIST, dir, 'index.html'), 'utf8'), `${dir}#${ancla}`).toContain(`id="${ancla}"`);
    }
  });

  it('the 1874 and 1875 passengers page has every name without JavaScript, and is linked from Barcos, the Mimosa page, the sitemap and llms.txt', () => {
    const html = read('barcos/pasajeros-1874-1875/index.html'), bloque = html.split('data-pasajeros')[1].split('</article>')[0];
    expect(html).toContain('data-pagefind-body');
    for (const p of ['barcos/index.html', 'barcos/pasajeros/index.html']) expect(read(p), p).toContain('href="/barcos/pasajeros-1874-1875');
    for (const p of ['sitemap.xml', 'llms.txt']) expect(read(p), p).toContain('/barcos/pasajeros-1874-1875/');
    expect(bloque.split('data-persona=').length - 1).toBe(LISTAS_DIARIOS.flatMap((l) => l.grupos).flatMap((g) => g.nombres).length);
    expect(bloque).not.toMatch(/<li[^>]* hidden/); // hiding is the script's job
  });

  it('a Lugares 3D view shows the chosen-square legend only for a cemetery, and no mock data anywhere', () => {
    for (const v of VISTAS) {
      const html = read(`lugares/${v}/index.html`);
      const conCementerio = LUGARES.some((l) => l.vista3d === v && l.tipo === 'cementerio');
      expect(html.includes('Cuadro elegido'), v).toBe(conCementerio);
      expect(html, v).not.toMatch(/de ejemplo|Cuadro con tumbas|class="foto"/i);
    }
  });

  it('every Lugares 3D view has a thumbnail, shown in the list, and a share image', () => {
    const hub = read('lugares/index.html');
    for (const v of VISTAS) {
      for (const ext of ['webp', 'jpg']) expect(existsSync(join(DIST, `lugares/miniaturas/${v}.${ext}`)), `${v}.${ext}`).toBe(true);
      expect(hub, v).toContain(`src="/lugares/miniaturas/${v}.webp"`);
      expect(read(`lugares/${v}/index.html`), v).toMatch(new RegExp(`<meta property="og:image" content="[^"]*/lugares/miniaturas/${v}\\.jpg"`));
    }
  });

  it('a Lugares 3D view says it is loading until it has drawn, and not at all without JavaScript', () => {
    for (const v of VISTAS) {
      const html = read(`lugares/${v}/index.html`);
      expect(html, v).toMatch(/<div class="lugar-carga" data-carga role="status">.*Cargando la vista en 3D/s);
      expect(html, v).toMatch(/<noscript><style>\.lugar-carga\s*\{\s*display:\s*none;?\s*\}<\/style>/);
    }
  });

  it('«Para saber más»: every organisation shows its contacts on its festival or place, in each language', () => {
    for (const l of LOCALES) {
      const pre = l === DEFAULT_LOCALE ? '' : `${l}/`;
      const pagina = (p: string) => readFileSync(join(DIST, `${pre}${p}`), 'utf8');
      const hub = pagina('lugares/index.html');
      for (const s of LUGARES) {
        const fila = hub.slice(hub.indexOf(`id="l-${s.slug}"`)).split('</li>')[0];
        for (const o of deLugar(s.slug)) expect(fila, `${l} ${s.slug}`).toContain(o.nombre);
      }
      for (const o of ORGANIZACIONES) {
        const donde = [
          ...(o.colecciones ?? []).map((c) => `eisteddfod/${festivalPath(c as FestivalSlug)}/index.html`),
          ...(o.lugares ?? []).filter((s) => VISTAS.includes(s)).map((s) => `lugares/${s}/index.html`),
        ];
        for (const p of donde) {
          const bloque = pagina(p).split('data-saber-mas')[1]?.split('</section>')[0] ?? '';
          expect(bloque, `${l} ${p}`).toContain(`data-org="${o.id}"`);
          if (o.web) expect(bloque, p).toContain(`href="${o.web}"`);
          if (o.correo) expect(bloque, p).toContain(`href="mailto:${o.correo}"`);
          if (o.telefono) expect(bloque, p).toContain(`href="${telHref(o.telefono)}"`);
        }
      }
    }
  });

  it('Lugares hub lists every place, on the map and in the list, readable without JavaScript', () => {
    const html = read('lugares/index.html');
    for (const l of LUGARES) {
      expect(html, l.slug).toContain(`id="l-${l.slug}"`);
      expect(html, l.slug).toMatch(new RegExp(`<a[^>]*href="#l-${l.slug}"[^>]*aria-label="[^"]+"`));
      const fila = html.slice(html.indexOf(`id="l-${l.slug}"`)).split('</li>')[0];
      expect(fila, l.slug).toContain(l.nombre.replace(/'/g, '&#39;').split(' (')[0]);
      if (l.precision === 'aproximada') {
        expect(fila, l.slug).toContain('ubicación aproximada');
        expect(fila, l.slug).not.toContain('mlat=');
      }
    }
    expect(html).toContain('colaboradores de OpenStreetMap');
  });

  it('upload form asks what part of the programa is uploaded', () => {
    const html = read('contribuir/index.html');
    for (const v of ['completo', 'tapa', 'parcial']) expect(html).toContain(`name="alcance" value="${v}"`);
  });

  it('source pages: every document links to one; contributor names show only there (#184, #185)', () => {
    const pub = catalog.filter((i) => !i.restricted && !i.hidden);
    const sample = [pub[0], pub[Math.floor(pub.length / 2)], pub[pub.length - 1]];
    for (const i of sample) {
      const html = read(`item/${i.id}/index.html`);
      const m = html.match(/href="\/fuente\/([0-9a-f]{14})\/"/);
      expect(m, i.id).not.toBeNull();
      const page = read(`fuente/${m![1]}/index.html`);
      expect(page).toContain(`href="/eisteddfod/item/${i.id}/"`);
      if (i.source_url) expect(page).toContain(`href="${i.source_url.replace(/&/g, '&amp;')}"`);
    }
    const names = [...new Set((approved as { display_name: string | null }[]).map((c) => c.display_name).filter((n): n is string => Boolean(n)))];
    expect(names.length).toBeGreaterThan(0);
    // No edition page carries a "Aportó <nombre>" by-line any more; the source pages name contributors.
    for (const f of FESTIVALS) {
      const [a, b] = range(f);
      for (let y = a; y <= b; y++) {
        const p = distPath(f, String(y), 'index.html');
        if (!existsSync(p)) continue;
        const html = readFileSync(p, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
        for (const n of names) expect(html, `${f} ${y}`).not.toContain(`Aportó ${n}`);
      }
    }
    const all = readdirSync(distPath('fuente')).filter((d) => existsSync(distPath('fuente', d, 'index.html'))).map((d) => read(`fuente/${d}/index.html`)).join('\n');
    for (const n of names) expect(all).toContain(n);
    // The source pages of contributions are listed once, for the live ones; no page carries the list.
    const listed = JSON.parse(read('fuente/aportes.json')) as string[];
    expect(listed.length).toBeGreaterThan(0);
    for (const s of listed) expect(existsSync(distPath('fuente', s, 'index.html')), s).toBe(true);
    for (const p of [`item/${pub[0].id}/index.html`, `${FESTIVALS[0]}/${range(FESTIVALS[0])[1]}/index.html`]) expect(read(p), p).not.toContain('fuentes-data');
  });

  it('game pages exist and the tasks feed carries only public year_inferred images', () => {
    for (const p of ['perfil', 'ranking', 'tareas']) expect(existsSync(distPath(p, 'index.html')), p).toBe(true);
    const html = read('tareas/index.html');
    const m = html.match(/<script type="application\/json" id="tareas-data">([\s\S]*?)<\/script>/);
    expect(m).not.toBeNull();
    const cards = JSON.parse(m![1]) as { id: string; img: string }[];
    const byId = new Map(catalog.map((i) => [i.id, i]));
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) {
      const i = byId.get(c.id)!;
      expect(i.restricted || !i.fecha.inferred || i.formato !== 'image', c.id).toBe(false);
      expect(c.img.startsWith(`${MEDIA_BASE}/media/`)).toBe(true);
      // Quick tasks are for history: nothing from the last 20 years (#187).
      expect(i.fecha.year === null || i.fecha.year <= new Date().getFullYear() - 20, c.id).toBe(true);
    }
    for (const i of catalog.filter((x) => x.restricted)) expect(html).not.toContain(i.id);
    // OCR-only documents are listed to transcribe; ones with a human transcription are not.
    const ocrIds = readdirSync('src/data/ocr').map((f) => f.replace(/\.json$/, ''));
    const listed = [...html.matchAll(/data-transcribir="([0-9a-f]{12})"/g)].map((x) => x[1]);
    // The 20-year cut is for the check cards only: every year can be transcribed.
    expect(listed.length).toBeGreaterThan(100);
    for (const id of listed) {
      expect(ocrIds, id).toContain(id);
      expect(existsSync(join('src/data/transcripciones', `${id}.md`)), id).toBe(false);
    }
  });

  it('no internal link escapes the base path', () => {
    const html = read('index.html');
    const bad = [...html.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('/') || h.startsWith('//'));
    expect(bad).toEqual([]);
  });

  it('the contact address never appears as text anywhere in dist (only as contacto.png)', () => {
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        // media/: images; pagefind/: the search library's own bundle (its translator credits carry other people's addresses).
        return statSync(p).isDirectory() ? (n === 'media' || n === 'pagefind' ? [] : walk(p)) : /\.(html|js|css|json|txt|xml)$/.test(n) ? [p] : [];
      });
    const files = walk(DIST);
    expect(files.length).toBeGreaterThan(100);
    // The organisations' own addresses (organizaciones.json) are published by them, some as info@ too.
    const ajenos = ORGANIZACIONES.flatMap((o) => o.correo ?? []);
    const hits = files.filter((f) => /info@|info\s*(\(at\)|\[at\])/i.test(ajenos.reduce((s, c) => s.replaceAll(c, ''), readFileSync(f, 'utf8'))));
    expect(hits).toEqual([]);
    expect(existsSync(distPath('contacto.png'))).toBe(true);
    const home = read('index.html');
    expect(home).toMatch(/<img[^>]*contacto\.png[^>]*alt="Correo de contacto del archivo"/);
    expect(home).not.toContain('mailto:');
    expect(home).toContain('id="contacto-mail"');
  });

  it('every edition says whether it took place and what there is, in words, and the open data agrees', () => {
    const eds = JSON.parse(read('datos/ediciones.json')).ediciones as { eisteddfod: string; ano: number; realizada: boolean | null; material: string; videos: number }[];
    const pages = eds.filter((e) => { const [a, b] = range(e.eisteddfod); return e.ano >= a && e.ano <= b; });
    expect(pages.length).toBeGreaterThan(0);
    for (const e of pages) {
      const k = `${e.eisteddfod}/${e.ano}`;
      const [, hizo, label] = read(`${k}/index.html`).match(/class="badge-state [^>]*data-hizo="([a-z_]+)"[^>]*>([^<]+)</)!;
      expect(label, k).toBe(`${t(`estados.${hizo}`)} · ${t(`estados.${e.material}`)}`);
      expect(e.realizada, k).toBe(hizo === 'si' ? true : hizo === 'no' ? false : null);
      expect(e.videos, k).toBe(editionVideos(e.eisteddfod, e.ano).length);
      // Videos are material: an edition with any never reads as if there were nothing to see.
      if (e.videos > 0) expect(['programa', 'material'], k).toContain(e.material);
    }
    const held = pages.find((e) => e.realizada === true)!;
    expect(read(`en/${held.eisteddfod}/${held.ano}/index.html`)).toMatch(/class="badge-state [^>]*>Held · /);
  });

  it('mount points are not live regions', () => {
    const html = read('chubut/2024/index.html');
    expect(html).not.toMatch(/id="(sesion|hechos|recuerdos|aportes|recientes)"[^>]*aria-live/);
  });

  it('edition pages link every video of their edition, and no page shows an empty videos block', () => {
    // Where videos sit once approved reports apply (hidden ones are gone), as the pages see them.
    const videos = applyVideoReports((videosData as { videos: Video[] }).videos, approved as any[]);
    for (const f of FESTIVALS) {
      const [a, b] = range(f);
      for (let y = a; y <= b; y++) {
        const html = read(`${f}/${y}/index.html`);
        const own = editionVideos(f, y);
        // Every edition page has the videos block (live corrections may fill it), hidden when empty.
        const sec = html.match(/<section[^>]*data-videos[^>]*>/)?.[0];
        expect(sec, `${f} ${y}`).toBeDefined();
        expect(/\shidden(\s|>|=)/.test(sec!), `${f} ${y}`).toBe(own.length === 0);
        expect(sec).toContain(`data-coleccion="${f}"`);
        expect(sec).toContain(`data-year="${y}"`);
        for (const v of own) {
          expect(html).toContain(videoUrl(v.id));
          expect(html).toContain(`data-video="${v.id}"`);
        }
      }
    }
    // Every exported video lands on a page that exists.
    for (const v of videos) expect(existsSync(distPath(v.coleccion, String(v.fecha.year), 'index.html')), `${v.coleccion} ${v.fecha.year}`).toBe(true);
  });

  it('a hidden document keeps its page, with a notice and noindex, and no edition page links it', () => {
    for (const i of placed.filter((x) => x.hidden)) {
      const page = read(`item/${i.id}/index.html`);
      expect(page, i.id).toContain('data-retirado');
      expect(page, i.id).toContain('name="robots" content="noindex"');
      if (i.fecha.year) expect(read(`${i.coleccion}/${i.fecha.year}/index.html`), i.id).not.toContain(`href="/eisteddfod/item/${i.id}/"`);
    }
  });

  it('every video can be reported, from one dialog per edition page; document pages carry their section for the report form', () => {
    for (const f of FESTIVALS) {
      const [a, b] = range(f);
      for (let y = a; y <= b; y++) {
        const html = read(`${f}/${y}/index.html`);
        expect(html.split('id="informar-dialogo"').length - 1, `${f} ${y}`).toBe(1);
        const cards = html.split('<li class="video"').length - 1;
        expect(html.split('data-informar-video="').length - 1, `${f} ${y}`).toBe(cards);
        for (const v of editionVideos(f, y)) expect(html, `${f} ${y}`).toContain(`data-informar-video="${v.id}"`);
      }
    }
    const pub = placed.find((i) => !i.restricted && !i.hidden)!;
    expect(read(`item/${pub.id}/index.html`)).toContain(`data-tipo="${pub.tipo}"`);
    for (const k of ['titulo', 'pregunta', 'no_corresponde', 'otra_edicion', 'otro', 'texto_label', 'nota', 'nota_label', 'ingresar']) {
      expect(t(`informar.${k}`), k).not.toBe(`informar.${k}`);
    }
  });

  it('browser scripts never bundle the video list or the approved export', () => {
    const vids = (videosData as { videos: Video[] }).videos;
    const chunks = readdirSync(distPath('_astro')).filter((n) => n.endsWith('.js'));
    for (const n of chunks) {
      const js = readFileSync(distPath('_astro', n), 'utf8');
      expect(vids.slice(0, 50).filter((v) => js.includes(v.id)), n).toEqual([]);
      expect((approved as { id: string }[]).filter((c) => js.includes(c.id)).map((c) => c.id), n).toEqual([]);
    }
  });

  it('standardized transcriptions show on their item page and, folded, on their edition page', () => {
    const ids = transcribedIds();
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      // A programa printed in a newspaper the press holds: its reference shows it on the edition page only.
      const ref = referencias().find((i) => i.id === id);
      if (ref) {
        const html = read(`${ref.coleccion}/${ref.fecha.year}/index.html`);
        expect(html, id).toContain(`href="${itemHref(ref)}"`);
        expect(html, id).toContain('class="tr-detalle"');
        continue;
      }
      const item = catalog.find((i) => i.id === id);
      expect(item, id).toBeDefined();
      expect(item!.restricted, id).toBe(false);
      const page = read(`item/${id}/index.html`);
      expect(page).toContain('id="transcripcion-t"');
      expect(page).toContain('class="tr-lista"');
      // Every image of a multi-image document links the others.
      if (transcriptionDoc(id)!.items.length > 1) expect(page, id).toContain('Esta transcripción abarca');
      if (item!.fecha.year) expect(read(`${item!.coleccion}/${item!.fecha.year}/index.html`)).toContain(`href="/eisteddfod/item/${id}/"`);
      if (item!.fecha.year) expect(read(`${item!.coleccion}/${item!.fecha.year}/index.html`)).toContain('class="tr-detalle"');
    }
    // A web programa with a transcription drops the 600-character excerpt for it.
    expect(read('item/b64a2b4db146/index.html')).not.toContain('id="texto-t"');
  });

  it('published winners are Chubut / Trevelin result documents, folded on their edition page', () => {
    const ids = winnerIds();
    expect(ids.length).toBeGreaterThan(0);
    // A list printed in a newspaper the press holds hangs on a reference to its page (lib/referencias.ts).
    const withRefs = [...catalog, ...referencias()];
    for (const id of ids) {
      const item = withRefs.find((i) => i.id === id);
      expect(item, id).toBeDefined();
      expect(item!.tipo, id).toBe('resultados');
      expect(PUBLIC_WINNERS, id).toContain(item!.coleccion);
      const page = read(`${item!.coleccion}/${item!.fecha.year}/index.html`);
      expect(page, id).toContain('class="transcripciones ganadores"');
      // One list per document, under one of its images' titles.
      const titles = winnersDoc(id)!.items.map((m) => withRefs.find((i) => i.id === m)!.title);
      expect(titles.some((t) => page.includes(`Ganadores: ${t}`)), id).toBe(true);
      // The document itself stays restricted, unless it was released (data/visibilidad.json).
      if (item!.restricted) expect(read(`item/${id}/index.html`), id).not.toContain(`media/${id}`);
    }
  });

  it('approved notes are baked into their item page, under "Información aportada"', () => {
    const rows = (approved as { type: string; item_id: string | null; payload: { text?: string } }[]).filter((c) => c.type === 'note' && c.item_id);
    for (const c of rows) {
      const item = catalog.find((i) => i.id === c.item_id);
      if (!item || item.restricted) continue;
      expect(read(`item/${c.item_id}/index.html`)).toContain(String(c.payload.text ?? '').slice(0, 25));
    }
    // every public item page has the (possibly empty) mount for live notes
    const pub = placed.find((i) => !i.restricted)!;
    expect(read(`item/${pub.id}/index.html`)).toContain('id="notas"');
  });

  it('approved contributor transcriptions are baked into item and edition pages', () => {
    const rows = (approved as { type: string; item_id: string | null; coleccion: string; year: number | null; payload: { text?: string } }[])
      .filter((c) => c.type === 'transcription' && c.item_id);
    for (const c of rows) {
      const item = catalog.find((i) => i.id === c.item_id);
      if (!item || item.restricted) continue;
      const snippet = String(c.payload.text ?? '').split('\n')[0].slice(0, 25);
      expect(read(`item/${c.item_id}/index.html`)).toContain(snippet);
      if (c.year) expect(read(`${c.coleccion}/${c.year}/index.html`)).toContain(snippet);
    }
  });

  it('the analytics beacon is rendered only with a token, never on admin', () => {
    const root = join(__dirname, '..');
    const token = loadEnv('production', root, 'PUBLIC_').PUBLIC_CF_ANALYTICS_TOKEN || process.env.PUBLIC_CF_ANALYTICS_TOKEN;
    const admin = read('admin/index.html');
    expect(admin).not.toContain('cloudflareinsights');
    expect(admin).not.toContain('amg-analytics');
    if (token) {
      expect(read('index.html')).toContain('name="amg-analytics"');
      expect(read('chubut/2024/index.html')).toContain('name="amg-analytics"');
    } else {
      const hits = htmlFiles().filter((f) => /amg-analytics|cloudflareinsights/.test(readFileSync(f, 'utf8')));
      expect(hits).toEqual([]);
    }
  });

  it('the cookies page lists every key the site stores in the browser', () => {
    const src = join(__dirname, '..', 'src');
    const files = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        return statSync(p).isDirectory() ? files(p) : /\.(ts|astro)$/.test(n) ? [p] : [];
      });
    const keys = new Set<string>();
    for (const f of files(src)) for (const m of readFileSync(f, 'utf8').matchAll(/['"`](amg:[a-z-]+)['"`]/g)) keys.add(m[1]);
    keys.delete('amg:sesion'); // a DOM event name, not storage
    keys.delete('amg:tema'); // a DOM event name, not storage
    expect([...keys]).toEqual(expect.arrayContaining(['amg:tz', 'amg:no-contar']));
    const page = read('cookies/index.html');
    for (const k of keys) expect(page, k).toContain(k);
    expect(page).toContain('auth-token');
    expect(page).toContain('id="no-contar"');
  });

  it('a "+ Agregar" error shows next to its button, not only at the top of the form (#14)', () => {
    for (const [page, p] of [['contribuir/index.html', 'c'], ['admin/index.html', 'a']] as const) {
      const html = read(page);
      expect(html, page).toMatch(new RegExp(`id="${p}-agregar"[^>]*>[^<]*</button></p>\\s*<p[^>]*id="${p}-agregar-error"[^>]*role="alert"[^>]*hidden`));
    }
  });

  it('the edition cover has its size, so the page does not jump while it loads (#5)', () => {
    const tag = /<img class="tapa"[^>]*>/.exec(read('chubut/2024/index.html'))?.[0] ?? '';
    expect(tag).toMatch(/ width="\d+"/);
    expect(tag).toMatch(/ height="\d+"/);
    // the size given is the one shown (inside the CSS max box), so a tall cover is never squashed
    const tall = /<img class="tapa"[^>]*width="(\d+)" height="(\d+)"/.exec(read('chubut/2025/index.html'))!;
    expect(Number(tall[1])).toBeLessThanOrEqual(256);
    expect(Number(tall[2])).toBeLessThanOrEqual(352);
    expect(Math.abs(Number(tall[1]) / Number(tall[2]) - 675 / 1200)).toBeLessThan(0.01);
  });

  it('edition blocks open and close (details) and all start closed; facts stay visible (#78, 2026-11-22)', () => {
    const html = read('chubut/2024/index.html');
    const blocks = [...html.matchAll(/<details class="bloque"( open)?[^>]*>\s*<summary class="bloque-t"><h2 id="([^"]+)"/g)].map((m) => [m[2], Boolean(m[1])]);
    const ids = Object.fromEntries(blocks);
    expect(ids['cat-programa'], 'programa').toBe(false);
    expect(ids['videos-t'], 'videos').toBe(false);
    expect(blocks.filter(([, open]) => open), 'blocks that start open').toEqual([]);
    // every edition page: no block starts open
    for (const f of ['trevelin/2016/index.html', 'chubut/1965/index.html', 'cy/chubut/2024/index.html']) {
      expect(read(f), f).not.toMatch(/<details class="bloque" open/);
    }
    // Datos de la edición is never folded away
    expect(html).not.toMatch(/<summary class="bloque-t"><h2 id="hechos-t"/);
    // the script that opens the block holding a link target, and everything before printing
    expect(html).toMatch(/beforeprint/);
    // closed blocks are still in the page for search engines and Pagefind
    expect(html).toContain('data-pagefind-body');
  });

  it('an item description does not repeat its tipo when the title already starts with it (#95)', () => {
    const desc = (f: string) => /<meta name="description" content="([^"]*)"/.exec(read(f))?.[1] ?? '';
    const docs = JSON.parse(read('datos/documentos.json')).documentos as { id: string }[];
    const repeated = docs.map((d) => desc(`item/${d.id}/index.html`)).filter((d) => {
      const parts = d.replace(/\.$/, '').split(' · ');
      return parts.length >= 3 && parts[0].toLowerCase().startsWith(parts[parts.length - 1].toLowerCase());
    });
    expect(repeated.slice(0, 5)).toEqual([]);
  });

  it('no public document is titled by a bare file-name slug (#90)', () => {
    const docs = JSON.parse(read('datos/documentos.json')).documentos as { id: string; titulo: string }[];
    const slugs = docs.filter((d) => /^[a-z0-9-]+$/.test(d.titulo) || /^(web|ig|villagra|culturagaiman|chubutcultural) /.test(d.titulo));
    expect(slugs.map((d) => `${d.id} ${d.titulo}`)).toEqual([]);
  });

  it('page descriptions read cleanly and count only public documents, like the open data (#19)', () => {
    const desc = (f: string) => /<meta name="description" content="([^"]*)"/.exec(read(f))?.[1] ?? '';
    const eds = JSON.parse(read('datos/ediciones.json')).ediciones as { url: string; documentos: number }[];
    for (const e of eds.filter((x) => x.documentos > 0)) {
      const path = new URL(e.url).pathname.replace(/^\//, '');
      const n = Number(/(\d+) documentos?\b/.exec(desc(`${path}index.html`))?.[1]);
      expect(n, e.url).toBe(e.documentos);
    }
    // Festival pages: a full stop after the name, not a colon before a capital.
    expect(desc('chubut/index.html')).toMatch(/^Eisteddfod del Chubut\.( [A-ZÁÉÍÓÚ0-9]|$)/);
    // Item pages: "Title · Festival Year · Category." with no stray full stop inside.
    const docs = JSON.parse(read('datos/documentos.json')).documentos as { id: string }[];
    for (const d of docs.slice(0, 50)) expect(desc(`item/${d.id}/index.html`), d.id).not.toMatch(/\. ·/);
  });

  it('the credits page names every tool and resource behind the texts, with its licence and link', () => {
    const html = read('creditos/index.html');
    for (const s of [
      'huggingface.co/techiaith/whisper-large-ft-cy-en', 'Uned Technolegau Iaith', 'Prifysgol Bangor', 'Apache-2.0',
      'github.com/openai/whisper', 'large-v3-turbo', 'github.com/SYSTRAN/faster-whisper',
      'Anthropic', 'claude-sonnet-5-5', 'restauracion-videos.md',
      'tesseract-ocr', 'astro.build', 'pagefind.app', 'supabase.com', 'pages.github.com', 'github.com/yt-dlp/yt-dlp', 'ffmpeg.org',
    ]) expect(html, s).toContain(s);
    expect(html).toContain('id="videos"');
    // The thank-you list comes from the approved contributions, so it grows by itself.
    const names = [...new Set((approved as Contribution[]).map((c) => (c as { display_name?: string }).display_name).filter(Boolean))] as string[];
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(html, n).toContain(`<li>${n} <span class="muted">(`);
    expect(read('cy/creditos/index.html')).toContain('Uned Technolegau Iaith');
    expect(read('llms.txt')).toContain('/creditos/');
    expect(read('llms.txt')).toContain('techiaith/whisper-large-ft-cy-en');
  });

  it('anyone can write without an account: /contacto/ in every language, the box on edition pages, a footer link, /contact forwards', () => {
    for (const l of ['', ...OTHER_LANGS]) {
      const page = readFileSync(join(DIST, l, 'contacto', 'index.html'), 'utf8');
      expect(page, l).toContain('<form class="mensaje-form" data-mensaje');
      expect(page, l).toContain(`data-idioma="${l || 'es'}"`);
      // The hidden field is out of reach of a person: not focusable, not read out.
      expect(page, l).toMatch(/<div class="trampa" aria-hidden="true">[\s\S]*?<input id="m-web" name="web" type="text" tabindex="-1" autocomplete="off">/);
      expect(page, l).not.toContain('content="noindex"');
      const to = `${l ? `/${l}` : ''}/contacto/`;
      expect(readFileSync(join(DIST, l, 'contact', 'index.html'), 'utf8'), l).toContain(`location.replace("${to}" + location.search + location.hash)`);
    }
    const year = read('chubut/2024/index.html');
    expect(year).toMatch(/<section class="section" id="aportar"[\s\S]*<form class="mensaje-form" data-mensaje data-coleccion="chubut" data-year="2024"/);
    expect(year.match(/data-mensaje[ >]/g)).toHaveLength(1);
    for (const f of ['index.html', 'chubut/2024/index.html', '404.html']) expect(read(f), f).toMatch(/href="\/contacto\/?"/);
    expect(read('sitemap.xml')).toContain('https://amgueddfa.org/contacto/');
    expect(read('sitemap.xml')).toContain('https://amgueddfa.org/cy/contacto/');
    expect(read('privacidad/index.html')).toContain('página de Contacto');
  });

  it('the press: nothing while its collections are private; once open, year pages, issues built once, twins, search files', () => {
    const issues = everything.filter((i) => i.numero && !i.hidden);
    const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
    const home = raw('index.html');
    if (issues.length === 0) {
      expect(existsSync(join(DIST, 'prensa'))).toBe(false);
      expect(home).not.toContain('href="/prensa/"');
      expect(raw('sitemap.xml')).not.toContain('/prensa/');
      expect(raw('llms.txt')).not.toContain('## Prensa');
      expect(raw('buscar/index.html')).not.toContain('btab-prensa');
      return;
    }
    const first = issues.map((i) => i).sort((a, b) => a.numero!.localeCompare(b.numero!))[0];
    const col = first.coleccion;
    const year = first.fecha.year;
    // the hub, the title, a year in every language; the issue only at its Spanish address
    expect(home).toContain('href="/prensa/"');
    for (const p of ['prensa/index.html', `prensa/${col}/index.html`, `prensa/${col}/${year}/index.html`, `cy/prensa/${col}/${year}/index.html`]) expect(existsSync(join(DIST, p)), p).toBe(true);
    expect(isDeep(`prensa/${col}/${first.numero}/`)).toBe(true);
    expect(existsSync(join(DIST, 'cy', 'prensa', col, first.numero!, 'index.html'))).toBe(false);
    // a paper's page: one index of years and months (each month with issues a link to its section), no table; of a
    // collection cut from many papers, its years by decade and no months. The index stands before the chart.
    for (const c of prensaAbierta()) {
      const titlePage = raw(`prensa/${c.id}/index.html`);
      for (const { year: y, n } of anosDe(c.id)) {
        const enlaces = [...titlePage.matchAll(new RegExp(`href="/prensa/${c.id}/${y}/#mes-(\\d+)"`, 'g'))].map((m) => Number(m[1]));
        expect(titlePage.split(`id="ano-${y}"`), `${c.id} ${y}`).toHaveLength(2);
        const suyo = titlePage.split(`id="ano-${y}"`)[1];
        expect(suyo.slice(0, suyo.indexOf('</a>')), `${c.id} ${y}`).toContain(`href="/prensa/${c.id}/${y}/"`);
        if (c.cabecera_por_numero) {
          expect(suyo.slice(0, suyo.indexOf('</a>'))).toContain(cuantosNumeros(true, n));
          expect(enlaces).toEqual([]);
        } else expect(enlaces, `${c.id} ${y}`).toEqual(porMes(c.id, y).map((m) => m.month).filter(Boolean));
      }
      expect(titlePage).not.toContain('<table');
      const [indice, linea] = [titlePage.indexOf('class="pr-indice"'), titlePage.indexOf('id="lp-titulo"')];
      expect(indice).toBeGreaterThan(-1);
      expect(linea).toBeGreaterThan(indice);
    }
    const yearPage = raw(`prensa/${col}/${year}/index.html`);
    expect(yearPage).toContain(`href="/prensa/${col}/${first.numero}/"`);
    expect(yearPage).toMatch(/<h2 id="mes-\d+"/);
    expect(raw(`cy/prensa/${col}/${year}/index.html`)).toContain(`href="/prensa/${col}/${first.numero}/?l=cy"`);
    // an issue: its pages; of its text only the reading from the image, each article with its anchor
    // and state; a page still waiting is named and read in its image, never as machine text
    const issue = raw(`prensa/${col}/${first.numero}/index.html`);
    expect(issue.match(/<figure id="p\d+"/g) ?? []).toHaveLength(first.pages); // none: a clipping kept as text alone
    const texto = textoDe(col, first.numero!)!;
    if (legibles(texto).length) {
      expect(issue).toMatch(/<article id="a\d+" class="np-articulo/);
      expect(issue).toContain('np-estado-');
      expect(issue).toMatch(/data-copiar-enlace="a\d+" aria-describedby="a\d+-titulo"/);
      // a long issue stays light: each icon drawn once, and no scoping mark on its paragraphs
      for (const ico of ['copiar', 'escuchar']) expect(issue.split(`<symbol id="ico-${ico}"`)).toHaveLength(2);
      expect(issue).toContain('<use href="#ico-copiar"');
      expect(issue).not.toMatch(/<p[^>]*data-astro-cid-/);
    } else expect(issue).not.toContain('class="np-articulo');
    for (const a of texto.articulos.filter((x) => x.estado === 'ocr')) {
      const words = a.texto.join(' ').match(/[A-Za-z]{4,}(?: [A-Za-z]{4,}){3}/)?.[0];
      if (words) expect(issue, words).not.toContain(words);
    }
    if (legibles(texto).length && paginasPendientes(texto).length) expect(issue).toContain(`/media/${first.id}/p${String(paginasPendientes(texto)[0]).padStart(2, '0')}.webp" data-lb="np"`);
    if (!legibles(texto).length) expect(issue).toContain(t(claveDe(coleccion(col)!.cabecera_por_numero, 'en_curso')));
    // every edition an article names has its page: the article links to it
    for (const i of issues) {
      const page = join(DIST, 'prensa', i.coleccion, i.numero!, 'index.html');
      for (const [, e] of readFileSync(page, 'utf8').matchAll(/href="(\/eisteddfod\/(?:otros\/)?[a-z]+\/\d{4}\/)"/g)) expect(existsSync(join(DIST, e, 'index.html')), `${i.numero} → ${e}`).toBe(true);
    }
    // an issue of the first batch reads as text, italics as italics
    const leido = issues.find((i) => legibles(textoDe(col, i.numero!)).length > 0);
    if (leido) expect(raw(`prensa/${col}/${leido.numero}/index.html`)).toMatch(/<article id="a\d+" class="np-articulo[\s\S]*np-estado-(transcrito|corregido|traducido|revisado)/);
    expect(issue).toContain(first.source_url!);
    expect(issue).toContain('"@type":"PublicationIssue"');
    // an unknown rights status is not printed on the page
    if (first.rights?.includes('anhysbys')) expect(issue).not.toContain('anhysbys');
    if (first.pages > 0) expect(issue).toContain(`${MEDIA_BASE}/media/${first.id}/p01.webp`);
    const twin = raw(`prensa/${col}/${first.numero}.md`);
    if (legibles(texto).length) expect(twin).toContain('estado_del_texto: ');
    else expect(twin).toContain('transcripcion_pendiente: ');
    expect(twin).toContain('licencia_transcripcion: CC BY-SA 4.0');
    // no document page, no open-data row and no Pagefind entry for an issue: it has its own pages
    expect(existsSync(join(DIST, 'eisteddfod', 'item', first.id))).toBe(false);
    expect(raw('eisteddfod/datos/documentos.json')).not.toContain(first.id);
    // search: one file per year and their index; the tab on /buscar/
    const index = JSON.parse(raw('prensa/datos/texto/indice.json')) as { coleccion: string; year: number; n: number }[];
    expect(index.reduce((n, e) => n + e.n, 0)).toBe(issues.filter((i) => i.visibilidad === 'publico' && textoDe(i.coleccion, i.numero!)).length);
    // an issue published before its text is read: its pages, and a line saying the text is on its way
    const sinTexto = issues.find((i) => i.visibilidad === 'publico' && i.pages > 0 && !textoDe(i.coleccion, i.numero!));
    if (sinTexto) {
      expect(raw(`prensa/${sinTexto.coleccion}/${sinTexto.numero}/index.html`)).toContain(t(claveDe(coleccion(sinTexto.coleccion)!.cabecera_por_numero, 'en_curso')));
      expect(raw(`prensa/${sinTexto.coleccion}/${sinTexto.numero}.md`)).toContain('transcripcion_pendiente: todas las páginas');
    }
    const file = JSON.parse(raw(`prensa/datos/texto/${col}-${year}.json`));
    // machine text is searched but carries no headline, and a mark
    for (const a of file.numeros[0].arts) expect(a.length === 5 || (a.length === 6 && a[2] === '' && a[5] === 1) || (a.length === 7 && a[5] === 0)).toBe(true); // the last, with its translation
    expect(raw('buscar/index.html')).toContain('btab-prensa');
    const sitemap = raw('sitemap.xml');
    for (const p of ['prensa/', `prensa/${col}/`, `prensa/${col}/${year}/`, `prensa/${col}/${first.numero}/`]) expect(sitemap, p).toContain(`https://amgueddfa.org/${p}<`);
    expect(raw('llms.txt')).toContain('## Prensa');
  });

  it('every text the press search finds is on its issue page, in its article, where a result marks it', () => {
    // A result opens the article with the word marked (scripts/marcas.ts), in `h3 > [lang]` and `p[lang]`.
    // What both languages print the same is there once, in either's capitals and punctuation.
    const plano = (x: string) => fold(decodeEntities(x.replace(/<[^>]+>/g, ''))).replace(/[^\p{L}\p{N}]/gu, '');
    const faltan: string[] = [];
    const dir = join(DIST, 'prensa', 'datos', 'texto');
    if (!existsSync(dir)) return;
    for (const archivo of readdirSync(dir).filter((n) => n !== 'indice.json')) {
      const { coleccion: col, numeros: lista } = JSON.parse(readFileSync(join(dir, archivo), 'utf8')) as SearchYear;
      for (const { numero, arts } of lista) {
        const html = readFileSync(join(DIST, 'prensa', col, numero, 'index.html'), 'utf8');
        const piezasHtml = new Map(html.split(/(?=<article id="a\d+" class="np-articulo)/).slice(1).map((x) => [Number(x.match(/^<article id="a(\d+)"/)![1]), x.split('</article>')[0]]));
        for (const [n, , titulo, , texto, auto, tr] of arts) {
          if (auto) continue; // read in its page image
          const suyo = piezasHtml.get(n) ?? '';
          const bloques = new Set([...suyo.matchAll(/<(p|span) lang="[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => plano(m[2])));
          for (const x of [titulo, ...texto, ...(tr ? [tr[1], ...tr[2]] : [])]) if (plano(escapeHtml(x)) && !bloques.has(plano(escapeHtml(x)))) faltan.push(`${col}/${numero}#a${n}: ${x.slice(0, 60)}`);
        }
      }
    }
    expect(faltan).toEqual([]);
  });

  it('every issue with articles loads the script that marks the word searched', () => {
    const lleva = new Map<string, boolean>();
    /** A script, or one it imports, puts the notice (`np-marcas`). */
    const marca = (ruta: string): boolean => {
      if (!lleva.has(ruta)) {
        lleva.set(ruta, false);
        const js = existsSync(join(DIST, ruta)) ? readFileSync(join(DIST, ruta), 'utf8') : '';
        lleva.set(ruta, js.includes('np-marcas') || [...js.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)].some((m) => marca(join('_astro', m[1]))));
      }
      return lleva.get(ruta)!;
    };
    for (const c of prensaAbierta()) {
      for (const { numero } of numeros(c.id)) {
        const html = readFileSync(join(DIST, 'prensa', c.id, numero!, 'index.html'), 'utf8');
        if (!html.includes('class="np-articulo')) continue;
        const suyos = [...html.matchAll(/<script type="module"[^>]*?src="[^"]*?(_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
        expect(suyos.some(marca) || /<script type="module">[^<]*np-marcas/.test(html), `${c.id}/${numero}`).toBe(true);
      }
    }
  });

  it('«Documentos» can offer the same word in the papers, in every language, once they are open', () => {
    for (const l of LOCALES) {
      const html = readFileSync(join(DIST, l === DEFAULT_LOCALE ? '' : l, 'buscar', 'index.html'), 'utf8');
      expect(html.includes('data-en-diarios'), l).toBe(prensaAbierta().length > 0 && html.includes('btab-prensa'));
    }
  });

  it('the press front page: the search, the papers with one link each, a few stories, the years', () => {
    const abiertas = prensaAbierta();
    if (!abiertas.length) return;
    const relatos = historias();
    for (const l of LOCALES) {
      const p = l === DEFAULT_LOCALE ? '' : `${l}/`;
      const main = readFileSync(join(DIST, `${p}prensa/index.html`), 'utf8').split('<main')[1].split('</main>')[0];
      // in this order, for whoever looks for a surname first
      const orden = ['class="pr-buscar"', 'id="pr-diarios"', ...(relatos.length ? ['id="pr-historias"'] : []), 'id="lp-titulo"'].map((x) => main.indexOf(x));
      expect(orden, l).not.toContain(-1);
      expect(orden, l).toEqual([...orden].sort((a, b) => a - b));
      const form = main.split('<form')[1].split('</form>')[0];
      expect(form, l).toContain(`action="/${p}buscar/" method="get"`);
      expect(form, l).toContain('type="hidden" name="en" value="prensa"');
      expect(form, l).toContain('name="q"');
      expect(main.match(/class="btn"/g), l).toHaveLength(1);
      const tarjetas = main.split('id="pr-diarios"')[1].split('</ul>')[0].split('<li').slice(1);
      expect(tarjetas, l).toHaveLength(abiertas.length);
      tarjetas.forEach((x, k) => expect([...x.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]), l).toEqual([`/${p}prensa/${abiertas[k].id}/`]));
      // the first stories here; all of them on their own page, which exists only when they do not fit
      const filas = main.split('id="pr-historias"')[1]?.split('</section>')[0] ?? '';
      for (const h of enPortada(relatos)) expect(filas, `${l} ${h.id}`).toContain(`href="/${p}${h.url}"`);
      expect(filas.split('<li').length - 1, l).toBe(enPortada(relatos).length);
      const lista = join(DIST, `${p}prensa/historias/index.html`);
      expect(existsSync(lista), l).toBe(hayLista(relatos));
      expect(filas.includes(`href="/${p}prensa/historias/"`), l).toBe(hayLista(relatos));
      if (hayLista(relatos)) for (const h of relatos) expect(readFileSync(lista, 'utf8'), `${l} ${h.id}`).toContain(`href="/${p}${h.url}"`);
      // a story told only in Spanish says so in the other languages
      const avisa = l !== DEFAULT_LOCALE && enPortada(relatos).some((h) => h.solo_castellano);
      setLocale(l);
      try {
        expect(filas.includes(escapeHtml(t('plebiscito.idioma'))), l).toBe(avisa);
      } finally {
        setLocale(DEFAULT_LOCALE);
      }
    }
  });

  it('a press article and its translation are one, always in both languages, and both its addresses lead to it', () => {
    let pares = 0;
    for (const i of everything.filter((x) => x.numero && !x.hidden && x.visibilidad === 'publico')) {
      const lista = piezas(legibles(textoDe(i.coleccion, i.numero!)));
      if (!lista.some((p) => p.tr)) continue;
      const donde = `${i.coleccion}/${i.numero}`;
      const html = readFileSync(join(DIST, 'prensa', donde, 'index.html'), 'utf8');
      const articulos = html.split('<article id="').slice(1).map((x) => x.split('</article>')[0]);
      expect(articulos.map((x) => x.split('"')[0]), donde).toEqual(lista.map((p) => `a${p.a.n}`));
      for (const [k, { a, tr }] of lista.entries()) {
        if (!tr) continue;
        pares++;
        const x = articulos[k];
        expect(html.split(`id="a${tr.n}"`), `${donde} a${tr.n}`).toHaveLength(2);
        expect(x, `${donde} a${tr.n}`).toContain(`<span id="a${tr.n}" class="np-ancla"`);
        // every paragraph of both, each in its language, but the ones that say the same, once
        const solos = a.texto.length === tr.texto.length ? a.texto.filter((p, n) => iguales(p, tr.texto[n])).length : 0;
        const cuerpo = x.split('class="np-pie"')[0];
        expect(cuerpo.split(`<p lang="${tr.lang}"`).length - 1, `${donde} a${tr.n} ${tr.lang}`).toBe(tr.texto.length);
        expect(cuerpo.split(`<p lang="${a.lang}"`).length - 1, `${donde} a${a.n} ${a.lang}`).toBe(a.texto.length - solos);
        // a first paragraph that says the same in both is shown once, as printed: only its marks may differ
        const primero = solos && iguales(a.texto[0], tr.texto[0]) ? a.texto[0] : tr.texto[0];
        if (!/[*\n]/.test(primero)) expect(cuerpo, `${donde} a${tr.n}`).toContain(escapeHtml(primero));
        // who translated it, or that nobody has checked it, is always in sight
        expect(x, `${donde} a${tr.n}`).toMatch(tr.traductor ? new RegExp(`np-estado-traducido"[^>]*>[^<]*${tr.traductor}`) : /np-estado-traducido"[^>]*>traducción automática, en revisión|np-estado-traducido"[^>]*>Traducción automática, en revisión/);
      }
      // nothing to choose a language with inside the article: the site's own menu is the only one
      expect(html.split('class="np-marco"')[1].split('<footer')[0], donde).not.toMatch(/<select|role="tab"|data-idioma-ver|type="radio"/);
      // the index names each article once
      const indice = html.split('class="np-indice"')[1].split('</ol>')[0];
      expect([...indice.matchAll(/href="#a(\d+)"/g)].map((m) => Number(m[1])), donde).toEqual(lista.filter((p) => p.a.tipo !== 'aviso').map((p) => p.a.n));
    }
    expect(pares).toBeGreaterThan(600);
  });

  it('a document that moved to the press stands in its edition as its page there; its old address forwards (src/data/movidos.json)', () => {
    const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
    const refs = referencias();
    if (!refs.length) return;
    const ref = refs.find((r) => r.tipo === 'resultados') ?? refs[0];
    const p = ref.prensa!;
    const edition = read(`${ref.coleccion}/${ref.fecha.year}/index.html`);
    expect(edition).toContain(`data-item="${ref.id}"`);
    expect(edition).toContain(`href="${itemHref(ref)}"`);
    expect(itemHref(ref)).toMatch(new RegExp(`^/prensa/${p.coleccion}/${p.numero}/#[ap]\\d+$`));
    // no document page and no open-data row of its own: the old address forwards, keeping the anchor
    for (const old of [`eisteddfod/item/${ref.id}/index.html`, `item/${ref.id}/index.html`]) {
      const stub = raw(old);
      expect(stub, old).toContain(`location.replace("/prensa/${p.coleccion}/${p.numero}/"`);
      expect(stub, old).toContain('noindex');
    }
    expect(raw('eisteddfod/datos/documentos.json')).not.toContain(`"${ref.id}"`);
    // the article on the issue page names the edition back
    const issue = raw(`prensa/${p.coleccion}/${p.numero}/index.html`);
    expect(issue).toContain(`href="/eisteddfod/${ref.coleccion}/${ref.fecha.year}/"`);
  });

  it('«Recortes»: each clipping names its paper; partial dates, web notes and a held entry read right', () => {
    const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
    const ids = new Set(numeros('recortes').map((i) => i.numero));
    if (!ids.has('2010-00-00')) return;
    const title = raw('prensa/recortes/index.html');
    expect(title).toContain('href="/prensa/recortes/2006/"');
    // a year with a clipping of unknown month files it under «Sin mes», after the months
    const y2006 = raw('prensa/recortes/2006/index.html');
    expect(y2006).toContain('id="mes-0"');
    expect(y2006).toContain('Vistas del Valle, 2006');
    // a web note: its paper heads it, the year it is guessed is «hacia», no page images, the note above the text
    const web = raw('prensa/recortes/2010-00-00/index.html');
    expect(web).toMatch(/<h1[^>]*><span[^>]*>Municipalidad de Trevelin<\/span>, <span class="np-fecha"[^>]*>hacia 2010<\/span><\/h1>/);
    expect(web).toContain('class="small np-nota"');
    expect(web).not.toContain('class="np-paginas');
    expect(web).toContain('href="/eisteddfod/trevelin/2010/"');
    expect(raw('prensa/recortes/2010-00-00.md')).toContain('- diario: Municipalidad de Trevelin');
    // a lender's two-page clipping keeps the lender's credit and both pages
    const j = raw('prensa/recortes/1954-11-26/index.html');
    expect(j).toContain('Meirion Griffiths');
    expect(j).toContain('id="a2"');
    // the held entry: its card and a notice, never its page or its text (that stays off the repository)
    const held = raw('prensa/recortes/1969-10-28/index.html');
    expect(held).toContain('class="restricted"');
    expect(held).not.toContain('Polanco');
    expect(existsSync(join(DIST, 'prensa/recortes/1969-10-28.md'))).toBe(false);
    // the old addresses forward to the article; the edition keeps a card that opens it
    expect(raw('eisteddfod/item/7787ba3d410d/index.html')).toContain('location.replace("/prensa/recortes/2010-00-00/"');
    expect(read('trevelin/2010/index.html')).toContain('href="/prensa/recortes/2010-00-00/#a1"');
  });

  it('«Recortes» says «recorte», never «número», and a year leads to the one before, the one after and all of them', () => {
    // what the page itself says: nothing printed (headlines and texts carry their own lang), nor a clipping's own note
    const rotulos = (html: string) => decodeEntities(html.split('<main')[1].split('</main>')[0].replace(/<(\w+)[^>]* lang="[^"]*"[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' '));
    const pagina = (p: string) => readFileSync(join(DIST, p, 'index.html'), 'utf8');
    for (const c of prensaAbierta().filter((x) => x.cabecera_por_numero)) {
      const anos = anosDe(c.id).map((a) => a.year);
      expect(rotulos(pagina(`prensa/${c.id}`))).not.toMatch(/número/i);
      for (const [k, y] of anos.entries()) {
        const html = pagina(`prensa/${c.id}/${y}`);
        expect(rotulos(html), String(y)).not.toMatch(/número/i);
        const nav = html.split('class="pr-anos"')[1].split('</ul>')[0];
        expect([...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), String(y)).toEqual([...[anos[k - 1], anos[k + 1]].filter(Boolean).map((a) => `/prensa/${c.id}/${a}/`), `/prensa/${c.id}/#anos`]);
      }
      expect(pagina(`prensa/${c.id}`)).toContain('id="anos"');
      for (const i of numeros(c.id)) {
        const html = pagina(`prensa/${c.id}/${i.numero}`);
        for (const k of ['en_este_numero', 'numero_anterior', 'numero_siguiente', 'sin_texto', 'en_curso']) expect(html.includes(t(`prensa.${k}`)), `${i.numero} ${k}`).toBe(false);
      }
    }
  });

  it('«Cartas de la colonia»: every letter in the HTML, linked when its clipping is here; the clipping leads back', () => {
    const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
    const cartas = personas().flatMap((p) => p.lista);
    if (!cartas.some(leible)) return;
    for (const l of LOCALES.map((x) => (x === DEFAULT_LOCALE ? '' : `${x}/`))) {
      const page = raw(`${l}prensa/cartas/index.html`);
      expect(page.match(/data-orden="/g), l).toHaveLength(cartas.length);
      // the order and the names come before the first letter; nobody is called «* (1876)»
      const antes = page.slice(0, page.indexOf('data-orden="'));
      expect(antes, l).toContain('data-ver="ano"');
      for (const p of personas()) expect(antes, `${l} ${p.id}`).toContain(`href="#${p.id}"`);
      expect(page, l).not.toMatch(/\* \(\d{4}\)/);
      // from the clippings and from no other paper
      for (const c of prensaAbierta()) expect(raw(`${l}prensa/${c.id}/index.html`).split('<main')[1].includes(`href="/${l}prensa/cartas/"`), `${l} ${c.id}`).toBe(c.cabecera_por_numero === true);
      expect(raw('sitemap.xml')).toContain(`https://amgueddfa.org/${l}prensa/cartas/<`);
    }
    const page = raw('prensa/cartas/index.html');
    for (const c of cartas) {
      expect(page).toContain(`id="${c.id}"`);
      expect(page).toContain(cuando(c));
      for (const parte of c.partes) {
        if (!parte) continue;
        expect(page, c.id).toContain(`href="${enlaceParte(parte)}"`);
        expect(raw(`prensa/${parte.coleccion}/${parte.numero}/index.html`), c.id).toContain(`href="/prensa/cartas/#${c.id}"`);
      }
    }
    expect(page).toContain('href="/contacto/?pagina=%2Fprensa%2Fcartas%2F"');
    expect(raw('llms.txt')).toContain('https://amgueddfa.org/prensa/cartas/');
  });

  it('«La colonia en 1882, en números»: in every language, linked from Prensa and the letters', () => {
    const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
    for (const l of LOCALES.map((x) => (x === DEFAULT_LOCALE ? '' : `${x}/`))) {
      const page = raw(`${l}prensa/colonia-1882/index.html`);
      expect(page, l).not.toMatch(/colonia1882\.|\{\w+\}(?=[^<]*<\/(?:h2|p)>)/);
      expect(page, l).toMatch(/href="[^"]*recortes\/1883-04-26\/(?:\?l=\w+)?#a\d"/);
      expect(raw(`${l}prensa/cartas/index.html`), l).toContain(`href="/${l}prensa/colonia-1882/"`);
      expect(raw('sitemap.xml')).toContain(`https://amgueddfa.org/${l}prensa/colonia-1882/<`);
    }
    expect(raw('llms.txt')).toContain('https://amgueddfa.org/prensa/colonia-1882/');
  });

  it('a source page quotes the sentence of a post, with its author', () => {
    for (const s of siteSources().values()) {
      if (!s.url || !frasesDe(s.url).length || s.items.some((i) => isPublic(i))) continue;
      const page = readFileSync(join(DIST, 'fuente', s.slug, 'index.html'), 'utf8');
      expect(page.match(/class="fuente-frase"/g), s.slug).toHaveLength(frasesDe(s.url).length);
    }
  });

  it('legal pages exist, are linked from every page footer and the sitemap, and state the licences', () => {
    const pages = ['objetivos', 'derechos', 'privacidad', 'cookies', 'creditos'];
    for (const p of pages) expect(existsSync(distPath(p, 'index.html')), p).toBe(true);
    for (const f of ['index.html', 'chubut/2024/index.html']) {
      const html = read(f);
      for (const p of pages) expect(html, `${f} → ${p}`).toMatch(new RegExp(`href="[^"]*/${p}/?"`));
    }
    const sitemap = read('sitemap.xml');
    for (const p of pages) expect(sitemap).toContain(`/${p}/`);
    const obj = read('objetivos/index.html');
    expect(obj).toContain('AGPL-3.0');
    expect(obj).toContain('CC BY-SA 4.0');
    expect(obj).toContain('github.com/kevinch3/amgueddfa-eisteddfod');
    // no sponsor block: no logo, no link, in any language
    for (const f of ['objetivos/index.html', 'cy/objetivos/index.html']) {
      expect(read(f)).not.toContain('patrocinio-kr.svg');
      expect(read(f)).not.toContain('kevinroberts.ar');
    }
    expect(existsSync(distPath('patrocinio-kr.svg'))).toBe(false);
    expect(read('derechos/index.html')).toContain('11.723');
    expect(read('privacidad/index.html')).toContain('25.326');
    // No legal text marked as a draft (the storage key amg:borrador-video:<video> on /cookies/ is a name, not prose).
    for (const p of pages) expect(read(`${p}/index.html`)).not.toMatch(/(?<!amg:)borrador|revisión con las asociaciones/i);
    const contrib = read('contribuir/index.html');
    expect(contrib).toContain('CC BY-SA 4.0');
    expect(contrib).toMatch(/href="[^"]*\/derechos\/?"/);
    expect(read('index.html')).toMatch(/href="[^"]*\/objetivos\/?"/);
    const root = join(__dirname, '..');
    expect(readFileSync(join(root, 'LICENSE'), 'utf8')).toContain('GNU AFFERO GENERAL PUBLIC LICENSE');
    expect(readFileSync(join(root, 'LICENSE-DATA.md'), 'utf8')).toContain('CC BY-SA 4.0');
  });

  describe('every page in every language', () => {
    const OTHERS = LOCALES.filter((l) => l !== DEFAULT_LOCALE);
    const SITE = 'https://amgueddfa.org';
    /** Spanish pages, as paths relative to dist ("index.html", "chubut/1937/index.html"). */
    const spanishPages = () =>
      htmlFiles()
        .map((f) => f.slice(DIST.length + 1))
        .filter((f) => !([...OTHERS, ...RETIRED_LANGS] as readonly string[]).includes(f.split('/')[0]));
    /** The same text in another language, for assertions. */
    const tIn = (l: (typeof LOCALES)[number], key: string, vars?: Record<string, string | number>) => {
      setLocale(l);
      try {
        return t(key, vars);
      } finally {
        setLocale(DEFAULT_LOCALE);
      }
    };
    const pub = () => placed.find((i) => !i.restricted && !i.hidden)!;

    it('each language has a copy of every Spanish page but deep pages, which are built once (rule 4)', () => {
      const pages = spanishPages();
      expect(pages.length).toBeGreaterThan(500);
      const deep = (p: string) => isDeep(at(p).replace(/index\.html$/, '')); // old Spanish addresses (#189) included
      expect(pages.filter(deep).length).toBeGreaterThan(1500);
      for (const l of OTHERS) {
        const missing = pages.filter((p) => !deep(p)).map((p) => (p === '404.html' ? '404/index.html' : p)).filter((p) => !existsSync(distPath(l, p)));
        expect(missing, l).toEqual([]);
        expect(pages.filter(deep).filter((p) => existsSync(join(DIST, l, p))), l).toEqual([]);
        expect(Object.keys(readDict(DIST, l)).length, l).toBeGreaterThan(500);
      }
    });

    it('pages say their language, canonical address and every alternate', () => {
      for (const l of LOCALES) {
        const prefix = l === DEFAULT_LOCALE ? '' : `${l}/`;
        for (const page of ['', 'eisteddfod/', 'eisteddfod/chubut/1937/', 'privacidad/']) {
          const html = readFileSync(join(DIST, `${prefix}${page}index.html`), 'utf8');
          expect(html, `${l} ${page}`).toContain(`<html lang="${LOCALE_INFO[l].tag}"`);
          expect(html, `${l} ${page}`).toContain(`<link rel="canonical" href="${SITE}/${prefix}${page}"`);
          for (const a of LOCALES) {
            const ap = a === DEFAULT_LOCALE ? '' : `${a}/`;
            expect(html, `${l} ${page} → ${a}`).toContain(`<link rel="alternate" hreflang="${LOCALE_INFO[a].tag}" href="${SITE}/${ap}${page}"`);
          }
          expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE}/${page}"`);
          expect(html).toContain(`<meta property="og:locale" content="${LOCALE_INFO[l].og}"`);
        }
        // A deep page: one address for every language, no alternates; the browser sets the language.
        const page = `eisteddfod/item/${pub().id}/`;
        const html = l === DEFAULT_LOCALE ? read(`${page}index.html`) : deepIn(`${l}/${page}index.html`)!;
        expect(html, l).toContain(`<html lang="${LOCALE_INFO[l].tag}"`);
        expect(html, l).toContain(`<link rel="canonical" href="${SITE}/${page}"`);
        expect(html, l).not.toContain('<link rel="alternate" hreflang=');
      }
    });

    it('the interface is translated, and Spanish chrome does not leak into other languages', () => {
      for (const l of OTHERS) {
        const home = read(`${l}/index.html`);
        for (const k of ['nav.tareas', 'nav.lugares', 'album.titulo', 'pie.enlaces.privacidad']) expect(home, `${l} ${k}`).toContain(tIn(l, k));
        expect(home, l).not.toContain('>Tareas rápidas<');
        expect(home, l).not.toContain('Saltar al contenido');
        const year = read(`${l}/chubut/1937/index.html`);
        expect(year, l).toContain(tIn(l, 'edicion.recuerdos_titulo'));
        expect(year, l).toMatch(new RegExp(`<meta name="description" content="${tIn(l, 'festivales.chubut')} 1937`));
      }
      // Welsh pages use the Welsh festival names, without repeating them underneath.
      const cy = read('cy/chubut/index.html');
      expect(cy).toContain('<h1 class="cartel">Eisteddfod y Wladfa</h1>');
      expect(cy).not.toContain('<p class="cy" lang="cy">');
    });

    it('internal links stay in the page language; files keep one address', () => {
      for (const l of OTHERS) {
        for (const page of ['index.html', 'chubut/1937/index.html', `item/${pub().id}/index.html`]) {
          const html = read(`${l}/${page}`);
          const tags = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
          const bad = tags
            .filter((a) => !/\shreflang=/.test(a)) // the language menu links to the others on purpose
            .map((a) => a.match(/href="(\/[^"]*)"/)?.[1])
            .filter((h): h is string => !!h && !h.startsWith(`/${l}/`) && !(isDeep(h) && new URL(h, SITE).searchParams.get('l') === l) && !/\.[a-z0-9]+(?:[?#].*)?$/i.test(h.split('?')[0]));
          expect(bad, `${l} ${page}`).toEqual([]);
        }
        expect(read(`${l}/index.html`)).toContain('src="/contacto.png"');
      }
    });

    it('the language menu lists every language, marking the current one', () => {
      const html = read('zh/chubut/1937/index.html');
      expect(html).toContain('<details class="menu-cabecera idiomas" data-menu>');
      for (const l of LOCALES) expect(html).toContain(`hreflang="${LOCALE_INFO[l].tag}" lang="${LOCALE_INFO[l].tag}" data-idioma="${l}"`);
      expect(html).toMatch(/data-idioma="zh" aria-current="true"/);
      expect(html).toContain(tIn('zh', 'idiomas.original'));
      expect(read('chubut/1937/index.html')).not.toContain(t('idiomas.original'));
    });

    it('structured data points at the page in its language', () => {
      const year = read('en/chubut/1937/index.html');
      expect(year).toContain(`"url":"${SITE}/en/eisteddfod/chubut/1937/"`);
      expect(read('zh/index.html')).toContain(`"inLanguage":"zh-Hans"`);
    });

    it('missing addresses in another language hop to that language\'s 404, keeping the address', () => {
      const root = read('404.html');
      expect(root).toContain("'/404/?desde='");
      for (const l of OTHERS) {
        const html = read(`${l}/404/index.html`);
        expect(html, l).toContain(`<html lang="${LOCALE_INFO[l].tag}"`);
        expect(html, l).toContain('history.replaceState');
        expect(html, l).toContain(tIn(l, 'no_encontrada.titulo'));
        expect(html, l).not.toContain("'/404/?desde='");
      }
    });

    it('an address in a language the site no longer has leads to the same page in Spanish, and nothing names it (#537)', () => {
      const raw = (p: string) => readFileSync(join(DIST, p), 'utf8');
      const deep = (p: string) => isDeep(p.replace(/index\.html$/, ''));
      const forwards = (html: string) => html.includes('http-equiv="refresh"');
      const pages = spanishPages().filter((p) => p !== '404.html' && !deep(p) && !forwards(raw(p)));
      expect(pages.length).toBeGreaterThan(500);
      for (const l of RETIRED_LANGS) {
        for (const p of pages) {
          const to = `/${p.replace(/index\.html$/, '')}`;
          const html = raw(`${l}/${p}`);
          expect(html, `${l}/${p}`).toContain(`location.replace(${JSON.stringify(to)} + location.search + location.hash)`);
          expect(html, `${l}/${p}`).toContain(`<link rel="canonical" href="${SITE}${to}">`);
        }
        // Only forwarding pages, one for each page.
        expect(htmlFiles(join(DIST, l)).length, l).toBe(pages.length);
        for (const p of ['index.html', 'cy/index.html', 'eisteddfod/chubut/1937/index.html', `eisteddfod/item/${pub().id}/index.html`, 'sitemap.xml', 'llms.txt']) {
          expect(raw(p), `${p} ${l}`).not.toMatch(new RegExp(`hreflang="${l}"|data-idioma="${l}"|amgueddfa\\.org/${l}/|[?&]l=${l}\\b`));
        }
        expect(existsSync(join(DIST, 'i18n-paginas', `${l}.json`)), l).toBe(false);
      }
    });

    it('the email link always lands on /ingresar/, which forwards other languages', () => {
      expect(read('ingresar/index.html')).toContain("q.get('lang')");
      for (const l of OTHERS) expect(read(`${l}/ingresar/index.html`), l).not.toContain("q.get('lang')");
    });

    it('translated legal pages say the Spanish text prevails and link to it', () => {
      for (const p of ['objetivos', 'derechos', 'privacidad', 'cookies', 'creditos']) {
        expect(read(`${p}/index.html`), p).not.toContain('data-traduccion');
        for (const l of OTHERS) {
          const html = read(`${l}/${p}/index.html`);
          expect(html, `${l} ${p}`).toContain('data-traduccion');
          expect(html, `${l} ${p}`).toContain(`href="/${p}/" hreflang="es-AR"`);
        }
      }
      expect(read('cy/objetivos/index.html')).toContain('deed.cy');
      expect(read('derechos/index.html')).toContain('docs.github.com/es/');
    });

    it('the sitemap lists public pages in every language, still not private ones', () => {
      const sitemap = read('sitemap.xml');
      for (const l of OTHERS) {
        expect(sitemap, l).toContain(`<loc>${SITE}/${l}/</loc>`);
        expect(sitemap, l).toContain(`<loc>${SITE}/${l}/eisteddfod/</loc>`);
        expect(sitemap, l).not.toContain(`<loc>${SITE}/${l}/eisteddfod/item/`);
        expect(sitemap, l).toContain(`<loc>${SITE}/${l}/eisteddfod/chubut/1937/</loc>`);
      }
      expect(sitemap).toContain(`<loc>${SITE}/eisteddfod/item/${pub().id}/</loc>`);
      for (const p of ['admin', 'perfil', 'ingresar', 'contribuir']) expect(sitemap).not.toContain(`/${p}/`);
      for (const i of catalog.filter((x) => x.restricted)) expect(sitemap, i.id).not.toContain(`/item/${i.id}/`);
      const robots = read('robots.txt');
      expect(robots).toContain('Disallow: /*/admin/');
      expect(read('llms.txt')).toContain(`${SITE}/cy/`);
    });

    it('restricted documents stay hidden in every language', () => {
      for (const l of OTHERS) {
        for (const i of catalog.filter((x) => x.restricted)) {
          const html = read(`${l}/item/${i.id}/index.html`);
          expect(html, `${l} ${i.id}`).not.toContain(`media/${i.id}`);
          expect(html, `${l} ${i.id}`).toContain(tIn(l, 'item.restringido'));
        }
      }
    });

    it('no Spanish interface text on any translated page: only archive content, marked with its language', () => {
      // Visible and attribute text of a page, minus <script>/<style> and any element in
      // another language than the page's (archive and community text carries lang="es").
      const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
      const pageText = (html: string, pageLang: string): string => {
        const out: string[] = [];
        const stack: { tag: string; skip: boolean }[] = [];
        const skipping = () => stack.some((e) => e.skip);
        const re = /<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(html))) {
          if (m[4] !== undefined) {
            if (!skipping() && m[4].trim()) out.push(m[4]);
            continue;
          }
          const [, close, rawTag, attrs] = m;
          const tag = rawTag.toLowerCase();
          if (close) {
            const i = stack.map((e) => e.tag).lastIndexOf(tag);
            if (i >= 0) stack.splice(i);
            continue;
          }
          const lang = /\slang="([^"]*)"/.exec(attrs)?.[1];
          const skip = tag === 'script' || tag === 'style' || (lang !== undefined && tag !== 'html' && !lang.startsWith(pageLang));
          if (!skipping() && !skip) {
            for (const a of attrs.matchAll(/\s(?:alt|title|aria-label|placeholder)="([^"]*)"/g)) out.push(a[1]);
            if (tag === 'meta' && /\s(?:name="description"|property="og:(?:title|description)")/.test(attrs)) out.push(/\scontent="([^"]*)"/.exec(attrs)?.[1] ?? '');
          }
          if (tag === 'script' || tag === 'style') {
            const end = html.indexOf(`</${tag}>`, re.lastIndex);
            re.lastIndex = end < 0 ? html.length : end + tag.length + 3;
          } else if (!VOID.has(tag) && !attrs.endsWith('/')) stack.push({ tag, skip });
        }
        return out.join('\n').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
      };
      // Archive content in its original words: document titles, YouTube titles and channels.
      const vids = (videosData as { videos: Video[] }).videos;
      // Source names (catalog labels, what contributions cite) are archive content too: they title source pages.
      const cited = (approved as Contribution[]).map((c) => splitFuente(String(c.payload?.fuente ?? '')).label).filter(Boolean);
      const content = [...new Set([...catalog.map((i) => i.title), ...catalog.map((i) => i.source_label), ...cited, ...vids.map((v) => v.title), ...vids.map((v) => v.channel)])].sort((a, b) => b.length - a.length);
      const flat = (o: Record<string, unknown>, p = ''): [string, string][] =>
        Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v as Record<string, unknown>, `${p}${k}.`)));
      const es = flat(JSON.parse(readFileSync(join(__dirname, '..', 'src', 'i18n', 'es-AR.json'), 'utf8')));
      let pages = 0;
      for (const l of OTHERS) {
        const own = new Map(flat(JSON.parse(readFileSync(join(__dirname, '..', 'src', 'i18n', `${LOCALE_INFO[l].tag}.json`), 'utf8'))));
        // Spanish interface strings this language words differently, cut at their {placeholders}.
        const needles = [...new Set(es.filter(([k, v]) => own.get(k) !== v && !v.startsWith('http')).flatMap(([, v]) => v.split(/\{\w+\}/).map((x) => x.trim())).filter((x) => x.length >= 12))];
        const leaks: string[] = [];
        // Issues of the press share one template and are long: one in twelve stands for them (the build itself checks every swap).
        const deep = (deepPages(DIST) as string[]).filter((p, k) => !p.startsWith('prensa/') || k % 12 === 0);
        for (const file of [...htmlFiles(distPath(l)), ...deep.map((p: string) => join(DIST, l, p, 'index.html'))]) {
          pages++;
          const swapped = deepIn(file.slice(DIST.length + 1));
          // A deep page has one address, described in Spanish for search engines: what a visitor reads is its title and body.
          const html = swapped === null ? readFileSync(file, 'utf8') : swapped.replace(/<head>[\s\S]*<\/head>/, (h) => h.match(/<title>[\s\S]*?<\/title>/)?.[0] ?? '');
          // The printed text of a press issue is archive content whatever its mark says: a page marked Welsh carries Spanish notices (#264).
          const body = /[\\/]prensa[\\/]/.test(file) ? html.replace(/<p lang="[^"]*"[^>]*>[\s\S]*?<\/p>/g, '') : html;
          let text = pageText(body, LOCALE_INFO[l].tag.split('-')[0]);
          for (const c of content) text = text.split(c).join(' ');
          const hit = needles.find((n) => text.includes(n));
          if (hit) leaks.push(`${file.slice(DIST.length + 1)}: ${hit}`);
        }
        expect(leaks, l).toEqual([]);
      }
      expect(pages).toBeGreaterThan(5000);
    }, 120_000); // scans every translated page; grows with each press batch

    it('a browser loads only its page language: each language is its own chunk', () => {
      const chunks = readdirSync(distPath('_astro')).filter((n) => n.endsWith('.js'));
      for (const l of OTHERS) expect(chunks.some((n) => n.startsWith(`${LOCALE_INFO[l].tag}.`)), l).toBe(true);
      const english = tIn('en', 'legal.cookies.analitica_titulo');
      const holders = chunks.filter((n) => readFileSync(distPath('_astro', n), 'utf8').includes(english));
      expect(holders.length).toBe(1);
      expect(holders[0].startsWith('en-GB.')).toBe(true);
    });
  });

  describe('accessibility and automation', () => {
    const OTHERS = LOCALES.filter((l) => l !== DEFAULT_LOCALE);
    const pages = ['index.html', 'chubut/1937/index.html', 'contribuir/index.html', 'accesibilidad/index.html'];

    it('the accessibility statement exists in every language, is in the sitemap and linked from every footer', () => {
      expect(existsSync(distPath('accesibilidad/index.html'))).toBe(true);
      for (const l of OTHERS) expect(existsSync(distPath(l, 'accesibilidad/index.html')), l).toBe(true);
      expect(read('sitemap.xml')).toContain('/accesibilidad/</loc>');
      for (const f of ['index.html', 'chubut/1937/index.html', 'cy/index.html', 'zh/item/' + catalog.find((i) => !i.restricted)!.id + '/index.html']) {
        expect(read(f), f).toMatch(/<p class="pie-normas small">[\s\S]*?href="[^"]*\/accesibilidad"/);
      }
      const html = read('accesibilidad/index.html');
      expect(html).toContain(WCAG.uri);
      expect(html).toContain('26.653');
      expect(html).toContain('EN 301 549');
      expect(html).toContain('16 de noviembre de 2026');
      expect(EVALUATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('no conformance logo while the site is only partially conformant (CLAIM is null); with a claim, the logo file is served', () => {
      const html = read('accesibilidad/index.html');
      if (CLAIM) {
        expect(html).toContain('data-conformidad="total"');
        expect(existsSync(join(__dirname, '..', 'public', WCAG.logo))).toBe(true);
        expect(read('index.html')).toContain(`href="${WCAG.explanation}"`);
      } else {
        expect(html).toContain('data-conformidad="parcial"');
        for (const f of htmlFiles().slice(0, 50)) expect(readFileSync(f, 'utf8'), f).not.toContain('wcag-logo');
      }
    });

    it('reading settings: applied before paint on every page, offered in the header and on the statement', () => {
      for (const f of pages) {
        const html = read(f);
        const head = html.slice(0, html.indexOf('</head>'));
        expect(head.indexOf('amg:lectura'), f).toBeGreaterThan(-1);
        expect(head.indexOf('amg:lectura'), f).toBeLessThan(head.indexOf('stylesheet') === -1 ? Infinity : head.indexOf('stylesheet'));
        expect(html, f).toContain('<details class="menu-cabecera lectura-menu" data-menu>');
        for (const k of AJUSTES) for (const v of OPCIONES[k]) expect(html, `${f} ${k}=${v}`).toContain(`value="${v}" data-ajuste="${k}"`);
      }
      // Two copies on the statement page, with distinct radio names.
      const html = read('accesibilidad/index.html');
      expect(html).toContain('name="lectura-cab-texto"');
      expect(html).toContain('name="lectura-pag-texto"');
      expect(read('cookies/index.html')).toContain('amg:lectura');
    });

    it('the icon-only menu buttons have a text name; scrollable tables can be reached by keyboard', () => {
      const html = read('index.html');
      expect(html).toMatch(/<summary title="Ajustes de lectura">[\s\S]*?<span class="sr-only">Ajustes de lectura<\/span>/);
      expect(read('cookies/index.html')).toContain('class="legal-tabla" tabindex="0" role="region" aria-labelledby="cookies-tabla"');
    });

    it('archive and community text is marked as Spanish on translated pages only (WCAG 3.1.2)', () => {
      const item = catalog.find((i) => !i.restricted && !i.hidden)!;
      expect(read(`en/item/${item.id}/index.html`)).toMatch(/<h1 lang="es">/);
      // A deep page is read in any language from its Spanish page, so it marks content there too (rule 4).
      expect(read(`item/${item.id}/index.html`)).toMatch(/<h1 lang="es">/);
      expect(read('zh/general/chubut/index.html')).toMatch(/<span lang="es">/);
      for (const f of ['index.html', 'chubut/1937/index.html']) expect(read(f), f).not.toContain('lang="es"');
    });

    it('WebMCP: tools are registered from every page, forms are agent-fillable but never auto-submitted', () => {
      const chunks = readdirSync(distPath('_astro')).filter((n) => n.endsWith('.js')).map((n) => readFileSync(distPath('_astro', n), 'utf8'));
      for (const name of ['get_page_info', 'search_documents', 'list_editions', 'get_edition', 'open_page', 'set_language', 'set_reading_settings']) {
        expect(chunks.some((js) => js.includes(`"${name}"`) || js.includes(`'${name}'`) || js.includes('`' + name + '`')), name).toBe(true);
      }
      for (const f of ['contribuir/index.html', 'cy/contribuir/index.html']) {
        const html = read(f);
        expect(html, f).toContain('toolname="add_edition_fact"');
        expect(html, f).toContain('toolname="share_memory"');
        expect(html, f).not.toContain('toolautosubmit');
        expect(html, f).toMatch(/name="text"[^>]*toolparamdescription=/);
        expect(html, f).toMatch(/name="field"[^>]*toolparamdescription=/);
      }
      expect(read('contribuir/index.html')).not.toMatch(/<form[^>]*panel-subir[^>]*toolname/); // a file cannot be filled in by an agent
    });

    it('automation hints: open data, llms.txt and (only with a token) the WebMCP origin trial', () => {
      const html = read('index.html');
      expect(html).toContain('<link rel="alternate" type="application/json" href="https://amgueddfa.org/eisteddfod/datos/ediciones.json"');
      expect(html).toContain('<link rel="alternate" type="application/json" href="https://amgueddfa.org/eisteddfod/datos/documentos.json"');
      expect(html).toContain('<link rel="help" type="text/plain" href="https://amgueddfa.org/llms.txt"');
      const root = join(__dirname, '..');
      const token = loadEnv('production', root, 'PUBLIC_').PUBLIC_WEBMCP_OT_TOKEN || process.env.PUBLIC_WEBMCP_OT_TOKEN;
      expect(html.includes('http-equiv="origin-trial"')).toBe(Boolean(token));
      const llms = read('llms.txt');
      for (const k of ['WebMCP', 'search_documents', 'add_edition_fact', 'accesibilidad/']) expect(llms).toContain(k);
    });
  });
});
