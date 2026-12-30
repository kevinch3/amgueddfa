import { afterAll, describe, expect, it } from 'vitest';
import raw from '../src/data/catalog.json';
import movidosRaw from '../src/data/movidos.json';
import { editionItems, editionState, items, referencias, setItems } from '../src/lib/catalog';
import { itemHref } from '../src/lib/enlace';
import { mediaKind } from '../src/lib/media';
import { destinoDe, referencias as build, type Movido } from '../src/lib/referencias';
import { transcriptionDoc } from '../src/lib/transcripciones';
import { winnersDoc } from '../src/lib/ganadores';
import { textoDe } from '../src/lib/prensa';
import { FESTIVAL_IDS } from '../src/lib/colecciones';
import type { Item } from '../src/lib/types';

const issue = (over: Partial<Item> = {}): Item => ({
  id: 'abcdefabcdef', coleccion: 'y-drafod', numero: '1913-11-28', fecha: { year: 1913, inferred: false, undated: false, month: 11, day: 28 },
  tipo: 'prensa', title: 'Y Drafod 1913-11-28', formato: 'image', src_path: '.prensa/Y_Drafod/1913/x/p01.jpg', alt_paths: [],
  source_url: 'https://example.org/4021959', source_label: 'Papurau Newydd Cymru', retrieved: '', note_public: '', rights: 'NLW',
  restricted: false, visibilidad: 'publico', pages: 2, thumb: 'abcdefabcdef/thumb.webp',
  page_paths: ['abcdefabcdef/p01.webp', 'abcdefabcdef/p02.webp'], page_size: [1000, 1500], text_excerpt: null, table: null, ...over,
});
const moved: Record<string, Movido> = {
  '111111111111': { prensa: 'y-drafod/1913-11-28', pagina: 2, articulo: 2, edicion: 'chubut/1913', tipo: 'resultados' },
  '222222222222': { prensa: 'y-drafod/1913-11-28', pagina: 1 },
};

afterAll(() => setItems((raw as { items: Item[] }).items, movidosRaw as Record<string, Movido>));

describe('references: documents that moved to the press', () => {
  it('stand in their edition as the page they were, with the issue\'s visibility and source', () => {
    const [ref, ...rest] = build(moved, [issue()]);
    expect(rest).toEqual([]); // one that only forwards stands nowhere
    expect(ref).toMatchObject({
      id: '111111111111', coleccion: 'chubut', tipo: 'resultados', fecha: { year: 1913, undated: false },
      title: 'Y Drafod 1913-11-28, p. 2', pages: 1, thumb: 'abcdefabcdef/p02.webp', page_paths: ['abcdefabcdef/p02.webp'],
      visibilidad: 'publico', source_label: 'Papurau Newydd Cymru', rights: 'NLW',
      prensa: { coleccion: 'y-drafod', numero: '1913-11-28', pagina: 2, articulo: 2 },
    });
    expect(ref.numero).toBeUndefined(); // not an issue: off the press listings
  });

  it('a one-page entry keeps its own title; an undated edition is the collection alone', () => {
    const [ref] = build({ '333333333333': { prensa: 'y-drafod/1913-11-28', pagina: 1, edicion: 'trevelin', tipo: 'otros' } }, [issue({ pages: 1, page_paths: ['abcdefabcdef/p01.webp'] })]);
    expect(ref.title).toBe('Y Drafod 1913-11-28');
    expect(ref.fecha).toEqual({ year: null, inferred: false, undated: false });
  });

  it('a web note moved to the press has no page image: its card has none and opens the article', () => {
    const web = issue({ coleccion: 'recortes', numero: '2006-00-00', title: 'Vistas del Valle 2006', formato: 'web', pages: 0, thumb: null, page_paths: [], cabecera: 'Vistas del Valle' });
    const [ref] = build({ '444444444444': { prensa: 'recortes/2006-00-00', pagina: 1, articulo: 1, edicion: 'chubut/2006', tipo: 'otros' } }, [web]);
    expect(ref).toMatchObject({ title: 'Vistas del Valle 2006', pages: 0, thumb: null, page_paths: [], coleccion: 'chubut', fecha: { year: 2006 } });
    expect(destinoDe({ prensa: 'recortes/2006-00-00', pagina: 1, articulo: 1 })).toBe('recortes/2006-00-00/#a1');
    expect(() => build({ x: { prensa: 'recortes/2006-00-00', pagina: 2 } }, [web])).toThrow(/no page 2/);
  });

  it('a move naming a missing issue or page fails the build', () => {
    expect(() => build({ x: { prensa: 'y-drafod/1913-11-29', pagina: 1 } }, [issue()])).toThrow(/not a listed press issue/);
    expect(() => build({ x: { prensa: 'y-drafod/1913-11-28', pagina: 3 } }, [issue()])).toThrow(/no page 3/);
  });

  it('a merged clipping, keyed by its old press address, stands nowhere, and its old issue is gone', () => {
    const map = { 'recortes/1875-10-06': { prensa: 'recortes/1875-10-06-2', pagina: 1, articulo: 2 } };
    const kept = issue({ coleccion: 'recortes', numero: '1875-10-06-2' });
    expect(build(map, [kept])).toEqual([]);
    expect(() => build(map, [kept, issue({ coleccion: 'recortes', numero: '1875-10-06' })])).toThrow(/still a listed press issue/);
    expect(() => build(map, [])).toThrow(/not a listed press issue/);
  });

  it('the old address forwards to the article, else to the page', () => {
    expect(destinoDe(moved['111111111111'])).toBe('y-drafod/1913-11-28/#a2');
    expect(destinoDe(moved['222222222222'])).toBe('y-drafod/1913-11-28/#p1');
  });

  it('are listed with the edition (not as documents) and count for its state', () => {
    setItems([issue()], moved);
    expect(items()).toEqual([]);
    expect(editionItems('chubut', 1913).map((i) => i.id)).toEqual(['111111111111']);
    expect(editionState('chubut', 1913, [])).not.toBe('none');
  });

  it('press filed as «otros» shows with the press in Multimedia; a programa or results page keeps its section', () => {
    expect(mediaKind({ src_path: 'x', tipo: 'otros', prensa: { coleccion: 'recortes', numero: '1954-11-24', pagina: 1, articulo: null } })).toBe('prensa');
    expect(mediaKind({ src_path: 'x', tipo: 'resultados', prensa: { coleccion: 'y-drafod', numero: '1913-11-28', pagina: 1, articulo: 1 } })).toBeNull();
  });
});

describe('the moved documents of the archive (src/data/movidos.json)', () => {
  const all = movidosRaw as Record<string, Movido>;
  setItems((raw as { items: Item[] }).items, all);

  it('are no longer documents, and each still stands in a real collection', () => {
    setItems((raw as { items: Item[] }).items, all);
    const ids = new Set((raw as { items: Item[] }).items.map((i) => i.id));
    for (const [id, m] of Object.entries(all)) {
      expect(ids.has(id), id).toBe(false);
      if (m.edicion) expect(FESTIVAL_IDS, id).toContain(m.edicion.split('/')[0]);
    }
    expect(referencias().length).toBe(Object.values(all).filter((m) => m.edicion && m.tipo).length);
  });

  it('their article is printed on the issue page and names the edition back (a held entry keeps its text off the repository)', () => {
    const issues = (raw as { items: Item[] }).items.filter((i) => i.numero);
    for (const [id, m] of Object.entries(all)) {
      if (!m.articulo) continue;
      const [col, numero] = m.prensa.split('/');
      const held = issues.find((i) => i.coleccion === col && i.numero === numero)!.visibilidad !== 'publico';
      if (held) {
        expect(textoDe(col, numero), id).toBeNull(); // the repository is public
        continue;
      }
      const a = textoDe(col, numero)?.articulos.find((x) => x.n === m.articulo);
      expect(a, id).toBeDefined();
      expect(a!.p, id).toBe(m.pagina);
      if (m.edicion?.includes('/')) {
        const [c, y] = m.edicion.split('/');
        expect(a!.ediciones, id).toContainEqual({ coleccion: c, year: Number(y) });
      }
    }
  });

  it('their programa and winners lists still show, opening the press page', () => {
    setItems((raw as { items: Item[] }).items, all);
    for (const ref of referencias()) {
      if (ref.tipo === 'programa' || ref.tipo === 'resultados') {
        const doc = ref.tipo === 'resultados' ? winnersDoc(ref.id) : transcriptionDoc(ref.id);
        expect(doc, ref.id).not.toBeNull();
      }
      expect(itemHref(ref), ref.id).toMatch(new RegExp(`^/prensa/${ref.prensa!.coleccion}/${ref.prensa!.numero}/#[ap]\\d+$`));
    }
  });
});
