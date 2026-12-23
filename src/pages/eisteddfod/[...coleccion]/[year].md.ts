import { isPublic } from '../../../lib/visibilidad';
import type { APIRoute } from 'astro';
import approvedRaw from '../../../../data/approved/contributions.json';
import { allItems, editionItems, editionState, editionStatus, festivalPath, festivals, yearRange } from '../../../lib/catalog';
import { factDisplay, forEdition, sortFacts, type Contribution } from '../../../lib/contrib';
import { t } from '../../../lib/i18n';
import { editionMarkdown, twinFuente } from '../../../lib/markdown';
import { url } from '../../../lib/paths';
import { itemHref } from '../../../lib/enlace';
import { enPrensa, fechaIso, sinTitulo, titular } from '../../../lib/prensa';
import { absUrl } from '../../../lib/seo';
import { fichaEdicion } from '../../../lib/anos';
import { byTitle } from '../../../lib/site';
import { transcriptionDoc } from '../../../lib/transcripciones';
import type { FestivalSlug } from '../../../lib/types';

/** Markdown twin of every year page (/chubut/1937.md): same years, same data. */
export function getStaticPaths() {
  return festivals().flatMap((f) => {
    const [a, b] = yearRange(f.slug);
    return Array.from({ length: b - a + 1 }, (_, k) => ({ params: { coleccion: festivalPath(f.slug), year: String(a + k) } }));
  });
}

export const GET: APIRoute = ({ params }) => {
  const slug = String(params.coleccion).split('/').pop() as FestivalSlug;
  const year = Number(params.year);
  const fest = festivals().find((f) => f.slug === slug)!;
  const approved = approvedRaw as Contribution[];
  const status = editionStatus(slug, year);
  const state = editionState(slug, year);
  // A document of the catalog that is not public; an id it doesn't hold (a page moved to the press) keeps its link.
  const held = new Set(allItems().filter((i) => !isPublic(i)).map((i) => i.id));
  const facts = sortFacts(forEdition(approved, slug, year, 'fact')).map((c) => {
    const { label, value } = factDisplay(c);
    const fuente = twinFuente(String(c.payload?.fuente ?? '').trim(), (id) => held.has(id));
    return { label, value, fuente: fuente ? `fuente: ${fuente}` : null, by: c.display_name ? `aportó ${c.display_name}` : '' };
  });
  const docs = editionItems(slug, year).filter((i) => isPublic(i)).sort(byTitle).map((i) => ({
    title: i.title, tipo: t(`categorias.${i.tipo}`), url: absUrl(itemHref(i)), transcribed: transcriptionDoc(i.id) !== null,
  }));
  const prensa = enPrensa(slug, year, editionItems(slug, year)).map(({ item, a }) => ({
    title: sinTitulo(a.titulo) ? t(`prensa.tipo.${a.tipo}`) : titular(a.titulo), diario: item.cabecera ?? t(`festivales.${item.coleccion}`), fecha: fechaIso(item.numero!),
    url: absUrl(url(`${item.coleccion}/${item.numero}/#a${a.n}`, 'es')),
  }));
  const body = editionMarkdown({
    name: fest.name, coleccion: slug, year, url: absUrl(url(`${slug}/${year}/`)), status, estado: state,
    stateText: t(`estados.${fichaEdicion(slug, year).hay}`), facts, docs, prensa, uploads: forEdition(approved, slug, year, 'upload').length, dataUrl: absUrl(url('datos/ediciones.json', 'es')),
  });
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
