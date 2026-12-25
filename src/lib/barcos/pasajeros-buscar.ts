/** How the passengers page searches a name. Apart from `pasajeros.ts`, so that the browser does not load the data. */
/** Lower case, without accents: how names are compared. */
export const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Whether every word of the search starts a word of the text. */
export function coincide(texto: string, busca: string): boolean {
  const palabras = plano(texto).split(/[^a-z0-9]+/);
  return plano(busca).split(/[^a-z0-9]+/).filter(Boolean).every((b) => palabras.some((p) => p.startsWith(b)));
}
