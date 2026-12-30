// Old addresses keep working after the Eisteddfod archive moved to /eisteddfod/ (#189).
// GitHub Pages cannot send a 301, so after `astro build` this writes, at every old
// address of a built archive page, a tiny page that forwards to the new one (keeping
// ?query and #hash) and names it as canonical. Files a browser cannot be forwarded
// from (open data JSON, Markdown twins) are copied to their old address instead, to
// be dropped after the deprecation period (2027-06). Never overwrites a real page.
//
//   node scripts/redirect_stubs.mjs [dist] [site] [movidos.json]
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { RETIRED_LANGS } from '../src/lib/pagina-unica.ts';

const DIST = process.argv[2] ?? 'dist';
const SITE = (process.argv[3] ?? 'https://amgueddfa.org').replace(/\/+$/, '');
const COLLECTION = 'eisteddfod';
const LOCALES = ['cy', 'en', 'zh'];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function stub(to, lang) {
  const href = esc(to);
  // A target with its own #anchor keeps the visitor's ?query before it; their own #hash, if any, wins.
  const [path, hash = ''] = to.split('#');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>Amgueddfa</title>
<link rel="canonical" href="${esc(SITE + to)}">
<script>location.replace(${JSON.stringify(path)} + location.search + ${hash ? `(location.hash || ${JSON.stringify(`#${hash}`)})` : 'location.hash'})</script>
<meta http-equiv="refresh" content="0;url=${href}">
</head>
<body><p><a href="${href}">${href}</a></p></body>
</html>
`;
}

/** Old path of a file under …/eisteddfod/…, as a dist-relative path, or null for the collection home. */
export function oldPath(rel) {
  const parts = rel.split(sep);
  const i = parts[0] === COLLECTION ? 0 : LOCALES.includes(parts[0]) && parts[1] === COLLECTION ? 1 : -1;
  if (i < 0) return null;
  const rest = parts.slice(i + 1);
  // The collection home moved off the root, which is now the museum's front door.
  if (rest.length === 1 && rest[0] === 'index.html') return null;
  return [...parts.slice(0, i), ...rest].join(sep);
}

// A collection opened after the archive's addresses settled (the last move was 2026-12-04, into «Otros»)
// never had a root-level address: no forwarding pages for it, nor for a group page whose members are all new (#260).
const SETTLED = '2026-12-04';
const LIST = JSON.parse(readFileSync(new URL('../src/data/colecciones.json', import.meta.url), 'utf8')).colecciones;
const isNew = (c) => !c.abierta || c.abierta > SETTLED;
export const NEW_SEGMENTS = new Set([
  ...LIST.filter(isNew).map((c) => c.id),
  ...[...new Set(LIST.flatMap((c) => (c.familia ? [c.familia] : [])))].filter((f) => LIST.filter((c) => c.familia === f).every(isNew)),
]);

let stubs = 0;
let copies = 0;
// Languages the site no longer has (#537): /fr/lugares/ → /lugares/, one forwarding page per page the other languages
// have (the 404 page forwards the rest: deep pages, and addresses older than #189). It runs first, while the language
// folders hold only real pages.
let retired = 0;
for (const file of existsSync(join(DIST, LOCALES[0])) ? [...walk(join(DIST, LOCALES[0]))] : []) {
  const rel = relative(join(DIST, LOCALES[0]), file);
  if (!rel.endsWith('index.html') || !existsSync(join(DIST, rel))) continue;
  const to = `/${rel.split(sep).join('/').replace(/index\.html$/, '')}`;
  for (const l of RETIRED_LANGS) {
    const dest = join(DIST, l, rel);
    if (existsSync(dest)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, stub(to, 'es'));
    retired++;
  }
}
stubs += retired;
const roots = [join(DIST, COLLECTION), ...LOCALES.map((l) => join(DIST, l, COLLECTION))].filter(existsSync);
for (const root of roots) {
  for (const file of walk(root)) {
    const rel = relative(DIST, file);
    const old = oldPath(rel);
    const first = old?.split(sep).filter((x) => !LOCALES.includes(x))[0];
    // A year's page (/eisteddfod/1985/, 2026-12-23) is newer than the move, too.
    if (!old || NEW_SEGMENTS.has(first) || /^\d{4}$/.test(first)) continue;
    const dest = join(DIST, old);
    if (existsSync(dest)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    if (file.endsWith('.html')) {
      const to = `/${rel.split(sep).join('/').replace(/index\.html$/, '')}`;
      const seg = rel.split(sep)[0];
      const lang = seg === 'zh' ? 'zh-Hans' : LOCALES.includes(seg) ? seg : 'es';
      writeFileSync(dest, stub(to, lang));
      stubs++;
    } else {
      copyFileSync(file, dest);
      copies++;
    }
  }
}
// A small festival moved under its group page (2026-12-04): /eisteddfod/dolavon/… → /eisteddfod/otros/dolavon/….
for (const c of LIST.filter((x) => x.familia && !isNew(x))) {
  for (const lang of ['', ...LOCALES]) {
    const from = join(DIST, lang, COLLECTION, c.familia, c.id);
    if (!existsSync(from)) continue;
    for (const file of walk(from)) {
      if (!file.endsWith('.html')) continue;
      const rel = relative(join(DIST, lang, COLLECTION, c.familia), file);
      const dest = join(DIST, lang, COLLECTION, rel);
      if (existsSync(dest)) continue;
      mkdirSync(dirname(dest), { recursive: true });
      const to = `/${relative(DIST, file).split(sep).join('/').replace(/index\.html$/, '')}`;
      writeFileSync(dest, stub(to, lang === 'zh' ? 'zh-Hans' : lang || 'es'));
      stubs++;
    }
  }
}
// Documents that moved to the press (src/data/movidos.json, src/lib/referencias.ts): their item page, at the
// archive's address and at the one before #189, forwards to the press page, once that page is built.
// A clipping merged into another one of the same issue is keyed by its old press address («recortes/1875-10-06»):
// that address forwards to the merged one, and its Markdown twin becomes a copy of the merged one's.
export const MOVIDOS = JSON.parse(readFileSync(process.argv[4] ?? new URL('../src/data/movidos.json', import.meta.url), 'utf8'));
/** Same as destinoDe in src/lib/referencias.ts: the article when the move names one, else the page. */
export const destino = (m) => `/prensa/${m.prensa}/#${m.articulo ? `a${m.articulo}` : `p${m.pagina}`}`;
for (const [id, m] of Object.entries(MOVIDOS)) {
  if (!existsSync(join(DIST, 'prensa', ...m.prensa.split('/'), 'index.html'))) continue;
  const merged = id.includes('/');
  const twin = merged && join(DIST, 'prensa', `${id}.md`);
  if (twin && !existsSync(twin) && existsSync(join(DIST, 'prensa', `${m.prensa}.md`))) {
    copyFileSync(join(DIST, 'prensa', `${m.prensa}.md`), twin);
    copies++;
  }
  for (const dest of merged
    ? [join(DIST, 'prensa', ...id.split('/'), 'index.html')]
    : [join(DIST, COLLECTION, 'item', id, 'index.html'), join(DIST, 'item', id, 'index.html')]) {
    if (existsSync(dest)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, stub(destino(m), 'es'));
    stubs++;
  }
}
// Addresses people type by guess (seen in the visit counts, 2026-11-30): /contact → /contacto/, in every language.
const ALIASES = { contact: 'contacto' };
for (const [from, to] of Object.entries(ALIASES)) {
  for (const l of ['', ...LOCALES]) {
    if (!existsSync(join(DIST, l, to, 'index.html'))) continue;
    const dest = join(DIST, l, from, 'index.html');
    if (existsSync(dest)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, stub(`${l ? `/${l}` : ''}/${to}/`, l === 'zh' ? 'zh-Hans' : l || 'es'));
    stubs++;
  }
}
// Archive pages that became the whole museum's and moved back to the root (search, 2026-12-17):
// /eisteddfod/buscar/ → /buscar/, in every language. Their pre-#189 root address is now the real page.
const A_LA_RAIZ = ['buscar'];
for (const page of A_LA_RAIZ) {
  for (const l of ['', ...LOCALES]) {
    if (!existsSync(join(DIST, l, page, 'index.html'))) continue;
    const dest = join(DIST, l, COLLECTION, page, 'index.html');
    if (existsSync(dest)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, stub(`${l ? `/${l}` : ''}/${page}/`, l === 'zh' ? 'zh-Hans' : l || 'es'));
    stubs++;
  }
}
console.log(`redirect_stubs: ${stubs} forwarding pages (${retired} of languages the site no longer has), ${copies} files copied to their old address`);
