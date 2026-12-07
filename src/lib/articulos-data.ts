// Artículos wired to Astro: the content collection and the archive's real lookups.
// Pages call articulos() and cuerpoHtml(); the pure logic lives in ./articulos.ts.
import { readFileSync } from 'node:fs';
import { getCollection } from 'astro:content';
import { agrupar, ArticuloError, renderArticulo, type ArchivoCtx, type Articulo, type ArticuloData, type Grupo, type Lang } from './articulos';
import { festivals, items, thumbUrl, yearRange } from './catalog';
import { contentLang, t } from './i18n';
import { url } from './paths';
import type { FestivalSlug } from './types';
import { videoThumb, videoUrl } from './videos';
import { ALL_VIDEOS } from './videos-data';
import { isPublic } from './visibilidad';

const LANG_SUFFIX = /\.(es|cy|en)$/;

/** Whether a colección has a page for that year. */
function edicionExiste(coleccion: string, year: number): boolean {
  const f = festivals().find((x) => x.slug === coleccion);
  if (!f) return false;
  const [a, b] = yearRange(f.slug);
  return year >= a && year <= b;
}

let memo: Promise<Grupo[]> | null = null;

/** Every published article (drafts too when PUBLIC_BORRADORES=1), newest first. Throws on invalid ediciones. */
export function articulos(): Promise<Grupo[]> {
  memo ??= (async () => {
    const entries = await getCollection('articulos');
    const problems: string[] = [];
    const list: Articulo[] = entries.map((e) => {
      const file = e.filePath ?? `src/content/articulos/${e.id}.md`;
      const base = file.split('/').pop()!.replace(/\.md$/, '');
      const data = e.data as ArticuloData;
      const m = LANG_SUFFIX.exec(base);
      for (const ed of data.ediciones ?? []) {
        if (!edicionExiste(ed.coleccion, ed.year)) problems.push(`${file}: ediciones: edición inexistente: ${ed.coleccion}/${ed.year}`);
      }
      return { slug: m ? base.slice(0, -m[0].length) : base, lang: (m?.[1] as Lang) ?? data.lang, file, body: e.body ?? '', data };
    });
    if (problems.length) throw new ArticuloError(problems);
    return agrupar(list, import.meta.env.PUBLIC_BORRADORES === '1');
  })();
  return memo;
}

/** The archive lookups shortcodes resolve against, in the current page's language. */
export function archivoCtx(): ArchivoCtx {
  const names = new Map(festivals().map((f) => [f.slug as string, f.name]));
  return {
    item(id) {
      const it = items().find((i) => i.id === id);
      if (!it || !isPublic(it)) return null;
      const meta = [names.get(it.coleccion), it.fecha.year].filter(Boolean).join(' · ');
      return { title: it.title, href: url(`item/${id}/`), thumb: thumbUrl(it), meta };
    },
    video(id) {
      const v = ALL_VIDEOS.find((x) => x.id === id);
      return v ? { title: v.title, meta: v.channel, thumb: videoThumb(id), href: videoUrl(id) } : null;
    },
    edicion(coleccion, year) {
      return edicionExiste(coleccion, year) ? { href: url(`${coleccion}/${year}/`), label: `${names.get(coleccion)} ${year}` } : null;
    },
    t,
    contentLang: contentLang(),
  };
}

/** Lines of the file up to and including the header's closing ---, so errors name the file's own line. */
function headerLines(file: string): number {
  try {
    const lines = readFileSync(file, 'utf8').split('\n');
    if (lines[0].trim() !== '---') return 0;
    const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
    return end < 0 ? 0 : end + 1;
  } catch {
    return 0;
  }
}

/** An article's body as HTML for the current page. Pages call this, never renderArticulo directly. */
export function cuerpoHtml(a: Articulo): string {
  return renderArticulo(a.body, a.file, archivoCtx(), headerLines(a.file));
}

/** A colección's display name, for chips. */
export function nombreColeccion(slug: string): string {
  return festivals().find((f) => f.slug === (slug as FestivalSlug))?.name ?? slug;
}
