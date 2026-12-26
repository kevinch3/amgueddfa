// The two small icons a page may repeat beside every text: "Copiar enlace" and "Escuchar". A press issue
// has them on each of its articles (over a hundred), so it draws them once (`hojaDeIconos`) and points to them.

const DIBUJOS = {
  copiar: {
    trazo: 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"',
    dibujo: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  },
  escuchar: { trazo: 'viewBox="0 0 24 24" fill="currentColor"', dibujo: '<path d="M8 5v14l11-7z"/>' },
} as const;

export type Icono = keyof typeof DIBUJOS;

/** The icon, 16 px; `comun` points to the page's own sheet instead of drawing it again. */
export function iconoHtml(icono: Icono, comun = false): string {
  const { trazo, dibujo } = DIBUJOS[icono];
  return comun
    ? `<svg aria-hidden="true" width="16" height="16"><use href="#ico-${icono}"/></svg>`
    : `<svg aria-hidden="true" width="16" height="16" ${trazo}>${dibujo}</svg>`;
}

/** The drawings the `comun` icons point to: once per page, taking no room. */
export function hojaDeIconos(): string {
  const symbols = Object.entries(DIBUJOS).map(([id, { trazo, dibujo }]) => `<symbol id="ico-${id}" ${trazo}>${dibujo}</symbol>`);
  return `<svg aria-hidden="true" width="0" height="0" style="position:absolute">${symbols.join('')}</svg>`;
}
