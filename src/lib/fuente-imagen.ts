/**
 * What a source page shows when the archive filed no document under that source and kept no capture of it
 * (#458): a fact may cite a page of this very site (a programa, a page of a newspaper) or a video, and both
 * have an image already. Pure: the page feeds it the catalog.
 */
import type { Item } from './types';

export type Cita =
  | { tipo: 'documento'; id: string }
  | { tipo: 'prensa'; numero: string; pagina: number | null; articulo: number | null }
  | { tipo: 'articulo'; url: string }
  | { tipo: 'video'; id: string; segundo: number | null };

const PROPIA = /^https?:\/\/(?:www\.)?amgueddfa\.org\//;
const BIBLIOTECA = /^https?:\/\/newspapers\.library\.wales\/view\//;
const VIDEO = /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?(?:[^\s#]*?&(?:amp;)?)?v=|youtu\.be\/)([\w-]{11})([^\s;]*)/;

/** "695", "695s", "11m35s", "1h2m3s" → seconds. */
function segundos(t: string): number | null {
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  return m && t ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : null;
}

/** What a source cites: its address or, for one without address, a video named in its words. */
export function citaDe(url: string | null, label = ''): Cita | null {
  const video = (url ?? label).match(VIDEO);
  if (video) return { tipo: 'video', id: video[1], segundo: segundos(video[2].match(/[?&](?:amp;)?t=(\w+)/)?.[1] ?? '') };
  // A page of the National Library of Wales: the press may hold the same article, with its image.
  if (url && BIBLIOTECA.test(url)) return { tipo: 'articulo', url };
  if (!url || !PROPIA.test(url)) return null;
  const path = url.replace(PROPIA, '/');
  const item = path.match(/\/item\/([0-9a-f]{12})\//);
  if (item) return { tipo: 'documento', id: item[1] };
  const prensa = path.match(/\/prensa\/([\w-]+\/[\d-]+)\/(?:#([pa])(\d+))?/);
  if (!prensa) return null;
  const n = prensa[3] ? Number(prensa[3]) : null;
  return { tipo: 'prensa', numero: prensa[1], pagina: prensa[2] === 'p' ? n : null, articulo: prensa[2] === 'a' ? n : null };
}

/** The document a citation of this site names, and which of its images; null when it has none to show. */
export function imagenPropia(
  c: Cita, docs: Item[], paginas: (i: Item) => string[], paginaDe: (i: Item, articulo: number) => number | null,
  enPrensa: (url: string) => { item: Item; p: number } | null = () => null,
): { item: Item; img: string } | null {
  if (c.tipo === 'video') return null;
  if (c.tipo === 'articulo') {
    const a = enPrensa(c.url);
    const img = a && paginas(a.item)[a.p - 1];
    return a && img ? { item: a.item, img } : null;
  }
  const item = docs.find((i) => (c.tipo === 'documento' ? i.id === c.id : `${i.coleccion}/${i.numero}` === c.numero));
  if (!item) return null;
  const p = c.tipo === 'documento' ? 1 : c.pagina ?? (c.articulo ? paginaDe(item, c.articulo) : null) ?? 1;
  const img = paginas(item)[p - 1];
  return img ? { item, img } : null;
}

/** 695 → "11:35"; 6051 → "1:40:51". */
export function minuto(s: number): string {
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(r).padStart(2, '0')}`;
}
