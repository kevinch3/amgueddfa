import type { CategorySlug, FestivalSlug, Item } from './types';
import { t } from './i18n';
import { DOC_TIPOS } from './colecciones';

export const CATEGORY_ORDER: CategorySlug[] = [...DOC_TIPOS];

export function festivalName(f: FestivalSlug): string {
  return t(`festivales.${f}`);
}

/** Stable display order inside a section: by title, then id. */
export function byTitle(a: Item, b: Item): number {
  return a.title.localeCompare(b.title, 'es', { numeric: true }) || a.id.localeCompare(b.id);
}

export function docCount(n: number): string {
  return n === 1 ? t('comun.un_documento') : t('comun.n_documentos', { n });
}

/** Whether an edition took place, as far as the archive knows (editions.status). */
export type EditionStatus = 'held' | 'not_held' | 'unknown';
