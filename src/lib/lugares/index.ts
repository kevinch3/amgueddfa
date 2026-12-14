/**
 * The places with a Lugares view. Unlisted for now: the pages are noindex, outside the sitemap,
 * llms.txt, site search and the navigation, and are shared by link until real data arrives
 * (docs/decisiones.md, 2026-12-14).
 */
export interface Lugar {
  slug: string;
  nombre: string;
  /** Town or rural area, for the breadcrumb and the hub. */
  donde: string;
  /** One line for the hub card. */
  resumen: string;
}

export const LUGARES: Lugar[] = [
  {
    slug: 'capilla-moriah',
    nombre: 'Capilla Moriah',
    donde: 'Trelew',
    resumen: 'Capilla galesa de 1880 y el cementerio donde descansan colonos llegados en el Mimosa.',
  },
  {
    slug: 'cementerio-tir-halen',
    nombre: 'Cementerio de Tir Halen',
    donde: '28 de Julio',
    resumen: 'El cementerio de Veintiocho de Julio, en el extremo oeste del valle; la capilla más cercana es Bethel.',
  },
];
