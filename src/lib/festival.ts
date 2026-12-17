/**
 * What the archive knows about one festival as a whole, for its page: a summary
 * («En números») and the chair and crown roll of honour. Pure: built from the
 * approved facts and the editions table, never from anything unreviewed.
 */
import type { Contribution } from './contrib';
import { editionFacts, isEventEdition, type EditionFacts } from './seo';

export type EditionRow = { coleccion: string; year: number; status: 'held' | 'not_held' | 'unknown' };

export interface FestivalSummary {
  /** Earliest edition the archive knows took place. */
  first: number | null;
  /** Editions known to have taken place. */
  held: number;
  /** Years the archive knows had no edition, oldest first. */
  notHeld: number[];
  /** The most recent edition known to have taken place, with what is approved about it. */
  latest: { year: number; startDate?: string; endDate?: string; venue?: string } | null;
  /** The most recent chair and crown winners on record. */
  silla: { year: number; nombre: string } | null;
  corona: { year: number; nombre: string } | null;
  /** Years whose page is a schema.org Event (date and place approved). */
  eventYears: number[];
}

export interface HonourRow {
  year: number;
  silla?: string;
  corona?: string;
}

/** Every year the archive has an approved fact or an editions row for, with its facts, oldest first. */
function byYear(approved: Contribution[], editions: EditionRow[], slug: string): { year: number; f: EditionFacts }[] {
  const mine = approved.filter((c) => c.coleccion === slug && c.type === 'fact' && c.year !== null);
  const status = new Map(editions.filter((e) => e.coleccion === slug).map((e) => [Number(e.year), e.status]));
  const years = new Set<number>([...mine.map((c) => Number(c.year)), ...status.keys()]);
  return [...years].sort((a, b) => a - b).map((year) => ({ year, f: editionFacts(mine, slug, year, status.get(year) ?? null) }));
}

export function festivalSummary(approved: Contribution[], editions: EditionRow[], slug: string): FestivalSummary {
  const rows = byYear(approved, editions, slug);
  const held = rows.filter((r) => r.f.held === true);
  const last = held.at(-1);
  const lastWith = (k: 'silla' | 'corona') => {
    const r = rows.filter((x) => x.f[k]).at(-1);
    return r ? { year: r.year, nombre: r.f[k]! } : null;
  };
  return {
    first: held[0]?.year ?? null,
    held: held.length,
    notHeld: rows.filter((r) => r.f.held === false).map((r) => r.year),
    latest: last ? { year: last.year, ...(last.f.startDate ? { startDate: last.f.startDate } : {}), ...(last.f.endDate ? { endDate: last.f.endDate } : {}), ...(last.f.venue ? { venue: last.f.venue } : {}) } : null,
    silla: lastWith('silla'),
    corona: lastWith('corona'),
    eventYears: rows.filter((r) => isEventEdition(r.f)).map((r) => r.year),
  };
}

/**
 * Chair and crown winners by year, newest first: only approved facts (each has its
 * fuente on the year's page). Empty when the collection's winners are not public (#29).
 */
export function rollOfHonour(approved: Contribution[], slug: string, winnersPublic: boolean): HonourRow[] {
  if (!winnersPublic) return [];
  return byYear(approved, [], slug)
    .filter((r) => r.f.silla || r.f.corona)
    .map((r) => ({ year: r.year, ...(r.f.silla ? { silla: r.f.silla } : {}), ...(r.f.corona ? { corona: r.f.corona } : {}) }))
    .reverse();
}
