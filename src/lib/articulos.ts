/**
 * Artículos: long-form historical texts written today (spec: docs/superpowers/specs/2026-12-07-articulos-design.md).
 * This module is pure: lookups (catalog, videos, editions, url(), t()) come in through ArchivoCtx,
 * so it is unit-tested without Astro. src/lib/articulos-data.ts wires the real lookups.
 *
 * The body is Markdown with archive shortcodes. Shortcodes are taken out before Markdown parsing
 * (GFM autolinking would mangle a `fuente` URL) as private-use-character placeholders, which Markdown
 * keeps inline (an HTML comment at a line start would open a raw HTML block), and put back as HTML.
 */
import { videoTimeLink } from './videos';
import { marked } from 'marked';

export type Lang = 'es' | 'cy' | 'en';

export type Shortcode =
  | { kind: 'item'; id: string }
  | { kind: 'video'; id: string; start: number }
  | { kind: 'fuente'; url: string | null; desc: string }
  | { kind: 'datos' | 'ganadores'; coleccion: string; year: number }
  | { kind: 'edicion'; coleccion: string; year: number };

export interface ArchivoCtx {
  item(id: string): { title: string; href: string; thumb: string | null; meta: string } | null;
  video(id: string): { title: string; meta: string; thumb: string; href: string } | null;
  edicion(coleccion: string, year: number): { href: string; label: string } | null;
  /** The article's `datos` for one edition, as label and value rows (null: the article declares none). */
  datos?(coleccion: string, year: number): DatosCard | null;
  t(key: string, vars?: Record<string, string | number>): string;
  /** The archive's content language, for lang= on catalog/video titles (WCAG 3.1.2). */
  contentLang?: string;
}

export interface Fila { label: string; value: string }
export interface DatosCard { href: string; label: string; hechos: Fila[]; ganadores: { grupo: string; filas: Fila[] }[] }

/** Fields an article may state: those of contrib.ts FACT_FIELDS with one plain value. `other` needs its own label. */
export const CAMPOS_ARTICULO = ['start_date', 'end_date', 'venue', 'ganador_silla', 'ganador_corona', 'other'] as const;
export interface HechoArticulo { campo: (typeof CAMPOS_ARTICULO)[number]; valor: string; etiqueta?: string }
export interface GrupoGanadores { grupo: string; premios: { premio: string; ganador: string }[] }
/** What an article states about one edition, written once in its header. */
export interface DatosArticulo { coleccion: string; year: number; fuente: string; hechos: HechoArticulo[]; ganadores: GrupoGanadores[] }

/**
 * The header's facts with later corrections applied: for a field an edition holds once, the newest
 * approved fact wins over what the article's header says. `other` facts stay as the header has them.
 */
export function hechosVigentes(hechos: HechoArticulo[], aprobados: { field: string; value: string }[]): HechoArticulo[] {
  return hechos.map((h) => {
    const last = h.campo === 'other' ? undefined : aprobados.filter((a) => a.field === h.campo).at(-1);
    return last?.value ? { ...h, valor: last.value } : h;
  });
}

export class ArticuloError extends Error {
  constructor(public problems: string[]) {
    super(`Artículo inválido:\n${problems.join('\n')}`);
    this.name = 'ArticuloError';
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** "12:30" → 750, "1:02:03" → 3723; NaN when malformed. */
export function parseTime(s: string): number {
  const parts = s.split(':');
  if (parts.length < 1 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return NaN;
  const n = parts.map(Number);
  if (n.slice(1).some((x) => x >= 60)) return NaN;
  return n.reduce((acc, x) => acc * 60 + x, 0);
}

/** "750" → "12:30", "3723" → "1:02:03". */
export function formatTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** `inner` is the text between [[ and ]]. Null for an unknown kind or a bad shape. */
export function parseShortcode(inner: string): Shortcode | null {
  const m = /^([a-z]+):(.*)$/s.exec(inner.trim());
  if (!m) return null;
  const [, kind, rest] = m;
  if (kind === 'item') return /^[0-9a-f]{12}$/.test(rest) ? { kind, id: rest } : null;
  if (kind === 'video') {
    const v = /^([A-Za-z0-9_-]{11}|[0-9a-f]{12})(?:@(.+))?$/.exec(rest); // YouTube, or self-hosted
    if (!v) return null;
    return { kind, id: v[1], start: v[2] === undefined ? 0 : parseTime(v[2]) };
  }
  if (kind === 'fuente') {
    const i = rest.indexOf('|');
    // Without an address (a printed book): only its description.
    if (i < 0) return rest.trim() && !/^\s*https?:/.test(rest) ? { kind, url: null, desc: rest.trim() } : null;
    const url = rest.slice(0, i).trim();
    const desc = rest.slice(i + 1).trim();
    return /^https?:\/\/\S+$/.test(url) && desc ? { kind, url, desc } : null;
  }
  if (kind === 'edicion' || kind === 'datos' || kind === 'ganadores') {
    const e = /^([a-z0-9-]+)\/(\d{4})$/.exec(rest);
    return e ? { kind, coleccion: e[1], year: Number(e[2]) } : null;
  }
  return null;
}

const SHORTCODE = /\[\[([^\]]*)\]\]/g;
/** Placeholder delimiters: private-use characters no author types. */
const PH_OPEN = '\uE000';
const PH_CLOSE = '\uE001';
const FENCE = /^\s{0,3}(`{3,}|~{3,})/;

/** Calls fn(line, index, insideFence) for every line, tracking ``` / ~~~ fences. */
function eachLine(body: string, fn: (line: string, i: number, fenced: boolean) => string): string {
  let fence: string | null = null;
  return body
    .split('\n')
    .map((line, i) => {
      const f = FENCE.exec(line);
      if (fence) {
        if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
        return fn(line, i, true);
      }
      if (f) {
        fence = f[1];
        return fn(line, i, true);
      }
      return fn(line, i, false);
    })
    .join('\n');
}

function cardHtml(sc: Shortcode, ctx: ArchivoCtx): string | string[] {
  const lang = ctx.contentLang ? ` lang="${escapeHtml(ctx.contentLang)}"` : '';
  if (sc.kind === 'item') {
    const it = ctx.item(sc.id);
    if (!it) return [`documento inexistente o no público: ${sc.id}`];
    const img = it.thumb ? `<img src="${escapeHtml(it.thumb)}" alt="" loading="lazy" decoding="async">` : '';
    return `<a class="art-embed" href="${escapeHtml(it.href)}">${img}<span class="t"><span class="k">${escapeHtml(ctx.t('articulos.card_documento'))}</span><span class="ti"${lang}>${escapeHtml(it.title)}</span><span class="m">${escapeHtml(it.meta)}</span></span></a>`;
  }
  if (sc.kind === 'video') {
    if (Number.isNaN(sc.start)) return ['tiempo inválido'];
    const v = ctx.video(sc.id);
    if (!v) return [`video inexistente: ${sc.id}`];
    const href = sc.start > 0 ? videoTimeLink(sc.id, sc.start) : v.href;
    const badge = sc.start > 0 ? `<span class="badge">${escapeHtml(ctx.t('articulos.desde', { tiempo: formatTime(sc.start) }))}</span>` : '';
    return `<div class="art-videos" data-videos><ul class="videos"><li class="video art-video" data-video="${escapeHtml(sc.id)}" data-title="${escapeHtml(v.title)}" data-start="${sc.start}"><a href="${escapeHtml(href)}" rel="noopener" target="_blank"><span class="vframe"><img src="${escapeHtml(v.thumb)}" alt="" loading="lazy" decoding="async" width="320" height="180"></span><span class="t"><span class="k">${escapeHtml(ctx.t('articulos.card_video'))}</span><span class="ti"${lang}>${escapeHtml(v.title)}</span><span class="m"><span${lang}>${escapeHtml(v.meta)}</span></span>${badge}</span></a></li></ul></div>`;
  }
  if (sc.kind === 'fuente') {
    if (!sc.url) return `<div class="art-fuente"><p class="k">${escapeHtml(ctx.t('articulos.card_fuente'))}</p><p>${escapeHtml(sc.desc)}</p></div>`;
    return `<div class="art-fuente"><p class="k">${escapeHtml(ctx.t('articulos.card_fuente'))}</p><p>${escapeHtml(sc.desc)} <a href="${escapeHtml(sc.url)}" rel="noopener" target="_blank">${escapeHtml(ctx.t('articulos.ver_fuente'))}</a></p></div>`;
  }
  if (sc.kind === 'datos' || sc.kind === 'ganadores') {
    const d = ctx.datos?.(sc.coleccion, sc.year);
    const filas = sc.kind === 'datos' ? d?.hechos : d?.ganadores.flatMap((g) => g.filas);
    if (!d || !filas?.length) return [`el encabezado no trae ${sc.kind} de ${sc.coleccion}/${sc.year}`];
    const kicker = ctx.t(sc.kind === 'datos' ? 'edicion.hechos_titulo' : 'articulos.ganadores');
    return `<section class="art-datos"><p class="k">${escapeHtml(kicker)}</p><p class="ti"><a href="${escapeHtml(d.href)}">${escapeHtml(d.label)}</a></p><dl>${filas.map((f) => `<div><dt>${escapeHtml(f.label)}</dt><dd>${escapeHtml(f.value)}</dd></div>`).join('')}</dl></section>`;
  }
  const e = ctx.edicion(sc.coleccion, sc.year);
  if (!e) return [`edición inexistente: ${sc.coleccion}/${sc.year}`];
  return `<a href="${escapeHtml(e.href)}">${escapeHtml(e.label)}</a>`;
}

/**
 * Renders an article body to HTML. Throws ArticuloError listing every problem as `<file>:<line>: <reason>`;
 * `lineOffset` is the header's line count, so lines match the file.
 */
export function renderArticulo(body: string, file: string, ctx: ArchivoCtx, lineOffset = 0): string {
  const problems: string[] = [];
  const cards: string[] = [];
  const src = eachLine(body, (line, i, fenced) => {
    if (fenced) return line;
    const at = `${file}:${i + 1 + lineOffset}`;
    const whole = /^\s*\[\[([^\]]*)\]\]\s*$/.exec(line);
    const before = problems.length;
    const replaced = line.replace(SHORTCODE, (raw, inner: string) => {
      const sc = parseShortcode(inner);
      if (!sc) {
        problems.push(`${at}: shortcode desconocido: ${raw}`);
        return raw;
      }
      if (sc.kind !== 'edicion' && !whole) {
        problems.push(`${at}: ${raw} debe ir solo en su línea`);
        return raw;
      }
      const html = cardHtml(sc, ctx);
      if (Array.isArray(html)) {
        problems.push(...html.map((r) => `${at}: ${r}`));
        return raw;
      }
      cards.push(html);
      return `${PH_OPEN}${cards.length - 1}${PH_CLOSE}`;
    });
    // Whatever still opens or closes a shortcode was not one: unclosed, or broken by a ] inside.
    if (problems.length === before && /\[\[|\]\]/.test(replaced)) problems.push(`${at}: shortcode sin cerrar o con corchetes adentro`);
    return replaced;
  });
  if (problems.length) throw new ArticuloError(problems);
  const html = marked.parse(src, { async: false, gfm: true }) as string;
  return conAnclas(html
    .replace(new RegExp(`<p>\\s*${PH_OPEN}(\\d+)${PH_CLOSE}\\s*</p>`, 'g'), (_, n) => cards[Number(n)])
    .replace(new RegExp(`${PH_OPEN}(\\d+)${PH_CLOSE}`, 'g'), (_, n) => cards[Number(n)]));
}

/** Gives each section heading an anchor made from its words ("s-" keeps it apart from the page's own ids). */
function conAnclas(html: string): string {
  const used = new Set<string>();
  return html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner: string) => {
    const words = inner.replace(/<[^>]+>|&[#\w]+;/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const base = `s-${words.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return `<h2 id="${id}">${inner}</h2>`;
  });
}

/** Words ÷ 200, rounded up, at least 1. */
export function readingMinutes(body: string): number {
  const words = body.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export interface ArticuloData {
  title: string;
  autor: string;
  autorBio?: string;
  fecha: Date;
  lang: Lang;
  resumen: string;
  portada?: { src: string; alt: string; pie?: string; enlace?: string };
  periodo?: { desde: number; hasta: number };
  ediciones?: { coleccion: string; year: number }[];
  datos?: DatosArticulo[];
  tags?: string[];
  borrador: boolean;
  traducidoDe?: Lang;
}

/** One file. `slug` is its base name without a .es/.cy/.en suffix. */
export interface Articulo {
  slug: string;
  lang: Lang;
  file: string;
  body: string;
  data: ArticuloData;
}

/** An article: its original and any translations. Only groups are ever listed. */
export interface Grupo {
  slug: string;
  original: Articulo;
  translations: Partial<Record<Lang, Articulo>>;
}

/** Groups files by slug (the original is the one without traducidoDe), drops drafts unless asked, newest first. */
export function agrupar(list: Articulo[], includeDrafts: boolean): Grupo[] {
  const bySlug = new Map<string, Articulo[]>();
  for (const a of list) bySlug.set(a.slug, [...(bySlug.get(a.slug) ?? []), a]);
  const out: Grupo[] = [];
  for (const [slug, files] of bySlug) {
    const originals = files.filter((a) => !a.data.traducidoDe);
    if (originals.length !== 1) {
      throw new ArticuloError([`${slug}: ${originals.length === 0 ? 'traducción sin original' : 'más de un original (falta traducidoDe)'} (${files.map((a) => a.file).join(', ')})`]);
    }
    const [original] = originals;
    if (original.data.borrador && !includeDrafts) continue;
    const translations: Partial<Record<Lang, Articulo>> = {};
    for (const a of files) if (a !== original && (includeDrafts || !a.data.borrador)) translations[a.lang] = a;
    out.push({ slug, original, translations });
  }
  return out.sort((x, y) => y.original.data.fecha.getTime() - x.original.data.fecha.getTime());
}

/** The version a page in `locale` shows: its translation if there is one, else the original. */
export function version(g: Grupo, locale: string): { a: Articulo; traducida: boolean } {
  const tr = g.translations[locale as Lang];
  return tr ? { a: tr, traducida: true } : { a: g.original, traducida: false };
}

/** Articles about one year of one colección: its periodo covers the year, or its ediciones name it. */
export function deAnio(groups: Grupo[], coleccion: string, year: number): Grupo[] {
  return groups.filter(({ original: { data } }) =>
    (data.periodo && data.periodo.desde <= year && year <= data.periodo.hasta) ||
    [...(data.ediciones ?? []), ...(data.datos ?? [])].some((e) => e.coleccion === coleccion && e.year === year),
  );
}

/**
 * For the Markdown twin: shortcodes as plain Markdown links (item, video, edicion) or "desc (url)" (fuente).
 * The body was validated when its page rendered; an unresolvable shortcode is left as written.
 */
export function shortcodesComoEnlaces(body: string, ctx: ArchivoCtx): string {
  return eachLine(body, (line, _i, fenced) =>
    fenced
      ? line
      : line.replace(SHORTCODE, (raw, inner: string) => {
          const sc = parseShortcode(inner);
          if (!sc) return raw;
          if (sc.kind === 'item') {
            const it = ctx.item(sc.id);
            return it ? `[${it.title}](${it.href})` : raw;
          }
          if (sc.kind === 'video') {
            const v = ctx.video(sc.id);
            return v && !Number.isNaN(sc.start) ? `[${v.title}](${sc.start > 0 ? `${v.href}&t=${sc.start}s` : v.href})` : raw;
          }
          if (sc.kind === 'fuente') return sc.url ? `${sc.desc} (${sc.url})` : sc.desc;
          if (sc.kind === 'datos' || sc.kind === 'ganadores') {
            const d = ctx.datos?.(sc.coleccion, sc.year);
            const filas = sc.kind === 'datos' ? d?.hechos : d?.ganadores.flatMap((g) => g.filas);
            return filas?.length ? filas.map((f) => `- ${f.label}: ${f.value}`).join('\n') : raw;
          }
          const e = ctx.edicion(sc.coleccion, sc.year);
          return e ? `[${e.label}](${e.href})` : raw;
        }),
  );
}

/**
 * Lines of the file before its body starts, so errors name the file's own line. Found by locating
 * the body after the header (the loader may trim blank lines after the closing ---); 0 if not found.
 */
export function lineasAntesDelCuerpo(raw: string, body: string): number {
  const header = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/.exec(raw);
  const from = header ? header[0].length : 0;
  const at = body.trim() ? raw.indexOf(body.trimStart(), from) : -1;
  // Blank lines the body itself starts with are its own lines 1…n.
  const lead = body.length - body.trimStart().length;
  const leadLines = body.slice(0, lead).split('\n').length - 1;
  return at < 0 ? 0 : raw.slice(0, at).split('\n').length - 1 - leadLines;
}
