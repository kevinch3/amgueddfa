/**
 * The picture a page is shared with when it gives none of its own, so no page goes out without one
 * (docs/reglas.md; layouts/Base.astro). Drawn by scripts/compartir.mjs, 1200 × 630, without words to translate.
 */
export const TARJETAS = ['museo', 'eisteddfod', 'prensa', 'cartas', 'colonia-1882', 'lugares'] as const;
export type Tarjeta = (typeof TARJETAS)[number];

/** `ruta`: the page's Spanish path, "/prensa/cartas/"; `prensa`: it belongs to a press collection, wherever it lives. */
export function tarjetaDe(ruta: string, prensa = false): Tarjeta {
  const [seccion, pagina] = ruta.replace(/^\/+/, '').split('/');
  if (seccion === 'prensa') return pagina === 'cartas' || pagina === 'colonia-1882' ? pagina : 'prensa';
  if (prensa) return 'prensa';
  return seccion === 'eisteddfod' || seccion === 'lugares' ? seccion : 'museo';
}
