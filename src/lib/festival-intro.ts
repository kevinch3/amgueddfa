// A festival page's written introduction: src/content/festivales/<slug>.md, with translations
// <slug>.<lang>.md. Same Markdown and shortcodes as Artículos, so every claim points at an
// edition, a public document or an outside source, and a broken reference fails the build.
import { readFileSync } from 'node:fs';
import { getCollection } from 'astro:content';
import { lineasAntesDelCuerpo, renderArticulo } from './articulos';
import { archivoCtx } from './articulos-data';
import { DEFAULT_LOCALE, LOCALES, locale } from './i18n';

const LANG_SUFFIX = new RegExp(`\\.(${LOCALES.join('|')})$`);

/**
 * The introduction of one festival for the current page: in the page's language when it has
 * been translated, else the Spanish original (`traducida` false). Null when none is written.
 */
export async function festivalIntro(slug: string): Promise<{ html: string; lang: string; traducida: boolean } | null> {
  const files = (await getCollection('festivales')).flatMap((e) => {
    const file = e.filePath ?? `src/content/festivales/${e.id}.md`;
    const base = file.split('/').pop()!.replace(/\.md$/, '');
    const m = LANG_SUFFIX.exec(base);
    return (m ? base.slice(0, -m[0].length) : base) === slug ? [{ file, body: e.body ?? '', lang: m?.[1] ?? e.data.lang }] : [];
  });
  const here = locale();
  const pick = files.find((f) => f.lang === here) ?? files.find((f) => f.lang === DEFAULT_LOCALE);
  if (!pick) return null;
  let raw = '';
  try {
    raw = readFileSync(pick.file, 'utf8');
  } catch {
    // Unreadable source: lines are counted from the body.
  }
  return { html: renderArticulo(pick.body, pick.file, archivoCtx(), lineasAntesDelCuerpo(raw, pick.body)), lang: pick.lang, traducida: pick.lang === here };
}
