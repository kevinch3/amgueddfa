/** What the voyage map needs in the browser. Apart from `index.ts`, so that the page does not load the data. */

/** The start of a route, up to its point `k`: what is sailed when the ship is there. The route is one curve for each point after the first (`trazo`). */
export const tramo = (d: string, k: number): string => d.split('C').slice(0, k + 1).join('C');
/** Where the ship is at the fraction `k` of the way between two lengths of the route, leaving and arriving gently. */
export const enCamino = (de: number, a: number, k: number): number => de + (a - de) * (k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
