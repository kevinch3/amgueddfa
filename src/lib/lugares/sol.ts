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

/**
 * The sun a place takes when it asks for none: an early summer day, at the hour between half past seven and half past five
 * when it best lights what the opening view looks at, a little from one side so that the walls keep their relief. `hacia` is
 * the direction (azimuth) in which that front looks: one to the south only ever gets the low sun of the morning or evening.
 */
export function solDeFrente(hacia: number, dia = 330): Sol {
  let mejor: Sol = solEn(dia, 9.5), falta = Infinity;
  for (let h = 7.5; h <= 17.5; h += 0.25) {
    const s = solEn(dia, h), d = Math.abs(((s.azimut - hacia + 540) % 360) - 180), f = Math.abs(d - 38) + (h < 9 || h > 16 ? 4 : 0);
    if (f < falta) { falta = f; mejor = s; }
  }
  return mejor;
}

/** The azimuth of a direction given in a scene's frame: the inverse of `haciaElSol` on the ground. */
export function azimutDe(x: number, z: number, eje = 0): number {
  const e = eje * RAD, E = x * Math.cos(e) + z * Math.sin(e), N = x * Math.sin(e) - z * Math.cos(e);
  return ((Math.atan2(E, N) / RAD) + 360) % 360;
}

/**
 * The unit direction towards the sun, in the local frame of a scene whose x axis is turned `eje` degrees
 * counter-clockwise from East (the same `eje` as `marco` in geo.ts): x, y up, z.
 */
export function haciaElSol({ azimut, altura }: Sol, eje = 0): [number, number, number] {
  const a = azimut * RAD, h = altura * RAD, e = eje * RAD, E = Math.sin(a) * Math.cos(h), N = Math.cos(a) * Math.cos(h);
  return [E * Math.cos(e) + N * Math.sin(e), Math.sin(h), E * Math.sin(e) - N * Math.cos(e)];
}
