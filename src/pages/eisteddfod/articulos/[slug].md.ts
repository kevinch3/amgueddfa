import type { APIRoute } from 'astro';
import { shortcodesComoEnlaces, type Grupo } from '../../../lib/articulos';
import { archivoCtx, articulos } from '../../../lib/articulos-data';
import { t } from '../../../lib/i18n';
import { articuloMarkdown } from '../../../lib/markdown';
import { url } from '../../../lib/paths';
import { absUrl } from '../../../lib/seo';

/** Markdown twin of every article (/eisteddfod/articulos/<slug>.md), in its original language. */
export async function getStaticPaths() {
  return (await articulos()).map((g) => ({ params: { slug: g.slug }, props: { g } }));
}

export const GET: APIRoute = ({ props }) => {
  const { original: a, slug } = (props as { g: Grupo }).g;
  const base = archivoCtx(a);
  // Links in the twin are absolute: it is read outside the site.
  const ctx = {
    ...base,
    item: (id: string) => { const r = base.item(id); return r && { ...r, href: absUrl(r.href) }; },
    edicion: (c: string, y: number) => { const r = base.edicion(c, y); return r && { ...r, href: absUrl(r.href) }; },
  };
  const d = a.data;
  const body = articuloMarkdown({
    title: d.title, autor: d.autor, fecha: d.fecha.toISOString().slice(0, 10), lang: a.lang,
    url: absUrl(url(`articulos/${slug}/`)), resumen: d.resumen,
    periodo: d.periodo ? `${d.periodo.desde}–${d.periodo.hasta}` : null,
    body: shortcodesComoEnlaces(a.body, ctx), derechos: t('articulos.derechos', { autor: d.autor }),
  });
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
