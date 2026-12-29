/** The data of Barcos, checked: a page that uses it does not build with a mistake in it. */
import { cruzar } from './cruces';
import { BARCOS, validar } from './index';
import { LISTAS_DIARIOS, validarListas } from './listas';
import { PASAJEROS, validarPasajeros } from './pasajeros';

export function comprobar(): void {
  for (const [archivo, errores] of [['barcos.json', [...validar(BARCOS), ...cruzar(BARCOS, PASAJEROS, LISTAS_DIARIOS)]], ['barcos-pasajeros.json', validarPasajeros(PASAJEROS)], ['barcos-listas.json', validarListas(LISTAS_DIARIOS)]] as const)
    if (errores.length) throw new Error(`src/data/${archivo}:\n${errores.join('\n')}`);
}
