# Artículos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add long-form historical articles: Markdown files with build-checked archive shortcodes, an index, article pages, Markdown twins, and an "Artículos sobre este período" block on year pages.

**Architecture:**
- Articles are an Astro content collection (`src/content/articulos/*.md`). Astro only validates the header.
- The body is rendered by a pure module (`src/lib/articulos.ts`) per page and per locale. It takes shortcodes out, renders the Markdown with `marked`, and puts the shortcodes back as HTML cards.
- Lookups (catalog, videos, editions, `url()`) are injected through a context object, so the pure module is unit-tested without Astro.
- `src/lib/articulos-data.ts` connects the collection and the real lookups.

**Tech Stack:** Astro 7.0.0, TypeScript, vitest 5.1.0, `marked` (new, pinned exact), `astro/zod`, `astro/loaders`.

**Spec:** `docs/superpowers/specs/2026-12-07-articulos-design.md`

## Global Constraints
- **URLs:** pages live at `/eisteddfod/articulos/…`. Always build links with `url('articulos/…')` from `src/lib/paths.ts` and add `'articulos'` to `EISTEDDFOD_PAGES`. Articles are **not** deep pages: they build per locale.
- **Strings:**
  - Interface text uses `t()`.
  - Every new key goes in all 7 files in `src/i18n/`, and each file must be really translated, not a copy (`tests-js/i18n.test.ts` enforces both).
  - Spanish is es-AR with *vos*.
  - Visible text says "eisteddfod(au)", never "festival(es)".
- **Invalid shortcodes and invalid `ediciones` fail the build.** The error names `<file>:<line>`.
- **Drafts:** `borrador: true` articles exist only when `import.meta.env.PUBLIC_BORRADORES === '1'`.
- **Copy:** the rights line is exactly `© {autor}, publicado con permiso.`. The year-page section title is exactly `Artículos sobre este período`.
- **Git:**
  - Work only in `../amgueddfa-wt-articulos`, on branch `articulos`.
  - Commit messages are in English and carry **no AI attribution or trailers**.
  - The PR is titled `sitio: articles section`. The user merges.
- **Styling:** use only the existing CSS tokens (`--highlight`, `--paper-hi`, `--rule`, `--ink-soft`, `--sans`, `--measure`, `--edge`). The look must match the approved mockups described in the spec.

## Review Focus
1. **A shortcode inside a fenced code block** (an author showing the syntax in the guide or an article) must stay literal text, not become a card. Test in Task 1.
2. **Hostile or odd text in a `fuente` description, a catalog title or a video title** (`<`, `&`, quotes) must be HTML-escaped. Test in Task 1.
3. **A block shortcode written mid-sentence** (`ver [[item:abc]] acá`) must be an error ("debe ir solo en su línea"), not silently printed. Test in Task 1.
4. **A malformed timestamp** (`@12:75`, `@abc`) must be an error, not start at 0. Test in Task 1.
5. **A locale with no translation** (`/zh/…`) must show the original with `lang` set to the original's language and no "Traducido" note. A translation must never be listed as a separate article. Test in Task 2.

---

### Task 1: Shortcode parsing and article rendering (pure)

**Files:**
- Create: `src/lib/articulos.ts`
- Test: `tests-js/articulos.test.ts`
- Modify: `package.json` (add `marked` 18.4.0 to `dependencies`, exact) via `npm install marked@18.4.0 --save-exact`

**Interfaces:**
- Produces (exported from `src/lib/articulos.ts`):
  - `type Lang = 'es' | 'cy' | 'en'`
  - `type Shortcode = { kind: 'item'; id: string } | { kind: 'video'; id: string; start: number } | { kind: 'fuente'; url: string; desc: string } | { kind: 'edicion'; coleccion: string; year: number }`
  - `parseTime(s: string): number`: `'12:30'` → 750, `'1:02:03'` → 3723. Returns `NaN` when invalid (seconds or minutes ≥ 60 in a position that isn't the first, or non-digits).
  - `parseShortcode(inner: string): Shortcode | null`: `inner` is the text between `[[` and `]]`. Returns null for an unknown kind or a bad shape. Item ids match `/^[0-9a-f]{12}$/`, video ids `/^[A-Za-z0-9_-]{11}$/`, and a `fuente` url must start with `https://` or `http://`.
  - `interface ArchivoCtx { item(id: string): { title: string; href: string; thumb: string | null; meta: string } | null; video(id: string): { title: string; meta: string; thumb: string; href: string } | null; edicion(coleccion: string, year: number): { href: string; label: string } | null; t(key: string, vars?: Record<string, string | number>): string }`
  - `class ArticuloError extends Error` (the message lists every problem as `<file>:<line>: <reason>`)
  - `renderArticulo(body: string, file: string, ctx: ArchivoCtx, lineOffset = 0): string`: returns HTML and throws `ArticuloError` collecting **all** problems.
  - `readingMinutes(body: string): number`: words ÷ 200, rounded up, minimum 1.
  - `escapeHtml(s: string): string`

Rendering approach:
1. Walk the body line by line, tracking fenced blocks (```` ``` ```` / `~~~`). Outside fences:
   - A line that is exactly one block shortcode (after trimming) becomes the placeholder `<!--art:N-->`.
   - A block shortcode anywhere else is an error.
   - Inline `[[edicion:…]]` becomes `<!--art:N-->` in place.
2. Run `marked.parse(src, { async: false, gfm: true })`.
3. Replace each placeholder (and a `<p><!--art:N--></p>` wrapper for block ones) with its card HTML.
4. Errors report `file:(bodyLine + lineOffset)`. `bodyLine` is 1-based, and `lineOffset` is an optional 4th parameter (default 0) that the data layer sets to the header's line count, so the line matches the file.

Card markup (CSS classes are used by Task 2):
- `item`: `<a class="art-embed" href="{href}"><img src="{thumb}" alt="" loading="lazy"> <span class="t"><span class="k">{t('articulos.card_documento')}</span><span class="ti">{title}</span><span class="m">{meta}</span></span></a>`. Omit the `<img>` when thumb is null.
- `video`: `<div class="art-videos" data-videos><ul class="videos"><li class="video art-video" data-video="{id}" data-title="{title}" data-start="{start}"><a href="{href}" rel="noopener" target="_blank"> …thumb in <span class="vframe">…, kicker t('articulos.card_video'), and when start>0 the badge t('articulos.desde', {tiempo}) where tiempo is m:ss or h:mm:ss… </a></li></ul></div>`. `href` gets `&t={start}s` when start>0.
- `fuente`: `<div class="art-fuente"><p class="k">{t('articulos.card_fuente')}</p><p>{desc} <a href="{url}" rel="noopener" target="_blank">{t('articulos.ver_fuente')}</a></p></div>`
- `edicion`: `<a href="{href}">{label}</a>`

- [ ] **Step 1: Write the failing tests** in `tests-js/articulos.test.ts`, using a fake `ctx` where item `'aaaaaaaaaaaa'` exists, item `'bbbbbbbbbbbb'` returns null, video `'dQw4w9WgXcQ'` exists, `edicion('chubut', 1954)` exists, and `t` returns `key` + JSON of vars.
```ts
it('parseTime', () => { expect(parseTime('12:30')).toBe(750); expect(parseTime('1:02:03')).toBe(3723); expect(parseTime('12:75')).toBeNaN(); expect(parseTime('abc')).toBeNaN(); });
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
it('block shortcode mid-sentence is an error', () => {
  expect(() => renderArticulo('ver [[item:aaaaaaaaaaaa]] acá', 'x.md', ctx)).toThrow(/x\.md:1: .*solo en su línea/);
});
it('shortcodes in fenced code stay literal', () => {
  const html = renderArticulo('```\n[[item:bbbbbbbbbbbb]]\n```', 'x.md', ctx);
  expect(html).toContain('[[item:bbbbbbbbbbbb]]');
});
it('escapes titles and descriptions', () => {
  const html = renderArticulo('[[fuente:https://x.org | <b>a & "b"</b>]]', 'x.md', ctx);
  expect(html).toContain('&lt;b&gt;a &amp; &quot;b&quot;&lt;/b&gt;');
});
it('readingMinutes', () => { expect(readingMinutes('palabra '.repeat(401))).toBe(3); expect(readingMinutes('')).toBe(1); });
```

- [ ] **Step 2: Run them and confirm they fail.** Run `npx vitest run tests-js/articulos.test.ts`. Expected: FAIL (module not found).

- [ ] **Step 3: Install marked and implement `src/lib/articulos.ts`** to the interfaces above. Error reasons, in Spanish:
  - `shortcode desconocido`
  - `documento inexistente o no público: <id>`
  - `video inexistente: <id>`
  - `edición inexistente: <c>/<y>`
  - `tiempo inválido`
  - `debe ir solo en su línea`

- [ ] **Step 4: Run the tests and confirm they pass.** Run `npx vitest run tests-js/articulos.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add package.json package-lock.json src/lib/articulos.ts tests-js/articulos.test.ts
git commit -m "articles: shortcode parsing and rendering"
```

---

### Task 2: Collection, versions and data layer

**Files:**
- Create: `src/content.config.ts`, `src/lib/articulos-data.ts`
- Modify: `src/lib/articulos.ts` (add the pure helpers below), `tests-js/articulos.test.ts`

**Interfaces:**
- Consumes: Task 1 exports.
- Produces, pure, in `src/lib/articulos.ts`:
  - `interface ArticuloData { title: string; autor: string; autorBio?: string; fecha: Date; lang: Lang; resumen: string; portada?: { src: string; alt: string }; periodo?: { desde: number; hasta: number }; ediciones?: { coleccion: string; year: number }[]; tags?: string[]; borrador: boolean; traducidoDe?: Lang }`
  - `interface Articulo { slug: string; lang: Lang; file: string; body: string; data: ArticuloData }`. `slug` is the file's base name without a `.cy`/`.en`/`.es` suffix.
  - `interface Grupo { slug: string; original: Articulo; translations: Partial<Record<Lang, Articulo>> }`
  - `agrupar(list: Articulo[], includeDrafts: boolean): Grupo[]`:
    - Groups by slug. The original is the entry without `traducidoDe`.
    - It throws when a slug has no original or two originals.
    - It drops whole groups whose original is a draft unless `includeDrafts`.
    - Sorted by `fecha` descending.
  - `version(g: Grupo, locale: string): { a: Articulo; traducida: boolean }`
  - `deAnio(groups: Grupo[], coleccion: string, year: number): Grupo[]`: true when `periodo.desde ≤ year ≤ periodo.hasta` or `ediciones` has `{coleccion, year}`.
- Produces, Astro, in `src/lib/articulos-data.ts`:
  - `async function articulos(): Promise<Grupo[]>`:
    - Reads `getCollection('articulos')` and maps entries to `Articulo` (file = `src/content/articulos/<id>.md`).
    - Validates each `ediciones` entry against `festivals()` and `yearRange()`, throwing `ArticuloError` otherwise.
    - Calls `agrupar(list, import.meta.env.PUBLIC_BORRADORES === '1')`.
    - Memoised.
  - `function cuerpoHtml(a: Articulo): string`: `renderArticulo(a.body, a.file, archivoCtx(), headerLines)`. `headerLines` counts the lines of the file (read with `node:fs`) up to and including the closing `---`. Pages call this, never `renderArticulo` directly.
  - `function archivoCtx(): ArchivoCtx`, built from:
    - `allItems()` filtered by `isPublic`, with `thumbUrl`, `url('item/<id>/')`, and meta `"{festival name} · {year}"`;
    - `ALL_VIDEOS`, with `videoThumb`, `videoUrl`, and meta = channel;
    - `festivals()` / `yearRange()` with `url('<coleccion>/<year>/')`, label `"{name} {year}"`;
    - `t`.
- `src/content.config.ts`: `defineCollection({ loader: glob({ pattern: '**/*.md', base: './src/content/articulos' }), schema })`. The zod schema mirrors `ArticuloData`:
  - `resumen` has max 300;
  - `periodo` is refined so `desde <= hasta`;
  - the object is refined to require `periodo` or a non-empty `ediciones`;
  - `lang` defaults to `'es'` and `borrador` defaults to false.

- [ ] **Step 1: Write the failing tests** for the pure helpers:
```ts
const A = (slug: string, d: Partial<ArticuloData>, lang: Lang = 'es'): Articulo => ({ slug, lang, file: `${slug}.md`, body: '', data: { title: slug, autor: 'M', fecha: new Date('2026-01-01'), lang, resumen: 'r', borrador: false, ...d } });
it('agrupar: translations attach, drafts hidden, newest first', () => {
  const g = agrupar([A('a', { fecha: new Date('2026-01-01'), periodo: { desde: 1935, hasta: 1965 } }), A('a', { traducidoDe: 'es' }, 'en'), A('b', { fecha: new Date('2026-06-01'), ediciones: [{ coleccion: 'chubut', year: 1954 }] }), A('c', { borrador: true, periodo: { desde: 1, hasta: 2 } })], false);
  expect(g.map((x) => x.slug)).toEqual(['b', 'a']);
  expect(g[1].translations.en?.lang).toBe('en');
});
it('agrupar: a translation without original throws', () => { expect(() => agrupar([A('z', { traducidoDe: 'es' }, 'en')], true)).toThrow(/z/); });
it('version: falls back to original, never marks it translated', () => {
  const [g] = agrupar([A('a', { periodo: { desde: 1, hasta: 2 } }), A('a', { traducidoDe: 'es' }, 'en')], true);
  expect(version(g, 'en')).toEqual({ a: g.translations.en, traducida: true });
  expect(version(g, 'zh')).toEqual({ a: g.original, traducida: false });
});
it('deAnio: period covers empty years; ediciones match exactly', () => {
  const g = agrupar([A('p', { periodo: { desde: 1935, hasta: 1965 } }), A('e', { ediciones: [{ coleccion: 'chubut', year: 1954 }] })], true);
  expect(deAnio(g, 'trevelin', 1950).map((x) => x.slug)).toEqual(['p']);
  expect(deAnio(g, 'chubut', 1954).map((x) => x.slug).sort()).toEqual(['e', 'p']);
  expect(deAnio(g, 'chubut', 1966)).toEqual([]);
});
```

- [ ] **Step 2: Run them and confirm they fail.** Run `npx vitest run tests-js/articulos.test.ts`. Expected: FAIL (`agrupar` not exported).

- [ ] **Step 3: Implement** the pure helpers, `src/content.config.ts` and `src/lib/articulos-data.ts`.

- [ ] **Step 4: Run the tests and confirm they pass.** Run `npx vitest run tests-js/articulos.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/content.config.ts src/lib/articulos.ts src/lib/articulos-data.ts tests-js/articulos.test.ts
git commit -m "articles: content collection, versions and year matching"
```

---

### Task 3: Pages, player start time, nav and strings

**Files:**
- Create:
  - `src/pages/eisteddfod/articulos/index.astro`
  - `src/pages/eisteddfod/articulos/[slug].astro`
  - `src/pages/eisteddfod/articulos/[slug].md.ts`
  - `src/styles/articulos.css` (or follow how existing pages import styles: check `src/styles/` first and match it)
- Modify:
  - `src/lib/paths.ts:24` (`EISTEDDFOD_PAGES` gets `'articulos'`)
  - `src/scripts/reproductor.ts:377` (plain click: `open(li, Number(li.dataset.start) || 0)`)
  - `src/layouts/Base.astro:26,129` (`current` gains `'articulos'`; the nav item after Buscar renders only when `(await articulos()).length > 0`)
  - `src/lib/markdown.ts` (add `articuloMarkdown`)
  - `src/i18n/*.json` (7 files, new `articulos` group)

**Interfaces:**
- Consumes: `articulos()`, `archivoCtx()`, `version()`, `renderArticulo()`, `readingMinutes()`, `frontMatter()`.
- Produces: `articuloMarkdown(o: { title: string; autor: string; fecha: string; lang: string; url: string; resumen: string; periodo: string | null; body: string; derechos: string }): string`, in `src/lib/markdown.ts`.
  - It writes front matter, then `# title`, the summary, and the body with shortcodes turned into plain Markdown links.
  - Add `shortcodesComoEnlaces(body: string, ctx: ArchivoCtx): string` to `src/lib/articulos.ts` for that conversion:
    - item → `[title](abs href)`
    - video → `[title](youtube url&t=)`
    - fuente → `desc (url)`
    - edicion → `[label](abs href)`
- i18n keys (group `articulos`):

| Key | es-AR text |
|---|---|
| `titulo` | `Artículos` |
| `intro` | `Textos escritos hoy sobre la historia de los eisteddfodau y quienes los vivieron.` |
| `vacio` | `Todavía no hay artículos publicados.` |
| `kicker` | `Artículo` |
| `periodo` | `Período {desde}–{hasta}` |
| `por` | `por {autor}` |
| `minutos` | `{n} min de lectura` |
| `card_documento` | `Documento del archivo` |
| `card_video` | `Video del archivo` |
| `card_fuente` | `Fuente externa · no está en el archivo` |
| `ver_fuente` | `Ver la fuente` |
| `desde` | `desde {tiempo}` |
| `ediciones_periodo` | `Ediciones de este período en el archivo` |
| `tambien_en` | `También en:` |
| `traducido` | `Traducido del {idioma}.` |
| `derechos` | `© {autor}, publicado con permiso.` |
| `como_texto` | `Ver este artículo como texto (.md)` |
| `leer` | `Leer artículo →` |
| `en_anio` | `Artículos sobre este período` |

  - Add `nav.articulos` = `Artículos`.
  - Translate all keys into cy, en, zh, it, fr, sv.

Page behaviour:
- **`index.astro`:**
  - It uses `Base` with `current="articulos"` and the `cartel` h1 `t('articulos.titulo')`, then the intro.
  - Each group is a card showing `version(g, locale())`: cover thumbnail when `portada` is set, kicker plus period, title linked with `url('articulos/<slug>/')`, author, minutes and summary.
  - When there are no groups it shows `vacio`.
- **`[slug].astro`:**
  - `getStaticPaths` comes from `articulos()`.
  - It renders `version(g, locale())`: `<article class="measure" lang={a.lang}>`, then breadcrumbs (Inicio / Artículos / title), the `cartel` h1, the kicker, the meta line, the `traducido` note when needed, `<p class="art-lead">{resumen}</p>`, and the body HTML via `set:html={cuerpoHtml(a)}`.
  - An aside lists the chips of every edition in the archive within `periodo` (years where `editionItems(f, y).length > 0` for any festival), plus explicit `ediciones`. Chips link with `url('<c>/<y>/')` and read `"{name} {year}"`.
  - Then come `tambien_en` links to the other versions, linking `url('articulos/<slug>/', lang)` for each existing translation and the original, and the `derechos` line plus the `.md` link.
  - It includes `<VideoPlayer />` once, and passes `markdown` to `Base` like the year page does.
- **`[slug].md.ts`:** a `GET` for each group's original, returning `articuloMarkdown(...)` with `text/markdown; charset=utf-8`, mirroring `src/pages/eisteddfod/item/[id].md.ts`.

- [ ] **Step 1: Write the failing tests.** In `tests-js/articulos.test.ts` add a test of `shortcodesComoEnlaces`: `'[[item:aaaaaaaaaaaa]]'` gives `'[<title>](<href>)'`, and the fuente case gives `'Doc (https://bbc.co.uk/x)'`. In `tests-js/markdown.test.ts` add a test that `articuloMarkdown` output contains `# T`, `autor: "M"` and the `derechos` text.
- [ ] **Step 2: Run them and confirm they fail.** Run `npx vitest run tests-js/articulos.test.ts tests-js/markdown.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the pages, CSS, nav, player change, Markdown twin and all 7 i18n files.
  - The CSS covers `.art-embed`, `.art-video`, `.art-fuente`, `.art-lead`, `.art-kicker` and `.art-card`, matching the mockups (described in the spec).
  - Card titles from the catalog and videos carry `lang={contentLang()}` where the year page does (WCAG 3.1.2).
- [ ] **Step 4: Run the tests and confirm they pass.** Run `npx vitest run tests-js/articulos.test.ts tests-js/markdown.test.ts tests-js/i18n.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add -A src tests-js
git commit -m "articles: index, article page, markdown twin, nav and strings"
```

---

### Task 4: Year-page block, sitemap, llms.txt, sample and author guide

**Files:**
- Modify:
  - `src/pages/eisteddfod/[...coleccion]/[year].astro:150` (a new section between `</header>` and the `hechos-t` section)
  - `src/pages/sitemap.xml.ts:22`
  - `src/pages/llms.txt.ts`
  - `tests-js/build.test.ts`
- Create:
  - `src/content/articulos/los-anos-sin-eisteddfod.md` (`borrador: true`)
  - `docs/articulos.md`

**Interfaces:**
- Consumes: `articulos()`, `deAnio()`, `version()`.

Behaviour:
- **Year page:** `const arts = deAnio(await articulos(), slug, year)`. When it is non-empty, render `<section class="section" aria-labelledby="articulos-t"><h2 id="articulos-t">{t('articulos.en_anio')}</h2>` with one `.art-card` per group. A card shows:
  - the cover, when set;
  - the kicker `Artículo · desde–hasta`;
  - the title link;
  - `por autor · n min`;
  - the summary;
  - `leer`.
- **Sitemap:** when there are published groups, push `articulos/` and `articulos/<slug>/` for each. They are non-deep, so they go out in every locale through the existing loop.
- **llms.txt:** add one line after the editions sentence: `- [Artículos](abs url('articulos/','es')): textos escritos hoy sobre la historia, cada uno con su versión .md.` Add it only when there are published groups.
- **Sample:**
  - Use the spec's mockup text (title `Los años sin eisteddfod (1935–1965)`, autor `Meirion Griffiths`, `periodo: {desde: 1935, hasta: 1965}`, `borrador: true`).
  - Use real shortcodes `[[item:36bbb549b129]]`, `[[edicion:chubut/1954]]`, `[[fuente:https://www.bbc.co.uk/ | Documental de la BBC (1957) — testimonios de vecinos del valle]]` and one video id taken from `src/data/videos.json`.
  - Put a header comment saying it is a draft example to be replaced by the author's text.
- **`docs/articulos.md`:** in Spanish, it covers:
  - the header fields table;
  - the 4 shortcodes with examples, in a fenced block;
  - the target length of about 1,500–3,000 words;
  - the required `resumen` (≤ 300 characters);
  - images in `public/articulos/<slug>/`, a few per article, never a minor;
  - translations as `<slug>.en.md` / `<slug>.cy.md` with `traducidoDe`;
  - how to preview drafts: `PUBLIC_BORRADORES=1 npm run build && npx astro preview`.

- [ ] **Step 1: Write the failing test** in `tests-js/build.test.ts`, next to the existing dist assertions:
```ts
it('articles: index built; drafts not published', () => {
  expect(existsSync(join(DIST, 'eisteddfod/articulos/index.html'))).toBe(true);
  expect(existsSync(join(DIST, 'eisteddfod/articulos/los-anos-sin-eisteddfod/index.html'))).toBe(false);
  expect(readFileSync(join(DIST, 'eisteddfod/chubut/1954/index.html'), 'utf8')).not.toContain('Artículos sobre este período');
});
```
  Use the file's existing dist constant name in place of `DIST`.
- [ ] **Step 2: Run it and confirm it fails.** Run `npx vitest run tests-js/build.test.ts`. Expected: FAIL on the index assertion. This runs a full build and is slow.
- [ ] **Step 3: Implement** the year block, sitemap, llms.txt, sample article and guide.
- [ ] **Step 4: Run the tests and confirm they pass.** Run `npx vitest run tests-js/build.test.ts`. Expected: PASS.
- [ ] **Step 5: Draft build check.** Run `PUBLIC_BORRADORES=1 npm run build`. Expected: success. `dist/eisteddfod/articulos/los-anos-sin-eisteddfod/index.html` exists. `dist/eisteddfod/chubut/1954/index.html` and `dist/eisteddfod/trevelin/1950/index.html` (if it exists in range) contain `Artículos sobre este período`. `dist/eisteddfod/articulos/los-anos-sin-eisteddfod.md` exists.
- [ ] **Step 6: Broken-id check.** Temporarily change the sample's item id to `000000000000` and run `PUBLIC_BORRADORES=1 npx astro build`. Expected: the build fails, the message names `los-anos-sin-eisteddfod.md:<line>` and `documento inexistente`. Revert the change.
- [ ] **Step 7: Commit**
```bash
git add -A src docs tests-js
git commit -m "articles: year-page block, sitemap, llms.txt, sample draft and author guide"
```

---

### Task 5: Full verification and PR

- [ ] **Step 1:** Run `npm test`. Expected: every test passes, including `i18n`, `build` and `articulos`.
- [ ] **Step 2:** Run `PUBLIC_BORRADORES=1 npm run build && npx astro preview`. In the browser, take screenshots that match the mockups:
  - `/eisteddfod/articulos/` and the sample article;
  - clicking the video card opens the player at the cited second;
  - the item card links to the document;
  - `/eisteddfod/chubut/1954/` shows the block after the cover;
  - `/cy/eisteddfod/articulos/los-anos-sin-eisteddfod/` shows the Welsh interface around the Spanish text, `lang="es"` and no "Traducido" note;
  - the `.md` twin.
- [ ] **Step 3:** Run `git push -u origin articulos`, then open the PR `sitio: articles section`. In the body, in English, explain:
  - what an article is;
  - the shortcodes;
  - that the sample is a draft, so production shows the empty index and no nav item until a published article exists;
  - attach the screenshots.
  - No AI attribution.
