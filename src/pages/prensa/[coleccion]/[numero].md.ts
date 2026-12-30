import type { APIRoute } from 'astro';
import { numeros, pageUrls } from '../../../lib/catalog';
import { coleccion } from '../../../lib/colecciones';
import { derechosDe } from '../../../lib/derechos';
import { t } from '../../../lib/i18n';
import { url } from '../../../lib/paths';
import { fechaIso, legibles, paginasPendientes, prensaAbierta, sinTitulo, textoDe, titular } from '../../../lib/prensa';
import { absUrl, rightsText, TRANSCRIPTION_LICENSE } from '../../../lib/seo';
import { isPublic } from '../../../lib/visibilidad';
import type { Item } from '../../../lib/types';

/** Markdown twin of every public issue (/prensa/<coleccion>/<numero>.md): its pages and the text of each article, with its state. */
export function getStaticPaths() {
  return prensaAbierta().flatMap((c) => numeros(c.id).filter((i) => isPublic(i)).map((item) => ({ params: { coleccion: c.id, numero: item.numero! }, props: { item } })));
}

export const GET: APIRoute = ({ props }) => {
  const { item } = props as { item: Item };
  const texto = textoDe(item.coleccion, item.numero!);
  const lines = [
    `# ${item.cabecera ?? t(`festivales.${item.coleccion}`)}, ${fechaIso(item.numero!)}`,
    '',
    `- url: ${absUrl(url(`${item.coleccion}/${item.numero}/`, 'es'))}`,
    `- coleccion: ${item.coleccion}`,
    ...(item.cabecera ? [`- diario: ${item.cabecera}`] : []),
    `- fecha: ${fechaIso(item.numero!)}${item.fecha.inferred ? ' (estimada)' : ''}`,
    `- paginas: ${item.pages}`,
    ...(item.note_public ? [`- nota: ${item.note_public}`] : []),
    ...(texto && coleccion(item.coleccion)?.texto_corregido ? [`- texto: ${t('prensa.texto_corregido')}`] : []),
    `- fuente: ${item.source_label}${item.source_url ? ` (${item.source_url})` : ''}`,
    `- derechos: ${rightsText(item.rights)}`,
    `- licencia: ${derechosDe(item)?.licencia ?? 'sin-declarar'}`,
    `- licencia_transcripcion: ${coleccion(item.coleccion)?.licencia_transcripcion ?? TRANSCRIPTION_LICENSE}`,
    '',
    '## Páginas',
    '',
    ...pageUrls(item).map((p, k) => `- [página ${k + 1}](${absUrl(p)})`),
  ];
  // Only the reading from the page image; the Library's automatic text is not given out as the text.
  const pendientes = paginasPendientes(texto);
  if (pendientes.length) lines.push('', `- transcripcion_pendiente: páginas ${pendientes.join(', ')} (se leen en sus imágenes)`);
  if (!texto && item.pages > 0) lines.push('', '- transcripcion_pendiente: todas las páginas (se leen en sus imágenes)');
  for (const a of legibles(texto)) {
    lines.push('', `## ${sinTitulo(a.titulo) ? `(${t(`prensa.tipo.${a.tipo}`)})` : titular(a.titulo)}`, '', `- página: ${a.p}`, `- tipo: ${a.tipo}`, `- estado_del_texto: ${a.estado}`, ...(a.traductor ? [`- traductor: ${a.traductor}`] : []), `- idioma: ${a.lang}`);
    if (a.fuente) lines.push(`- fuente: ${a.fuente}`);
    lines.push('', ...a.texto.flatMap((p) => [p, '']));
  }
  return new Response(`${lines.join('\n').trimEnd()}\n`, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
