/**
 * What a social network post says (#458): the sentence that supports the fact, copied word for word with its author
 * and day. A picture of the post would also show photos held back and other people's comments, so there is none.
 * Keyed by the address the facts cite.
 */
import raw from '../data/fuentes-frases.json';

export interface Frase {
  autor: string;
  /** The day it was posted (ISO). */
  fecha: string;
  lang: 'es' | 'cy';
  texto: string;
  /** Said in a comment, not in the post. */
  comentario?: true;
}

export const FRASES = raw as Record<string, Frase[]>;
export const frasesDe = (url: string | null): Frase[] => (url && FRASES[url]) || [];
