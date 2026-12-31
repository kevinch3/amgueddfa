/** What the ships of barcos.json name in other files: the lists of people and the 3D models. The page that uses them checks it at build time. */
import { EN_PLENO, aLaVista, sinPresentar, type Datos } from './index';
import type { Lista } from './listas';
import { contar, sucesos, type Pasajeros } from './pasajeros';

/** The ships with a 3D model and the parts one can look at. Apart from the models, which bring three.js (tests-js/barcos.test.ts holds the two together). */
export const MODELOS: Record<string, string[]> = { mimosa: ['velas', 'bandera', 'botes', 'entrepuente', 'cocina', 'cubierta', 'popa', 'bodega'], vesta: ['casco', 'velas', 'maquinas', 'botes', 'borda', 'timon', 'cubierta', 'bodega'] };

/** The names that do not resolve; empty when all do. */
export function cruzar(d: Datos, gente: Pasajeros, listas: Lista[], modelos = MODELOS): string[] {
  const e: string[] = [];
  for (const b of d.barcos) {
    if (b.modelo && !modelos[b.modelo]) e.push(`${b.id}: el modelo «${b.modelo}» no existe`);
    for (const f of [...(b.barco?.fichas ?? []), ...(b.vida?.fichas ?? [])]) if (f.parte && b.modelo && modelos[b.modelo] && !modelos[b.modelo].includes(f.parte)) e.push(`${b.id}, ${f.id}: el modelo no tiene la parte «${f.parte}»`);
    const lista = b.familias?.lista;
    if (lista && lista !== 'pasajeros' && !listas.some((l) => l.id === lista)) e.push(`${b.id}: la lista «${lista}» no existe`);
    const lugares = (b.murieron?.grupos ?? []).flatMap((g) => g.lugares);
    if (lugares.length && lista !== 'pasajeros') e.push(`${b.id}: agrupa muertes sin una lista de personas`);
    if (lista === 'pasajeros') for (const l of Object.keys(gente.eventos.murio)) if (lugares.filter((x) => x === l).length !== 1) e.push(`${b.id}: los que murieron en «${l}» van en un grupo, y en uno solo`);
    // the births and deaths of the list are read after the chapter's own texts, in sight
    if (lista === 'pasajeros') for (const [cap, tipo] of [['familias', 'nacio'], ['murieron', 'murio']] as const) {
      const gentes = (cap === 'familias' ? [undefined] : (b.murieron?.grupos ?? []).map((g) => g.lugares)).flatMap((ls) => sucesos(gente, tipo, ls));
      const antes = aLaVista(b)[cap], ellos = gentes.filter(({ p }) => gente.eventos[tipo][p[tipo]!.lugar ?? 'sin_lugar']).map(({ p }) => contar(tipo, { ...p[tipo]!, nota: undefined }, gente.eventos));
      for (const x of sinPresentar([...antes, ...ellos])) e.push(`${b.id}, ${cap}: la primera vez a la vista va «${EN_PLENO[x]}»`);
    }
    for (const l of lugares) if (!gente.eventos.murio[l]) e.push(`${b.id}: el lugar «${l}» no existe`);
  }
  return e;
}
