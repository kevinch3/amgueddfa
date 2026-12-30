// Text extraction, normalization and sentence chunking for read-aloud.
// Keeps non-narrative archive cards/badges out of narration and splits long paragraphs
// into short sentences: the first sound comes sooner, and a pause repeats little.
import type { TtsLang } from './tts-voces';

/** Some nine seconds of voice: a browser may cut an internet voice off after 15, and the Welsh one gets the next ready while a short title is read. */
const MAX_LETRAS = 130;

export interface TtsBloque {
  lang: TtsLang;
  /** A section or an article starts here: where «previous» and «next» land. */
  seccion: boolean;
  el?: HTMLElement;
  oraciones: string[];
}

const SKIP_SELECTORS = [
  '.art-embed',
  '.art-video',
  '.art-videos',
  '.art-fuente',
  '.art-datos',
  '.np-meta',
  '.np-pie',
  '.badge',
  '.tts-bar',
  // On a page read whole: menus, search, tables, pictures, buttons, and what is folded (sources, lists of
  // names), except a ship's cards, whose text is the page's own.
  'nav',
  'form',
  'dl',
  'table',
  'figure',
  'button',
  '.btn',
  '.solo-js',
  'details:not(.carta)',
  '[data-tts-ignore]',
  '[aria-hidden="true"]',
];

/** Collapse whitespace and normalize historical typography for natural phonemization. */
export function normalizarParaTts(raw: string, lang: TtsLang): string {
  let s = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    // Line breaks inside poems/press paragraphs become brief pauses when not already punctuated.
    .replace(/([^\s.,;:!?—–\-])\n+/g, '$1, ')
    .replace(/\n+/g, ' ')
    .replace(/[«»“”„]/g, '"')
    .replace(/[‘’‚]/g, "'")
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/&c\b/g, lang === 'cy' ? 'ac yn y blaen' : 'etcétera')
    // What the transcriber could not read is said, not spelled with its brackets.
    .replace(/\s*\[ilegible\]/gi, lang === 'cy' ? ', annarllenadwy,' : ', texto ilegible,')
    .replace(/\s*&\s*/g, lang === 'cy' ? ' a ' : ' y ');

  if (lang === 'es') {
    s = s
      // Old spelling: a lone «á», «é», «ó» or «ú» would be read as a letter («a acentuada»).
      .replace(/(^|[\s"'(])([áéóúÁÉÓÚ])(?=\s)/g, (_, antes, v) => antes + v.normalize('NFD')[0])
      .replace(/\b(?:Rvdo|Rev)\.\s*/g, 'Reverendo ')
      .replace(/\bDn\.\s*/g, 'Don ')
      .replace(/\b(?:N(?:ro|o)\.|N[º°])\s*(?=\d)/gi, 'número ')
      .replace(/\bArts?\.\s*(?=\d)/gi, 'artículo ')
      .replace(/(\d)\.?º/g, '$1º')
      .replace(/\b1er\.\s*/g, 'primer ')
      .replace(/(\d\s*)hs\b\.?(?=\s+[\p{Ll}\d])/gu, '$1horas')
      .replace(/(\d\s*)hs\b/g, '$1horas')
      .replace(/\bpágs?\.\s*/gi, 'página ')
      .replace(/\bnúm\.\s*/gi, 'número ')
      .replace(/\bSres\.\s*/g, 'Señores ')
      .replace(/\bSr\.\s*/g, 'Señor ')
      .replace(/\bSra\.\s*/g, 'Señora ')
      .replace(/\bSrta\.\s*/g, 'Señorita ')
      .replace(/\bDres\.\s*|\bDrs\.\s*/g, 'Doctores ')
      .replace(/\bDra\.\s*/g, 'Doctora ')
      .replace(/\bDr\.\s*/g, 'Doctor ')
      .replace(/\bProf\.\s*/g, 'Profesor ');
  } else {
    s = s
      .replace(/\bBr\.\s*/g, 'Brawd ')
      .replace(/\bParchn\.\s*/g, 'Parchedigion ')
      .replace(/\bParch\.\s*/g, 'Parchedig ');
  }

  return s
    .replace(/\s+/g, ' ')
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*(?=[.;:!?)])/g, '')
    .replace(/^[\s,]+/, '')
    .trim();
}

const INICIAL = /(?:^|[^\p{L}])(?:\p{Lu}|Ll|Ph|Th)$/u;
const ABREVIADA = /(?:^|[^\p{L}])(?:Mrs?|Mri|Dra?|Dre?s|Srta|Sra?|Sres|Dn|Rev|Parchn?|Br|Bwyr|St|Sta|Sto|Capt|Gral|Cnel|Tte|Pte|C[ií]a|Vol|Art|Nros?|Wm|Thos|Edw|Ing|Avda?|Pto|Bs)$/iu;
/** «No. 5» is a number; «dijo que no. Después» ends. */
const NUMERO = /(?:^|[^\p{L}])N[or]$/iu;

/**
 * Split a normalized paragraph into chunks of at most `maxChars` characters,
 * preferring sentence endings, then semicolons, colons and commas, then spaces.
 */
export function dividirEnOraciones(texto: string, maxChars = MAX_LETRAS): string[] {
  const clean = texto.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  // A sentence ends before a capital, a figure or an opening quote; not after an initial or an abbreviation (Michael D. Jones).
  const rawSentences: string[] = [];
  let desde = 0;
  for (const m of clean.matchAll(/[.!?…]+["')\]]*\s+(?=["'(¡¿[]*[\p{Lu}\d])/gu)) {
    const hasta = m.index + m[0].length;
    const antes = clean.slice(desde, m.index);
    if (m[0][0] === '.' && (INICIAL.test(antes) || ABREVIADA.test(antes) || (NUMERO.test(antes) && /\d/.test(clean[hasta])))) continue;
    rawSentences.push(clean.slice(desde, hasta));
    desde = hasta;
  }
  rawSentences.push(clean.slice(desde));
  const out: string[] = [];

  for (const part of rawSentences) {
    const s = part.trim();
    if (!s) continue;
    if (s.length <= maxChars) {
      // Merge very short trailing fragments with the previous short sentence when safe.
      if (out.length > 0 && out[out.length - 1].length + s.length + 1 <= maxChars && s.length < 35) {
        out[out.length - 1] = `${out[out.length - 1]} ${s}`;
      } else {
        out.push(s);
      }
      continue;
    }

    // Split overly long 19th-century clauses at commas, then word boundaries.
    let rest = s;
    while (rest.length > maxChars) {
      const slice = rest.slice(0, maxChars + 1);
      let cut = Math.max(slice.lastIndexOf('; '), slice.lastIndexOf(': '));
      if (cut < maxChars * 0.35) cut = slice.lastIndexOf(', ');
      if (cut < maxChars * 0.35) cut = slice.lastIndexOf(' ');
      if (cut <= 0) cut = maxChars;
      const head = rest.slice(0, cut + (rest[cut] === ',' || rest[cut] === ';' || rest[cut] === ':' ? 1 : 0)).trim();
      if (head) out.push(head);
      rest = rest.slice(head.length).replace(/^[\s,;:]+/, '').trim();
    }
    if (rest) out.push(rest);
  }

  return out;
}

/** Extract readable blocks from an article or press article element in DOM order. */
export function extraerBloques(
  targets: HTMLElement | HTMLElement[],
  lang: TtsLang,
): TtsBloque[] {
  const roots = Array.isArray(targets) ? targets : [targets];
  const skip = SKIP_SELECTORS.join(', ');
  const seen = new Set<HTMLElement>();
  const bloques: TtsBloque[] = [];

  // The headline of a press article holds one part per language, each read by itself.
  const nivel = (el: HTMLElement) => Number(/^H([1-3])$/.exec((el.matches('h3 > [lang]') ? el.parentElement! : el).tagName)?.[1] ?? 0);

  const pushBlock = (el: HTMLElement, raw: string) => {
    const texto = normalizarParaTts(raw, lang);
    const oraciones = dividirEnOraciones(texto).filter((o) => /[\p{L}\p{N}]/u.test(o));
    if (!oraciones.length) return;
    bloques.push({ lang, seccion: nivel(el) > 0, el, oraciones });
  };

  for (const root of roots) {
    if (root.matches('h1, h2, h3, h3 > [lang], p, blockquote, li')) {
      if (!seen.has(root) && !root.closest(skip)) {
        seen.add(root);
        pushBlock(root, textExcludingSkipped(root, skip));
      }
      continue;
    }
    const nodes = root.querySelectorAll<HTMLElement>('h1, h2, h3, p, blockquote, li');
    for (const el of nodes) {
      if (seen.has(el) || el.closest(skip)) continue;
      // Avoid double-reading paragraphs inside a blockquote that also matches p.
      if (el.tagName === 'BLOCKQUOTE' && el.querySelector('p')) continue;
      if (el.tagName === 'LI' && el.querySelector('p')) continue;
      seen.add(el);
      pushBlock(el, textExcludingSkipped(el, skip));
    }
  }

  const leidos = sinTitulosVacios(bloques, (b) => nivel(b.el!));
  if (leidos.length) leidos[0].seccion = true;
  return leidos;
}

/** Leaves out a heading whose section has nothing that is read (a table, a picture): the next one is not under it. `nivel` is 0 for text. */
export function sinTitulosVacios<T>(bloques: readonly T[], nivel: (b: T) => number): T[] {
  return bloques.filter((b, i) => {
    const n = nivel(b);
    if (!n || bloques.length === 1) return true;
    const sigue = bloques.slice(i + 1).find((x) => !nivel(x) || nivel(x) <= n);
    return sigue !== undefined && !nivel(sigue);
  });
}

function textExcludingSkipped(el: HTMLElement, skipSelector: string): string {
  const clone = el.cloneNode(true) as HTMLElement;
  for (const bad of clone.querySelectorAll(skipSelector)) bad.remove();
  return clone.textContent ?? '';
}

export interface Pieza {
  id: string;
  /** The languages its text is in and that can be heard: two when the page shows it with its translation. */
  langs: TtsLang[];
}

/** The languages a piece is read in, one whole text after the other: the visitor's first. */
export function enOrden(langs: readonly TtsLang[], idioma: string): TtsLang[] {
  const suya: TtsLang = idioma === 'cy' ? 'cy' : 'es';
  return [...langs].sort((a, b) => Number(b === suya) - Number(a === suya));
}

/** What a page reads from start to end: a piece in two languages once, in the visitor's. */
export function piezasDePagina(piezas: readonly Pieza[], idioma: string): Pieza[] {
  return piezas.map((p) => ({ id: p.id, langs: enOrden(p.langs, idioma).slice(0, 1) }));
}
