import { FAMILIAS } from '../lib/colecciones';
import { BARCOS, naves } from '../lib/barcos';
import { VISTAS } from '../lib/lugares';
import { isPublic } from '../lib/visibilidad';
import approvedRaw from '../../data/approved/contributions.json';
import { anos, paginaDeAno } from '../lib/anos';
import { editionItems, festivals, items, yearRange } from '../lib/catalog';
import { forEdition, type Contribution } from '../lib/contrib';
import { siteSources } from '../lib/fuentes-site';
import { LOCALES } from '../lib/i18n';
import { isDeepPage, rootUrl, url } from '../lib/paths';
import { absUrl, sitemapXml } from '../lib/seo';
import { articulos } from '../lib/articulos-data';
import { numeros } from '../lib/catalog';
import { hayLista, historias } from '../lib/historias';
import { anosDe, prensaAbierta } from '../lib/prensa';

/**
 * Every public page, in every language (deep pages once, at their single address): home, game pages, legal pages, festivals,
 * years in range that have something (a public document, an approved upload or
 * fact; empty years keep their page but would be thin results), public documents,
 * source pages.
 * (Each page names its other languages itself, with hreflang.)
 */
export async function GET(): Promise<Response> {
  const approved = approvedRaw as Contribution[];
  const hasSomething = (f: string, y: number) =>
    editionItems(f, y).some((i) => isPublic(i)) || forEdition(approved, f, y, 'upload').length > 0 || forEdition(approved, f, y, 'fact').length > 0;
  const pages = ['/', 'buscar/', 'ranking/', 'tareas/'];
  for (const p of ['contacto', 'objetivos', 'accesibilidad', 'derechos', 'privacidad', 'cookies', 'creditos']) pages.push(`${p}/`);
  for (const f of festivals()) {
    pages.push(`${f.slug}/`, `general/${f.slug}/`);
    const [first, last] = yearRange(f.slug);
    for (let y = first; y <= last; y++) if (hasSomething(f.slug, y)) pages.push(`${f.slug}/${y}/`);
  }
  for (const fam of FAMILIAS) pages.push(`${fam}/`);
  // The album's year pages: the years with several eisteddfodau.
  for (const a of anos().filter(paginaDeAno)) pages.push(`eisteddfod/${a.year}/`);
  // Articles, once some is published (the empty index stays out of search results).
  const arts = await articulos();
  if (arts.length) pages.push('articulos/', ...arts.map((g) => `articulos/${g.slug}/`));
  for (const i of items()) if (isPublic(i)) pages.push(`item/${i.id}/`);
  // The press, once a collection is open: its hub, the letters, each title, its years and every public issue.
  const prensa = prensaAbierta();
  if (prensa.length) pages.push('prensa/', 'prensa/cartas/', 'prensa/colonia-1882/', ...(hayLista(historias()) ? ['prensa/historias/'] : []));
  for (const c of prensa) {
    pages.push(`${c.id}/`, ...anosDe(c.id).map((a) => `${c.id}/${a.year}/`));
    for (const i of numeros(c.id)) if (isPublic(i)) pages.push(`${c.id}/${i.numero}/`);
  }
  for (const slug of siteSources().keys()) pages.push(`fuente/${slug}/`);
  // The museum's front door (/) and every page of the Eisteddfod collection (/eisteddfod/…, #189).
  // A deep page (one document, one source) has one address for every language (docs/reglas.md, rule 4).
  const deep = (p: string) => isDeepPage(url(p, 'es'));
  const urls = [
    ...LOCALES.flatMap((l) => [absUrl(rootUrl(l)), ...pages.filter((p) => !deep(p)).map((p) => absUrl(url(p, l)))]),
    ...pages.filter(deep).map((p) => absUrl(url(p, 'es'))),
    // Lugares, Barcos and the plebiscite of 1902: their texts are Spanish only until they are translated (#312), so only their Spanish addresses.
    ...['plebiscito-1902/', 'barcos/', ...naves(BARCOS).map((b) => `barcos/${b.id}/`), 'barcos/pasajeros/', 'barcos/pasajeros-1874-1875/', 'lugares/', ...VISTAS.map((v) => `lugares/${v}/`)].map((p) => absUrl(url(p, 'es'))),
  ];
  return new Response(sitemapXml(urls), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
