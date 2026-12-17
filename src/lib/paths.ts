import { DEFAULT_LOCALE, LOCALES, isLocale, locale, type Locale } from './i18n';
import { GRUPOS, familiaDe, idsDe } from './colecciones';
import { isDeep, withLang } from './pagina-unica';

function siteBase(): string {
  return (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '');
}

/** A file (favicon.svg, contacto.png, datos/indice.json, media/…): its last path segment has an extension. */
function isFile(path: string): boolean {
  return /\.[a-z0-9]+$/i.test(path.split(/[?#]/)[0]);
}

/**
 * The site is a museum of collections; the Eisteddfod archive is the first (#189).
 * Its pages live under /eisteddfod/: the home ('' or '#…'), festivals, years, items,
 * undated documents, quick tasks, ranking, contribute and the open data.
 * Site-wide pages (search at /buscar/, sign-in, profile, admin, legal, sources at /fuente/,
 * sitemap, llms.txt) and static files stay at the root. Callers keep writing collection
 * paths ("chubut/1937/"); url() adds the collection.
 */
export const EISTEDDFOD = 'eisteddfod';
/** The archive's own pages besides its festivals. */
const EISTEDDFOD_PAGES = ['', 'item', 'general', 'tareas', 'ranking', 'contribuir', 'datos', 'articulos', 'mundo'];
/** A group's own pages besides its collections. Another group (the press) has none: its hub is the group address itself. */
const GROUP_PAGES: Record<string, readonly string[]> = { [EISTEDDFOD]: EISTEDDFOD_PAGES };

/** First path segment → the group whose address it lives under: a group's pages, its collections and their group pages. */
const GROUP_OF: ReadonlyMap<string, string> = new Map(
  GRUPOS.flatMap((g) => {
    const ids = idsDe(g);
    const fams = ids.flatMap((id) => familiaDe(id) ?? []);
    return [...(GROUP_PAGES[g] ?? []), ...ids, ...fams].map((seg) => [seg, g] as const);
  }),
);

/** First segments of the Eisteddfod archive's paths: the ones the move to /eisteddfod/ took from the root (#189). */
export const EISTEDDFOD_SEGMENTS: ReadonlySet<string> = new Set([...GROUP_OF].filter(([, g]) => g === EISTEDDFOD).map(([seg]) => seg));

/** A member of a group page lives under it: "dolavon/1982/" → "otros/dolavon/1982/". */
function placed(p: string): string {
  const [first, ...rest] = p.split('/');
  const fam = /^[a-z0-9-]+$/.test(first) ? familiaDe(first) : null;
  return fam ? [fam, first, ...rest].join('/') : p;
}

/** The group prefix a path needs ("chubut/1937/" → "eisteddfod/"), or '' for a site-wide path. */
export function collectionPrefix(path: string): string {
  const first = path.replace(/^\/+/, '').split(/[/?#]/)[0];
  if (first.includes('.') && first !== '') return ''; // a root file: llms.txt, sitemap.xml, favicon.svg
  const grupo = GROUP_OF.get(first);
  return grupo ? `${grupo}/` : '';
}

/** Whether a path (no base, no language) is one the move to /eisteddfod/ took away (#189). */
export function isOldEisteddfodPath(path: string): boolean {
  const p = path.replace(/^\/+/, '');
  return p !== '' && collectionPrefix(p) === `${EISTEDDFOD}/`;
}

/**
 * Prefix an internal path with the site base (e.g. / on amgueddfa.org), the
 * language prefix for a page (/cy/, /en/…; none for Spanish; files keep one address
 * for every language) and, for a collection's path, its group (/eisteddfod/, /prensa/…).
 */
export function url(path: string, loc: Locale = locale()): string {
  const p = placed(path.replace(/^\/+/, ''));
  const full = `${collectionPrefix(p)}${p}`;
  // A deep page (one document, one source) is built once: its Spanish address, carrying the language (rule 4).
  if (!isFile(p) && isDeep(full)) return withLang(`${siteBase()}/${full}`, loc, DEFAULT_LOCALE);
  const prefix = loc === DEFAULT_LOCALE || isFile(p) ? '' : `${loc}/`;
  return `${siteBase()}/${prefix}${full}`;
}

/** Whether a built page's path (with or without base and language) is a deep page, built once in Spanish. */
export function isDeepPage(pathname: string): boolean {
  return isDeep(stripLocale(pathname).slice(siteBase().length));
}

/** The site root (the museum's hub page), in a language. */
export function rootUrl(loc: Locale = locale()): string {
  return `${siteBase()}/${loc === DEFAULT_LOCALE ? '' : `${loc}/`}`;
}

/** The language a site path is in: its language prefix ("/cy/chubut/" → cy), else Spanish. */
export function localeFromPath(pathname: string): Locale {
  const base = siteBase();
  const rest = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : pathname.replace(/^\/+/, '');
  const first = rest.split('/')[0];
  return isLocale(first) && first !== DEFAULT_LOCALE ? first : DEFAULT_LOCALE;
}

/** A site path without its language prefix ("/cy/chubut/1937/" → "/chubut/1937/"). */
export function stripLocale(pathname: string): string {
  const loc = localeFromPath(pathname);
  if (loc === DEFAULT_LOCALE) return pathname;
  const base = siteBase();
  return `${base}/${pathname.slice(base.length + 1 + loc.length).replace(/^\/+/, '')}`;
}

/** The same page in every language, for hreflang and the language menu. */
export function alternates(pathname: string): { locale: Locale; href: string }[] {
  const base = siteBase();
  // A built page's path is already final (collection included): only the language changes.
  const page = stripLocale(pathname).slice(base.length).replace(/^\/+/, '');
  if (isDeep(page)) return LOCALES.map((l) => ({ locale: l, href: withLang(`${base}/${page}`, l, DEFAULT_LOCALE) }));
  return LOCALES.map((l) => ({ locale: l, href: `${base}/${l === DEFAULT_LOCALE ? '' : `${l}/`}${page}` }));
}

/**
 * Where catalog page images and thumbnails are served from: the R2 bucket behind
 * this domain (they no longer ship with the site, which is capped at 100 MB).
 * PUBLIC_MEDIA_BASE overrides it; set it to "" to serve /media/ from the site.
 */
export const MEDIA_BASE = 'https://media.amgueddfa.org';

/** Public URL of a catalog derivative ("<id>/thumb.webp"). */
export function siteMedia(path: string, base: string | undefined = import.meta.env.PUBLIC_MEDIA_BASE): string {
  const b = (base ?? MEDIA_BASE).replace(/\/+$/, '');
  const p = `media/${path.replace(/^\/+/, '')}`;
  return b ? `${b}/${p}` : url(p);
}

/** Object path in the public `media` bucket of a released restricted item's file ("p01.webp"). */
export function releasedPath(id: string, file: string): string {
  return `released/${id}/${file.split('/').pop()}`;
}
