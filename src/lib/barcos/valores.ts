/** The figures the sentences of a ship leave blank, counted from its list of names (`blancosDe` says which). */
import type { Barco } from './index';
import { LISTAS_DIARIOS } from './listas';
import { PASAJEROS, cuentas } from './pasajeros';

export function valores(b: Barco): Record<string, number> {
  const id = b.familias?.lista;
  if (!id) return {};
  if (id === 'pasajeros') return cuentas(PASAJEROS);
  return { nombres: LISTAS_DIARIOS.find((l) => l.id === id)!.grupos.reduce((n, g) => n + g.nombres.length, 0) };
}
