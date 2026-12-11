/**
 * Where a listed document opens: its /item/ page, or, for a reference to a press page
 * (lib/referencias.ts), the issue at its article when that article's text is printed, else at its page.
 */
import { url } from './paths';
import { legibles, textoDe } from './prensa';
import type { Item } from './types';

export function itemHref(item: Pick<Item, 'id' | 'prensa'>): string {
  const p = item.prensa;
  if (!p) return url(`item/${item.id}/`);
  const shown = p.articulo !== null && legibles(textoDe(p.coleccion, p.numero)).some((a) => a.n === p.articulo);
  return `${url(`${p.coleccion}/${p.numero}/`)}#${shown ? `a${p.articulo}` : `p${p.pagina}`}`;
}
