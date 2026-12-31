/**
 * A letter opened from the list by year (`?orden=ano`): its link to «Cartas de la colonia», and the letters before
 * and after it, keep that order. The list is scripts/cartas.ts.
 */
import { conOrden, esPorAno } from '../lib/palabra';

if (esPorAno(location.search)) {
  for (const a of document.querySelectorAll('.np-serie a, .np-pasos a')) a.setAttribute('href', conOrden(a.getAttribute('href')!, true));
}
