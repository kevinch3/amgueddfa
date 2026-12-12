import { describe, expect, it } from 'vitest';
import { allItems } from '../src/lib/catalog';
import { documentPages } from '../src/lib/documento';
import { transcribedIds, transcriptionDoc } from '../src/lib/transcripciones';
import { isPublic } from '../src/lib/visibilidad';

const byId = new Map(allItems().map((i) => [i.id, i] as const));

describe('the pages of a document photographed in several images', () => {
  it('every image of the Dolavon 1985 programa shows all five pages, in reading order', () => {
    const ids = ['65a7ca076a8a', '7338abc7d1fd', 'f50b80faa5fb', '754ddafad9e3', '7422abadd75f'];
    for (const id of ids) {
      const pages = documentPages(byId.get(id)!);
      expect(pages.map((p) => p.item.id), id).toEqual(ids);
      expect(pages.every((p) => /\.webp$/.test(p.src))).toBe(true);
    }
  });

  it('holds for every grouped document: all its public images, never a restricted one', () => {
    const groups = new Map(transcribedIds().map((id) => [transcriptionDoc(id)!.id, transcriptionDoc(id)!.items] as const));
    let grouped = 0;
    for (const items of groups.values()) {
      const shown = items.map((id) => byId.get(id)).filter((i) => i && isPublic(i) && i.page_paths.length > 0).map((i) => i!);
      if (shown.length < 2) continue;
      grouped++;
      const want = shown.flatMap((i) => i.page_paths.map(() => i.id));
      for (const i of shown) expect(documentPages(i).map((p) => p.item.id), i.id).toEqual(want);
    }
    expect(grouped).toBeGreaterThan(3);
  });

  it('an item that is alone keeps its own pages, and a restricted one shows none', () => {
    const alone = allItems().find((i) => isPublic(i) && i.pages > 1 && (transcriptionDoc(i.id)?.items.length ?? 1) === 1)!;
    expect(documentPages(alone).map((p) => p.n)).toEqual(alone.page_paths.map((_, k) => k + 1));
    const restricted = allItems().find((i) => !isPublic(i) && i.pages > 0)!;
    expect(restricted).toBeTruthy();
    expect(documentPages(restricted)).toEqual([]);
  });

  it("every page carries its item's image size, so the viewer reserves its space before it loads (#173)", () => {
    const docs = allItems().filter((i) => isPublic(i) && i.page_paths.length > 0);
    expect(docs.length).toBeGreaterThan(0);
    for (const i of docs) for (const p of documentPages(i)) expect(p.size, p.item.id).toEqual(p.item.page_size ?? null);
  });
});
