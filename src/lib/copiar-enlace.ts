// The "Copiar enlace" button of an article or one of its sections; scripts/copiar-enlace.ts wires it.
import { t } from './i18n';

/**
 * `id` is the element the link points to (none: the page itself), `heading` the id of the heading that
 * names it for a screen reader. `icon` shows only the icon, for the side of a section heading.
 */
export function copiarEnlaceHtml(o: { id?: string; heading: string; icon?: boolean }): string {
  return (
    `<button type="button" class="btn-link small copiar-enlace${o.icon ? ' solo-icono' : ''}" data-copiar-enlace="${o.id ?? ''}" aria-describedby="${o.heading}" data-pagefind-ignore hidden>` +
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>' +
    `<span>${t('enlace.copiar')}</span></button>`
  );
}

/** Each section heading of an article (`<h2 id>`, lib/articulos.ts) with its button at its side, outside the heading. */
export function conEnlaces(html: string): string {
  return html.replace(/<h2 id="([^"]+)">[\s\S]*?<\/h2>/g, (h2, id) => `<div class="art-seccion">${h2}${copiarEnlaceHtml({ id, heading: id, icon: true })}</div>`);
}
