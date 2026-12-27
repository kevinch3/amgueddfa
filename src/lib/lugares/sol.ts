/**
 * The sun of a 3D scene (#463): a setting of the scene, not (yet) a control for the visitor. It says where the light
 * comes from, and so where the shadows fall: in Chubut the midday sun stands to the north, and shadows point south.
 * Pure, so it can be tested; the scenes turn it into the direction of their light.
 */

/** Degrees clockwise from North, and degrees above the horizon. */
export interface Sol { azimut: number; altura: number }

const RAD = Math.PI / 180;

/**
 * Where the sun is on a day of the year (1–365) at an hour of solar time (12 = highest), at a latitude (Trelew, −43.3°).
 * The usual textbook formula: good to about a degree, plenty for a drawing.
 */
export function solEn(dia: number, hora: number, latitud = -43.3): Sol {
  const dec = -23.44 * RAD * Math.cos((2 * Math.PI * (dia + 10)) / 365), h = (hora - 12) * 15 * RAD, l = latitud * RAD;
  const alto = Math.asin(Math.sin(l) * Math.sin(dec) + Math.cos(l) * Math.cos(dec) * Math.cos(h));
  const este = -Math.cos(dec) * Math.sin(h), norte = Math.cos(l) * Math.sin(dec) - Math.sin(l) * Math.cos(dec) * Math.cos(h);
  return { azimut: ((Math.atan2(este, norte) / RAD) + 360) % 360, altura: alto / RAD };
}

/** A sun every place can take when nothing asks for another: mid-morning, early in the summer. */
export const SOL: Sol = solEn(330, 9.5);

/**
 * The unit direction towards the sun, in the local frame of a scene whose x axis is turned `eje` degrees
 * counter-clockwise from East (the same `eje` as `marco` in geo.ts): x, y up, z.
 */
export function haciaElSol({ azimut, altura }: Sol, eje = 0): [number, number, number] {
  const a = azimut * RAD, h = altura * RAD, e = eje * RAD, E = Math.sin(a) * Math.cos(h), N = Math.cos(a) * Math.cos(h);
  return [E * Math.cos(e) + N * Math.sin(e), Math.sin(h), E * Math.sin(e) - N * Math.cos(e)];
}
