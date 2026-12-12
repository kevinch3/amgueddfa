/**
 * A document photographed in several images is several catalog items sharing one
 * transcription (lib/docmd.ts). Its pages are read as one run, whichever image the
 * visitor opened: the public images of the document in reading order.
 */
import { allItems, pageUrls } from './catalog';
import { transcriptionDoc } from './transcripciones';
import type { Item } from './types';

/**
 * One page: its image, the item it belongs to, its number inside that item, and the image's size.
 * The catalog records page 1's size; the other pages of a PDF are taken to match it (#173).
 */
export type DocPage = { src: string; item: Item; n: number; size: [number, number] | null };

let byId: Map<string, Item> | null = null;

export function documentPages(item: Item): DocPage[] {
  byId ??= new Map(allItems().map((i) => [i.id, i] as const));
  const members = (transcriptionDoc(item.id)?.items ?? [])
    .map((id) => byId!.get(id))
    .filter((i): i is Item => Boolean(i) && pageUrls(i!).length > 0);
  const shown = members.length > 1 && members.some((m) => m.id === item.id) ? members : [item];
  return shown.flatMap((i) => pageUrls(i).map((src, k) => ({ src, item: i, n: k + 1, size: i.page_size ?? null })));
}
