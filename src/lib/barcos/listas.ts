/** Names from two newspaper lists of later passengers, as printed: src/data/barcos-listas.json. */
import datos from '../../data/barcos-listas.json';
import type { Fuente } from './index';

/** People printed together under one surname; that does not say they were a family. `lugar`: their address when they left. */
export interface Grupo { apellido: string; lugar?: string; nombres: string[] }
export interface Lista { id: string; titulo: string; parrafos: string[]; fuentes: Fuente[]; nota: string; grupos: Grupo[] }

export const LISTAS_DIARIOS = datos.listas as Lista[];

/** The problems in the data; empty when it is valid. */
export function validarListas(ls: Lista[]): string[] {
  const e: string[] = [];
  if (new Set(ls.map((l) => l.id)).size !== ls.length) e.push('listas: id repetido');
  for (const l of ls) {
    if (!l.titulo || !l.parrafos.length) e.push(`${l.id}: sin texto`);
    if (!l.fuentes.length || l.fuentes.some((f) => !f.texto?.trim() || !/^(https:\/\/|\/prensa\/)/.test(f.url ?? ''))) e.push(`${l.id}: fuente inválida`);
    if (!l.grupos.length || l.grupos.some((g) => !g.apellido || !g.nombres.length || g.nombres.some((n) => !n.trim()))) e.push(`${l.id}: grupo incompleto`);
  }
  return e;
}
