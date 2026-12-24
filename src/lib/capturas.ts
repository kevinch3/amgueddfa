/**
 * Captures of the web pages the facts cite (#197), shown on their source pages so a dead link is never the end:
 * the headline, date, author and the lines that support the fact, as the page showed them, without its photos.
 * scripts/fuentes/ makes them; the images live in the media bucket under capturas/, one per source slug.
 */
import raw from '../data/fuentes-capturas.json';
import { MEDIA_BASE } from './paths';

export interface Captura {
  /** The day the page was saved (ISO). */
  fecha: string;
  titulo: string;
  /** The lines the image shows, for its alternative text. */
  texto: string;
  /** Size of the image, in CSS pixels. */
  w: number;
  h: number;
  /** The page no longer opens (scripts/fuentes/revisar.py). */
  rota?: true;
  /** An archived copy of a page that no longer opens. */
  wayback?: string;
}

const CAPTURAS = raw as Record<string, Captura>;

export const captura = (slug: string): Captura | null => CAPTURAS[slug] ?? null;
export const capturaUrl = (slug: string): string => `${MEDIA_BASE}/capturas/${slug}.webp`;
