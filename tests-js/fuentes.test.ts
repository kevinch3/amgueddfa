import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Contribution } from '../src/lib/contrib';
import { buildSources, contributionSourceKey, itemSourceKey, sourceKind, sourceRef, sourceSlug, waybackLookup } from '../src/lib/fuentes';
import type { Item } from '../src/lib/types';
import raw from '../src/data/catalog.json';
import approved from '../data/approved/contributions.json';

function item(id: string, over: Partial<Item> = {}): Item {
  return {
    id, coleccion: 'chubut', year: 1990, undated: false, tipo: 'programa', title: id, kind: 'image',
    src_path: `x/${id}.jpg`, alt_paths: [], source_url: 'https://www.facebook.com/photo/?fbid=1', source_label: 'Facebook',
    retrieved: '2026-11-13', note_public: '', year_inferred: false, restricted: false, pages: 1, thumb: `${id}/thumb.webp`,
    page_paths: [`${id}/p01.webp`], text_excerpt: null, table: null, ...over,
  } as Item;
}
const contrib = (over: Partial<Contribution>): Contribution =>
  ({ id: 'c', type: 'fact', coleccion: 'chubut', year: 1990, item_id: null, payload: {}, created_at: '', display_name: 'Ana', ...over }) as Contribution;

describe('source keys and slugs (#185)', () => {
  it('slugs are 14 hex characters, stable, and never collide on the real catalog', () => {
    expect(sourceSlug('x')).toMatch(/^[0-9a-f]{14}$/);
    expect(sourceSlug('x')).toBe(sourceSlug('x'));
    const keys = new Set([
      ...(raw as { items: Item[] }).items.map(itemSourceKey),
      ...(approved as Contribution[]).map(contributionSourceKey).filter((k): k is string => Boolean(k)),
    ]);
    expect(new Set([...keys].map(sourceSlug)).size).toBe(keys.size);
  });

  it('a document keys by its URL, or its label when it has none', () => {
    expect(itemSourceKey(item('a'))).toBe('https://www.facebook.com/photo/?fbid=1');
    expect(itemSourceKey(item('a', { source_url: null, source_label: 'Archivo personal (kpc)' }))).toBe('label:Archivo personal (kpc)');
  });

  it('a contribution keys by what it cites, else by who contributed it', () => {
    expect(contributionSourceKey(contrib({ payload: { fuente: 'Diario Jornada: https://diariojornada.com.ar/1' } }))).toBe('https://diariojornada.com.ar/1');
    expect(contributionSourceKey(contrib({ payload: { fuente: 'Osian Hughes, p. 14' } }))).toBe('label:Osian Hughes, p. 14');
    expect(contributionSourceKey(contrib({}))).toBe('persona:Ana');
    expect(contributionSourceKey(contrib({ display_name: null }))).toBeNull();
  });

  it('names the kind of source', () => {
    expect(sourceKind('https://www.facebook.com/photo/?fbid=1')).toBe('facebook');
    expect(sourceKind('https://web.archive.org/web/2006/x')).toBe('wayback');
    expect(sourceKind('https://newspapers.library.wales/1')).toBe('papurau');
    expect(sourceKind('https://example.org/')).toBe('web');
    expect(sourceKind('label:Archivo personal (kpc)')).toBe('personal');
    expect(sourceKind('label:Osian Hughes')).toBe('publicacion');
    expect(sourceKind('persona:Ana')).toBe('comunidad');
    expect(waybackLookup({ url: 'https://example.org/', kind: 'web' })).toBe('https://web.archive.org/web/*/https://example.org/');
    expect(waybackLookup({ url: 'https://web.archive.org/web/1/x', kind: 'wayback' })).toBeNull();
  });
});

describe('buildSources', () => {
  it('groups documents and the contributions that cite them, and names contributors once', () => {
    const url = 'https://www.facebook.com/photo/?fbid=1';
    const m = buildSources(
      [item('a'), item('b'), item('c', { source_url: 'https://www.facebook.com/photo/?fbid=2' })],
      [
        contrib({ id: '1', payload: { fuente: url } }),
        contrib({ id: '2', payload: { fuente: `Post: ${url}` } }),
        contrib({ id: '3', type: 'tag', payload: { fuente: url } }), // tags never show: not listed
        contrib({ id: '4', type: 'memory', payload: { text: 'x' }, display_name: 'Beto' }),
      ],
    );
    const s = m.get(sourceSlug(url))!;
    expect(s.items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(s.contributions.map((c) => c.id)).toEqual(['1', '2']);
    expect(s.contributors).toEqual(['Ana']);
    expect(m.get(sourceSlug('persona:Beto'))!.kind).toBe('comunidad');
    expect(m.size).toBe(3);
  });
});

describe('loadSources: the list of source pages, asked for only when a live row needs it', () => {
  // The known pages are kept for the life of the page: a fresh module per test.
  let m: typeof import('../src/lib/fuentes');
  beforeEach(async () => {
    vi.resetModules();
    m = await import('../src/lib/fuentes');
  });
  const doc = (...hrefs: string[]) => ({ querySelectorAll: () => hrefs.map((h) => ({ getAttribute: () => h })) }) as unknown as Document;
  const slug = (k: string) => sourceSlug(k);
  const page = (k: string) => `/fuente/${slug(k)}/`;
  const viejo = contrib({ id: 'v', payload: { fuente: 'Diario: https://d.example/1' } });
  const nuevo = contrib({ id: 'n', type: 'memory', payload: { text: 'Hola' }, display_name: 'Ana' });
  const answers = (v: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => v }) as Response);

  it('asks for nothing when the page already links every source', async () => {
    const fetchFn = answers([]);
    // In another language the links of a page built once carry ?l=.
    await m.loadSources([viejo, nuevo], { doc: doc(page('https://d.example/1'), `${page('persona:Ana')}?l=cy`), fetchFn });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(m.sourceRef(viejo, m.knownSources())!.href).toBe(page('https://d.example/1'));
    expect(m.sourceRef(nuevo, m.knownSources())!.href).toBe(page('persona:Ana'));
  });

  it('asks once for a row that cites something else', async () => {
    const fetchFn = answers([slug('persona:Ana')]);
    const o = { doc: doc(page('https://d.example/1')), fetchFn };
    await Promise.all([m.loadSources([viejo, nuevo], o), m.loadSources([nuevo], o)]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/fuente/aportes.json', expect.anything());
    expect(m.sourceRef(nuevo, m.knownSources())!.href).toBe(page('persona:Ana'));
    // A source with no page yet does not ask again.
    await m.loadSources([contrib({ payload: { fuente: 'https://otro.example/' } })], o);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('keeps the links the page had when the list does not arrive, and asks again later', async () => {
    const otro = contrib({ id: 'o', payload: { fuente: 'https://otro.example/' } });
    const o = { doc: doc(page('https://d.example/1')) };
    for (const fetchFn of [vi.fn(async () => { throw new TypeError('offline'); }), answers(null, false), answers({ not: 'a list' })]) {
      await m.loadSources([viejo, otro], { ...o, fetchFn });
      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(m.sourceRef(viejo, m.knownSources())!.href).toBe(page('https://d.example/1'));
      expect(m.sourceRef(otro, m.knownSources())!.href).toBe('https://otro.example/');
    }
    await m.loadSources([otro], { ...o, fetchFn: answers([slug('https://otro.example/')]) });
    expect(m.sourceRef(otro, m.knownSources())!.href).toBe(page('https://otro.example/'));
  });

  it('does not wait for a list that never answers', async () => {
    const hangs = (_: string, init?: RequestInit) => new Promise<Response>((_ok, no) => init!.signal!.addEventListener('abort', () => no(init!.signal!.reason)));
    await m.loadSources([nuevo], { doc: doc(), fetchFn: hangs, timeoutMs: 10 });
    expect(m.sourceRef(nuevo, m.knownSources())).toBeNull();
  });

  it('gets the list in a browser without AbortSignal.timeout', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => { throw new TypeError('AbortSignal.timeout is not a function'); });
    await m.loadSources([nuevo], { doc: doc(), fetchFn: answers([slug('persona:Ana')]) });
    spy.mockRestore();
    expect(m.sourceRef(nuevo, m.knownSources())!.href).toBe(page('persona:Ana'));
  });

  it('asks for nothing for a fact that opens a page of this site, or a row no page shows', async () => {
    const fetchFn = answers([]);
    const own = contrib({ payload: { fuente: 'Programa: https://amgueddfa.org/item/abc/' } });
    await m.loadSources([own, contrib({ type: 'tag' as never, display_name: 'Nadie' })], { doc: doc(), fetchFn });
    expect(fetchFn).not.toHaveBeenCalled();
    await m.loadSources([{ ...own, type: 'memory' }], { doc: doc(), fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});

describe('sourceRef: the "Fuente: …" a block shows instead of a name (#184)', () => {
  const known = new Set([sourceSlug('https://diariojornada.com.ar/1'), sourceSlug('persona:Ana')]);
  it('links what a contribution cites to its source page', () => {
    const r = sourceRef(contrib({ payload: { fuente: 'Diario Jornada: https://diariojornada.com.ar/1' } }), known)!;
    expect(r).toEqual({ label: 'Diario Jornada', href: `/fuente/${sourceSlug('https://diariojornada.com.ar/1')}/`, own: true, original: 'https://diariojornada.com.ar/1' });
  });
  it('falls back to the cited URL, or plain text, when no page was built', () => {
    expect(sourceRef(contrib({ payload: { fuente: 'X: https://new.example/1' } }), known)!.href).toBe('https://new.example/1');
    expect(sourceRef(contrib({ payload: { fuente: 'Un libro' } }), known)!.href).toBeNull();
    expect(sourceRef(contrib({ payload: { fuente: 'Un libro' } }), known)!.original).toBeNull();
  });
  it('names the community, never the person, for a contribution that cites nothing', () => {
    const r = sourceRef(contrib({}), known)!;
    expect(r.label).not.toContain('Ana');
    expect(r.href).toBe(`/fuente/${sourceSlug('persona:Ana')}/`);
    expect(sourceRef(contrib({ display_name: 'Nueva' }), known)).toBeNull();
  });
});
