/** Loads a place's 3D view on the client (each place is its own chunk, with Three.js shared). */
import type { Construir } from './motor-vista';

export const CARGAR: Record<string, () => Promise<{ default: Construir }>> = {
  'capilla-moriah': () => import('./sitios/capilla-moriah'),
  'capilla-seion-bryn-gwyn': () => import('./sitios/capilla-seion-bryn-gwyn'),
  'capilla-tabernacl': () => import('./sitios/capilla-tabernacl'),
  'capilla-glan-alaw': () => import('./sitios/capilla-glan-alaw'),
  'capilla-bethesda': () => import('./sitios/capilla-bethesda'),
  'capilla-san-david': () => import('./sitios/capilla-san-david'),
  'capilla-carmel': () => import('./sitios/capilla-carmel'),
  'capilla-nazareth': () => import('./sitios/capilla-nazareth'),
  'capilla-bethel-tir-halen': () => import('./sitios/capilla-bethel-tir-halen'),
  'capilla-bryn-crwn': () => import('./sitios/capilla-bryn-crwn'),
  'cementerio-tir-halen': () => import('./sitios/cementerio-tir-halen'),
  'capilla-vieja-gaiman': () => import('./sitios/capilla-vieja-gaiman'),
  'capilla-bethel-trevelin': () => import('./sitios/capilla-bethel-trevelin'),
  'punta-cuevas': () => import('./sitios/punta-cuevas'),
  'primera-casa-gaiman': () => import('./sitios/primera-casa-gaiman'),
  'molino-norias-dolavon': () => import('./sitios/molino-norias-dolavon'),
  'valle-de-los-martires': () => import('./sitios/valle-de-los-martires'),
  'tumba-malacara': () => import('./sitios/tumba-malacara'),
  'molino-nant-fach': () => import('./sitios/molino-nant-fach'),
  'monumento-colonos-galeses': () => import('./sitios/monumento-colonos-galeses'),
  'museo-molino-andes': () => import('./sitios/museo-molino-andes'),
  'museo-regional-gaiman': () => import('./sitios/museo-regional-gaiman'),
  'gorsedd-gaiman': () => import('./sitios/gorsedd-gaiman'),
  'tunel-gaiman': () => import('./sitios/tunel-gaiman'),
};
