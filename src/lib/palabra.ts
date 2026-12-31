/**
 * The word searched, in the address (`?q=`): /buscar/, a paper's own search and the press article a result opens
 * (scripts/marcas.ts) write and read it the same way, before the anchor and beside `?l=`.
 */
export const PALABRA = 'q';

/** The address with one parameter set, or without it when its value is blank; the others and the anchor stay. */
export function conParametro(href: string, nombre: string, valor: string): string {
  const [, path, query = '', ancla = ''] = /^([^?#]*)(?:\?([^#]*))?(#.*)?$/s.exec(href)!;
  const p = new URLSearchParams(query);
  if (valor.trim()) p.set(nombre, valor.trim());
  else p.delete(nombre);
  const q = p.toString();
  return `${path}${q ? `?${q}` : ''}${ancla}`;
}

/** The address with that word, or without any when it is blank. */
export const conPalabra = (href: string, palabra: string): string => conParametro(href, PALABRA, palabra);

/** The order of «Cartas de la colonia» (`?orden=ano`), kept from the list to a letter and back. */
export const ORDEN = 'orden';
/** The address with the letters by year, or without an order: by person, as the page comes. */
export const conOrden = (href: string, porAno: boolean): string => conParametro(href, ORDEN, porAno ? 'ano' : '');
/** Whether an address's query (`location.search`) asks for the letters by year. */
export const esPorAno = (search: string): boolean => new URLSearchParams(search).get(ORDEN) === 'ano';

/** The word an address's query (`location.search`) carries, '' when none. */
export const palabraDe = (search: string): string => (new URLSearchParams(search).get(PALABRA) ?? '').trim();

/** Writes the word in the address bar, in place: typing adds nothing to the history. */
export function escribirPalabra(palabra: string): void {
  if (palabraDe(location.search) === palabra.trim()) return;
  history.replaceState(history.state, '', conPalabra(`${location.pathname}${location.search}${location.hash}`, palabra));
}
