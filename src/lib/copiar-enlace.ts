// The "Copiar enlace" button of an article or one of its sections; scripts/copiar-enlace.ts wires it.
import { t } from './i18n';
import { iconoHtml } from './iconos';

/**
 * `id` is the element the link points to (none: the page itself), `heading` the id of the heading that
 * names it for a screen reader. `icon` shows only the icon, for the side of a section heading.
 * `iconoComun`: the page has the sheet of icons (lib/iconos.ts).
 */
export function copiarEnlaceHtml(o: { id?: string; heading: string; icon?: boolean; iconoComun?: boolean }): string {
  return (
    `<button type="button" class="btn-link small copiar-enlace${o.icon ? ' solo-icono' : ''}" data-copiar-enlace="${o.id ?? ''}" aria-describedby="${o.heading}" data-pagefind-ignore hidden>` +
    iconoHtml('copiar', o.iconoComun) +
    `<span>${t('enlace.copiar')}</span></button>`
  );
}

/** Each section heading of an article (`<h2 id>`, lib/articulos.ts) with its button at its side, outside the heading. */
export function conEnlaces(html: string): string {
  return html.replace(/<h2 id="([^"]+)">[\s\S]*?<\/h2>/g, (h2, id) => `<div class="art-seccion">${h2}${copiarEnlaceHtml({ id, heading: id, icon: true })}</div>`);
}
