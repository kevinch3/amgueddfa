/**
 * What an entry of the press is called: an issue («número») of a paper, or a clipping («recorte») in a collection
 * cut from many papers (`cabecera_por_numero`). The words of the second are in `prensa.recortes` of src/i18n, under
 * the same names as the first's.
 */
import { t } from './i18n';

/** The key of a label that names the entry: `prensa.numero_anterior`, or `prensa.recortes.numero_anterior`. */
export const claveDe = (recortes: boolean | undefined, clave: string): string => `prensa.${recortes ? 'recortes.' : ''}${clave}`;

/** "3 números", "1 recorte". */
export const cuantosNumeros = (recortes: boolean | undefined, n: number): string => t(claveDe(recortes, n === 1 ? 'un_numero' : 'n_numeros'), { n });
