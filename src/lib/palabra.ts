/**
 * The word searched, in the address (`?q=`): /buscar/, a paper's own search and the press article a result opens
 * (scripts/marcas.ts) write and read it the same way, before the anchor and beside `?l=`.
 */
export const PALABRA = 'q';

/** The address with that word, or without any when it is blank; its other parameters and its anchor stay. */
export function conPalabra(href: string, palabra: string): string {
  const [, path, query = '', ancla = ''] = /^([^?#]*)(?:\?([^#]*))?(#.*)?$/s.exec(href)!;
  const p = new URLSearchParams(query);
  if (palabra.trim()) p.set(PALABRA, palabra.trim());
  else p.delete(PALABRA);
  const q = p.toString();
  return `${path}${q ? `?${q}` : ''}${ancla}`;
}

/** The word an address's query (`location.search`) carries, '' when none. */
export const palabraDe = (search: string): string => (new URLSearchParams(search).get(PALABRA) ?? '').trim();

/** Writes the word in the address bar, in place: typing adds nothing to the history. */
export function escribirPalabra(palabra: string): void {
  if (palabraDe(location.search) === palabra.trim()) return;
  history.replaceState(history.state, '', conPalabra(`${location.pathname}${location.search}${location.hash}`, palabra));
}
