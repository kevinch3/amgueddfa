/** The shape of the water in the 3D views (#463), apart from its drawing so that it can be tested: a sum of long, slow swells. */

/** A swell: where it runs to (x, z), its length and its height from trough to crest, in metres. */
export interface Ola { hacia: [number, number]; largo: number; alto: number }

/** Open sea with a moderate swell, for a ship; and the flatter water of a bay or a river. */
export const ALTA_MAR: Ola[] = [
  { hacia: [-0.82, 0.57], largo: 46, alto: 0.72 }, { hacia: [-0.45, -0.89], largo: 27, alto: 0.34 }, { hacia: [-0.98, 0.2], largo: 13, alto: 0.16 },
];
export const AGUA_MANSA: Ola[] = [{ hacia: [0.9, 0.44], largo: 17, alto: 0.1 }, { hacia: [-0.3, 0.95], largo: 9, alto: 0.05 }];

/** Its wave number and how fast its phase turns: deep water, slowed down so that it is restful to look at. */
export const LENTA = 0.7;
export const numero = (o: Ola): number => (2 * Math.PI) / o.largo;
export const giro = (o: Ola): number => LENTA * Math.sqrt(9.81 * numero(o));

/** Height of the water at a point, `t` seconds in. */
export function alturaDelAgua(olas: Ola[], x: number, z: number, t: number): number {
  return olas.reduce((h, o) => h + (o.alto / 2) * Math.sin(numero(o) * (x * o.hacia[0] + z * o.hacia[1]) - giro(o) * t), 0);
}

/** How a hull of this length and beam rides it: up and down, bow up (radians), and heel to starboard (radians). A hull is slower than the water: `calma` softens it. */
export function mecer(olas: Ola[], eslora: number, manga: number, t: number, calma = 0.55): { alza: number; cabeceo: number; balanceo: number } {
  const h = (x: number, z: number) => alturaDelAgua(olas, x, z, t), a = eslora * 0.36, b = manga * 0.5;
  const proa = h(a, 0), popa = h(-a, 0), medio = h(0, 0), estribor = h(0, b), babor = h(0, -b);
  return { alza: (calma * (proa + popa + medio)) / 3, cabeceo: calma * Math.atan2(proa - popa, 2 * a), balanceo: calma * Math.atan2(babor - estribor, 2 * b) };
}
