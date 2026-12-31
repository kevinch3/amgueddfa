/** When "Volver arriba" shows: past two screens, once the reader turns back up; it goes as soon as they read on. */
export interface Marcha { y: number; tramo: number; visible: boolean }

/** Pixels in one direction before it changes, so a trembling finger does not make it blink. */
const SUBE = 24;
const BAJA = 48;

export const inicio = (y: number): Marcha => ({ y, tramo: 0, visible: false });

export function paso(m: Marcha, y: number, pantalla: number): Marcha {
  const d = y - m.y;
  const tramo = d * m.tramo > 0 ? m.tramo + d : d || m.tramo;
  const visible = y < pantalla * 2 ? false : tramo <= -SUBE ? true : tramo >= BAJA ? false : m.visible;
  return { y, tramo, visible };
}
