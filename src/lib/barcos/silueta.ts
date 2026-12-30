/** A ship as a drawing in metres: all share the 160 m frame, so they compare. A ship without known sizes is a dashed outline. Used by the pages and by scripts/barcos_captura.mjs. */
import type { Barco, Dibujo } from './index';

const T = '#22282b', SIN_MEDIDAS: Partial<Record<Dibujo, number>> = { goleta: 34, vapor: 90 };
/** The width that frames one ship by herself. */
export const marcoDe = (b: Pick<Barco, 'largo' | 'dibujo'>): number => (b.largo ?? (b.dibujo === 'vapor' ? 90 : 48)) * 1.08;
const VELAS = [[0.08, 0.35, 0.17], [0.37, 0.61, 0.15], [0.63, 0.79, 0.11], [0.81, 0.92, 0.07]];
const MASTILES: Partial<Record<Dibujo, number[][]>> = { velero: [[0.2, 26.4], [0.47, 33], [0.77, 30.4]], goleta: [[0.33, 21], [0.68, 21]] };
const VAPORES: Partial<Record<Dibujo, { y: number; casas: number[][]; palos: number[]; t: number; ch: number; hh: number; ah: number }>> = {
  vesta: { y: 32, casas: [[0.4, 0.58, 2.4, 0], [0.88, 0.97, 1.4, 1]], palos: [0.2, 0.78], t: 9, ch: 0.5, hh: 10, ah: 3.6 },
  vapor: { y: 32, casas: [[0.4, 0.58, 2.4, 0]], palos: [0.2, 0.78], t: 9, ch: 0.5, hh: 10, ah: 3.6 },
  orita: { y: 30.5, casas: [[0.27, 0.68, 2.7, 0], [0.31, 0.62, 2.5, 2.7], [0.53, 0.6, 2.2, 5.2]], palos: [0.2, 0.8], t: 3, ch: 0.44, hh: 19, ah: 5 },
};

/** The SVG, or '' for a ship nobody described. `ancho`: the width of the frame, 156 m when ships are to be compared. */
export function silueta(b: Pick<Barco, 'nombre' | 'largo' | 'dibujo'>, ancho = 156): string {
  if (!b.dibujo) return '';
  const L = b.largo ?? SIN_MEDIDAS[b.dibujo] ?? 34, v = VAPORES[b.dibujo], corte = b.largo ? '' : ' stroke-dasharray="1 .8"', p: string[] = [];
  if (v) {
    const casco = b.largo ? `fill="${T}"` : `fill="none" stroke="${T}" stroke-width=".4"${corte}`;
    p.push(`<path ${casco} d="M3 39Q0 36 0 ${v.y + 1}L${L * 0.12} ${v.y + 0.6}H${L * 0.86}L${L} ${v.y - 0.8}L${L - 1.5} 39Z"/>`);
    for (const [a, z, h, k] of v.casas) {
      p.push(`<rect x="${a * L}" y="${v.y + 0.8 - h - k}" width="${(z - a) * L}" height="${h}" fill="${b.largo ? '#fdfcf8' : 'none'}" stroke="${T}" stroke-width=".3"${corte}/>`);
      if (b.largo) for (let i = 0; i < Math.floor(((z - a) * L) / 3.2); i++) p.push(`<rect x="${a * L + 1 + i * 3.2}" y="${v.y + 1.5 - h - k}" width="1.1" height=".9" fill="${T}"/>`);
    }
    for (const m of v.palos) p.push(`<path stroke="${T}" stroke-width=".4" fill="none"${corte} d="M${m * L} ${v.y + 1}L${m * L - 1} ${v.t}M${m * L - 1} ${v.t + 1}L${m * L - L * 0.13} ${v.y + 0.8}M${m * L - 1} ${v.t + 1}L${m * L + L * 0.12} ${v.y + 0.5}"/>`);
    p.push(`<path ${b.largo ? 'fill="#3a3a38"' : casco} d="M${v.ch * L} ${v.y}l-.8 ${-v.hh}h${v.ah}l.8 ${v.hh}z"/>`);
  } else {
    p.push(`<path fill="${corte ? 'none' : T}" stroke="${T}" stroke-width=".35"${corte} d="M2 37.4Q1 34.8 0 34.6L${L} 33.6Q${L - 2} 36 ${L - 4} 39H4Z"/>`);
    p.push(`<path fill="none" stroke="${T}" stroke-width=".35"${corte} d="M${L - 1} 33.8l${L * 0.2} -3.4"/>`);
    for (const [m, h] of MASTILES[b.dibujo]!) {
      p.push(`<path stroke="${T}" stroke-width=".4" d="M${m * L} 35V${35 - h}"/>`);
      if (b.dibujo === 'goleta') p.push(`<path fill="none" stroke="${T}" stroke-width=".3"${corte} d="M${m * L - 0.4} 33V${35 - h * 0.75}L${m * L - L * 0.26} ${35 - h * 0.95}V33Z"/>`);
      else for (const [a, z, w] of VELAS) p.push(`<path fill="#fdfcf8" stroke="${T}" stroke-width=".25" d="M${(m - w) * L} ${35 - h * a}Q${(m - w * 0.8) * L} ${35 - (h * (a + z)) / 2} ${(m - w * 0.8) * L} ${35 - h * z}H${(m + w * 0.8) * L}Q${(m + w * 1.05) * L} ${35 - (h * (a + z)) / 2} ${(m + w) * L} ${35 - h * a}Z"/>`);
    }
  }
  p.push(`<path d="M0 39.2H${ancho}" stroke="#7ea3a5" stroke-width=".7"/>`);
  return `<svg class="silueta" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} 40" role="img" aria-label="Silueta del ${b.nombre}${b.largo ? `, ${Math.round(b.largo)} metros` : ', sin medidas'}">${p.join('')}</svg>`;
}
