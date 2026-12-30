/**
 * Documents that moved to the press (docs/reglas.md, «A press collection»). A page filed under an
 * edition that a press collection also holds is kept once, in the press: src/data/movidos.json maps
 * each old document id to where its page lives now and, when it still belongs to an edition (a
 * programa or a winners list printed in a newspaper), the edition and section it stands in.
 *
 * There it is a reference: listed like a document, but its card opens the press page, and the
 * transcription or winners list kept under its old id (the database keys them so: lib/docmd.ts)
 * still shows on the edition page. It has no /item/ page; the old address forwards to the press
 * page (scripts/redirect_stubs.mjs). A clipping merged into another one of the same issue is in the
 * same map, keyed by its old press address («recortes/1875-10-06»): it only forwards. Pure:
 * lib/catalog.ts feeds it the catalog.
 */
import type { Item } from './types';

export interface Movido {
  /** "<coleccion>/<numero>": the press issue that holds the page now. */
  prensa: string;
  /** Its page in that issue, from 1. */
  pagina: number;
  /** The article on that page the document was, when one was (#a<n> on the issue page). */
  articulo?: number;
  /** "<coleccion>/<year>", or "<coleccion>" for an undated one: the edition it still stands in. Absent: it only forwards. */
  edicion?: string;
  /** Its section there: a record type (`tipos` in src/data/colecciones.json). */
  tipo?: string;
}

/** The press page a moved document's old address forwards to: its article when it has one, else its page. */
export function destinoDe(m: Pick<Movido, 'prensa' | 'pagina' | 'articulo'>): string {
  return `${m.prensa}/#${m.articulo ? `a${m.articulo}` : `p${m.pagina}`}`;
}

/**
 * The references: one per moved document that still stands in an edition, built from the press
 * issue that holds its page (visibility, rights and source are the issue's). A map entry naming an
 * issue or page that does not exist fails the build: it would be a card leading nowhere.
 */
export function referencias(movidos: Record<string, Movido>, issues: Item[]): Item[] {
  const byAddress = new Map(issues.filter((i) => i.numero).map((i) => [`${i.coleccion}/${i.numero}`, i]));
  return Object.entries(movidos).flatMap(([id, m]) => {
    const issue = byAddress.get(m.prensa);
    if (!issue) throw new Error(`movidos.json: ${id} points at ${m.prensa}, which is not a listed press issue`);
    if (!Number.isInteger(m.pagina) || m.pagina < 1 || m.pagina > Math.max(issue.pages, 1)) {
      throw new Error(`movidos.json: ${id}: ${m.prensa} has no page ${m.pagina}`);
    }
    if (id.includes('/')) {
      if (byAddress.has(id)) throw new Error(`movidos.json: ${id} is still a listed press issue`);
      return [];
    }
    if (!m.edicion || !m.tipo) return [];
    const [coleccion, y] = m.edicion.split('/');
    const year = y ? Number(y) : null;
    const page = issue.page_paths[m.pagina - 1] ?? null;
    const ref: Item = {
      ...issue,
      id,
      coleccion,
      numero: undefined,
      tipo: m.tipo,
      fecha: { year, inferred: false, undated: false },
      title: issue.pages > 1 ? `${issue.title}, p. ${m.pagina}` : issue.title,
      alt_paths: [],
      note_public: '',
      hidden: false,
      no_text: false,
      pages: page ? 1 : 0,
      thumb: page,
      page_paths: page ? [page] : [],
      text_excerpt: null,
      table: null,
      prensa: { coleccion: issue.coleccion, numero: issue.numero!, pagina: m.pagina, articulo: m.articulo ?? null },
    };
    delete ref.numero;
    return [ref];
  });
}
