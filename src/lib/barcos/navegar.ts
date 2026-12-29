/** What the voyage map needs in the browser. Apart from `index.ts`, so that the page does not load the data. */

/** The start of a route, up to its point `k`: what is sailed when the ship is there. The route is one curve for each point after the first (`trazo`). */
export const tramo = (d: string, k: number): string => d.split('C').slice(0, k + 1).join('C');
/**
 * The step to show when the list has been scrolled to `leido`. Beside the list the map follows the reader both ways. On a phone the
 * map is above: going back up to it passes every step again, so the ship keeps the furthest one read, or the one chosen by hand
 * until the reader goes past it.
 */
export const pasoLeido = (actual: number, leido: number, alLado: boolean, bajando: boolean): number => (alLado || (bajando && leido > actual) ? leido : actual);
/** Where the ship is at the fraction `k` of the way between two lengths of the route, leaving and arriving gently. */
export const enCamino = (de: number, a: number, k: number): number => de + (a - de) * (k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
