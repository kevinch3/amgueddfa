/**
 * The text of a press article as HTML (docs/reglas.md, «A press article in two languages»): the translation and
 * what was printed, paragraph facing paragraph. The page is built once, so both come always in the same order, the
 * translation first, and the CSS of the issue page puts the site's language first. Strings, not components: an
 * issue has hundreds of paragraphs and there are over a thousand issues, each rendered in every language.
 */
import { escapeHtml } from './articulos';
import { iguales, titular, tituloDe, tramos, type Pieza } from './prensa';

const parrafo = (texto: string, lang: string, clase = ''): string =>
  `<p lang="${lang}"${clase && ` class="${clase}"`}>${tramos(texto).map((r) => (r.em ? `<em>${escapeHtml(r.texto)}</em>` : escapeHtml(r.texto))).join('')}</p>`;

/**
 * The paragraphs of a piece. With a translation: a row per paragraph, and once, marked as the translation, what
 * both print the same. When they do not have as many paragraphs, the two whole texts, never paragraphs that do
 * not answer each other.
 */
export function cuerpoHtml({ a, tr }: Pieza): string {
  if (!tr) return a.texto.map((p) => parrafo(p, a.lang)).join('');
  if (tr.texto.length !== a.texto.length) {
    return `<div class="np-par np-enteros">${[tr, a].map((x) => `<div>${x.texto.map((p) => parrafo(p, x.lang)).join('')}</div>`).join('')}</div>`;
  }
  return a.texto
    .map((p, k) => (iguales(p, tr.texto[k]) ? parrafo(p, tr.lang, 'np-uno') : `<div class="np-par">${parrafo(tr.texto[k], tr.lang)}${parrafo(p, a.lang)}</div>`))
    .join('');
}

/** The headlines of a piece: in both languages, once when they are the same or there is only one, none when it is called by its kind. */
export function titulosHtml(p: Pieza): string {
  const [es, otro] = [p.tr?.lang ?? p.a.lang, p.a.lang].map((l) => tituloDe(p, l));
  if (!es || !otro) return '';
  // The space between them goes inside the second: where only one is shown, no link ends in a blank.
  const uno = (x: typeof es, antes = '', clase = '') => `<span lang="${x.lang}"${clase && ` class="${clase}"`}>${antes}${escapeHtml(titular(x.titulo))}</span>`;
  if (es === otro) return uno(es);
  // What both print the same is marked as in the text, so that it is read aloud in either language (scripts/tts-ui.ts).
  return iguales(es.titulo, otro.titulo) ? uno(es, '', 'np-uno') : uno(es) + uno(otro, ' ');
}
