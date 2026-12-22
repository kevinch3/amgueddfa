// Text extraction, normalization, and sentence chunking for local Piper TTS.
// Keeps non-narrative archive cards/badges out of narration and splits long paragraphs
// into short sentences so VITS synthesis stays fast and progressive.
import type { TtsLang } from './tts-voces';

export interface TtsBloque {
  id: string;
  el?: HTMLElement;
  texto: string;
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
    .replace(/\s*&\s*/g, lang === 'cy' ? ' a ' : ' y ');

  if (lang === 'es') {
    s = s
      .replace(/\bpágs?\.\s*/gi, 'página ')
      .replace(/\bnúm\.\s*/gi, 'número ')
      .replace(/\bSres\.\s*/g, 'Señores ')
      .replace(/\bSr\.\s*/g, 'Señor ')
      .replace(/\bSra\.\s*/g, 'Señora ')
      .replace(/\bDr\.\s*/g, 'Doctor ')
      .replace(/\bProf\.\s*/g, 'Profesor ');
  } else {
    s = s
      .replace(/\bBr\.\s*/g, 'Brawd ')
      .replace(/\bParch\.\s*/g, 'Parchedig ');
  }

  return s
    .replace(/\s+/g, ' ')
    .replace(/,\s*,+/g, ',')
    .replace(/^[\s,]+/, '')
    .trim();
}

/**
 * Split a normalized paragraph into chunks of at most `maxChars` characters,
 * preferring sentence endings (. ! ? ; :) and falling back to commas or spaces.
 */
export function dividirEnOraciones(texto: string, maxChars = 200): string[] {
  const clean = texto.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const rawSentences = clean.match(/[^.!?;:]+(?:[.!?;:]+["')\]]*|$)/g) ?? [clean];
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
      let cut = Math.max(slice.lastIndexOf(', '), slice.lastIndexOf('; '), slice.lastIndexOf(': '));
      if (cut < Math.floor(maxChars * 0.35)) cut = slice.lastIndexOf(' ');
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
  maxChars = 200,
): TtsBloque[] {
  const roots = Array.isArray(targets) ? targets : [targets];
  const skip = SKIP_SELECTORS.join(', ');
  const seen = new Set<HTMLElement>();
  const bloques: TtsBloque[] = [];

  const pushBlock = (el: HTMLElement, raw: string) => {
    const texto = normalizarParaTts(raw, lang);
    const oraciones = dividirEnOraciones(texto, maxChars);
    if (!oraciones.length) return;
    bloques.push({ id: `b${bloques.length}`, el, texto, oraciones });
  };

  for (const root of roots) {
    if (root.matches('h1, h2, h3, p, blockquote, li')) {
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

  return bloques;
}

function textExcludingSkipped(el: HTMLElement, skipSelector: string): string {
  const clone = el.cloneNode(true) as HTMLElement;
  for (const bad of clone.querySelectorAll(skipSelector)) bad.remove();
  return clone.textContent ?? '';
}
