/**
 * The two standard states of an edition, in words everywhere the site shows them:
 * whether it took place, and what the archive has. Pure (no data): used at build
 * time and by the live overlay (scripts/states.ts).
 */
import { t } from './i18n';
import type { EditionState } from './types';

/** Did it take place? `sin_confirmar`: nobody has said (a printed programa is not proof). */
export type Hizo = 'si' | 'no' | 'sin_confirmar' | 'futura';
/** What is there? `reservado`: only documents that cannot be shown yet. */
export type Hay = 'programa' | 'material' | 'datos' | 'reservado' | 'nada';

/** `hoy` and `startDate` are ISO days ("2026-12-23"). What somebody said wins over any date. */
export function hizo(status: string | null | undefined, startDate: string | null | undefined, year: number, hoy: string): Hizo {
  if (status === 'held') return 'si';
  if (status === 'not_held') return 'no';
  const future = /^\d{4}-\d\d-\d\d$/.test(startDate ?? '') ? startDate! > hoy : year > Number(hoy.slice(0, 4));
  return future ? 'futura' : 'sin_confirmar';
}

/** What is left when there is nothing to look at: the part live documents never change. */
export function base(o: { reservados: number; datos: number }): Hay {
  return o.reservados > 0 ? 'reservado' : o.datos > 0 ? 'datos' : 'nada';
}

/** `publicos` counts public documents and approved uploads; `datos`, approved facts and memories. */
export function hay(o: { state: EditionState; publicos: number; videos: number; reservados: number; datos: number }): Hay {
  if (o.state === 'full') return 'programa';
  return o.publicos > 0 || o.videos > 0 ? 'material' : base(o);
}

/** "Se hizo · Hay material". */
export function estadoTexto(h: Hizo, m: Hay): string {
  return `${t(`estados.${h}`)} · ${t(`estados.${m}`)}`;
}
