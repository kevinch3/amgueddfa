import { describe, expect, it } from 'vitest';
import { festivalSummary, rollOfHonour, type EditionRow } from '../src/lib/festival';
import { absUrl, festivalDescription, festivalJsonLd } from '../src/lib/seo';

const fact = (year: number, field: string, value: string, coleccion = 'chubut') =>
  ({ id: `${year}-${field}`, type: 'fact', coleccion, year, item_id: null, payload: { field, value }, created_at: '', reviewed_at: null, display_name: null }) as any;

const approved = [
  fact(1880, 'ganador_silla', 'Glan Tywi'),
  fact(1896, 'edicion_realizada', 'no'),
  fact(2025, 'start_date', '2025-10-17'), fact(2025, 'venue', 'Salón San David, Trelew'), fact(2025, 'ganador_silla', 'S. B.'), fact(2025, 'ganador_corona', 'A. L.'),
  fact(2026, 'venue', 'Trelew'), fact(2026, 'ganador_corona', 'W. G.'),
  fact(2026, 'ganador_silla', 'Otra', 'trevelin'),
  { ...fact(2026, 'ganador_silla', 'Recuerdo'), type: 'memory' },
];
const editions: EditionRow[] = [
  { coleccion: 'chubut', year: 1876, status: 'held' }, { coleccion: 'chubut', year: 1880, status: 'held' },
  { coleccion: 'chubut', year: 1899, status: 'not_held' }, { coleccion: 'chubut', year: 1900, status: 'unknown' },
  { coleccion: 'chubut', year: 2025, status: 'held' }, { coleccion: 'chubut', year: 2026, status: 'held' },
  { coleccion: 'trevelin', year: 1850, status: 'held' },
];

describe('festival summary', () => {
  it('counts only what is known, for one collection', () => {
    const s = festivalSummary(approved, editions, 'chubut');
    expect(s.first).toBe(1876);
    expect(s.held).toBe(4);
    expect(s.notHeld).toEqual([1896, 1899]);
    expect(s.latest).toEqual({ year: 2026, venue: 'Trelew' });
    expect(s.silla).toEqual({ year: 2025, nombre: 'S. B.' });
    expect(s.corona).toEqual({ year: 2026, nombre: 'W. G.' });
    expect(s.eventYears).toEqual([2025]);
  });

  it('a festival with nothing on record is empty, not guessed', () => {
    expect(festivalSummary(approved, editions, 'mimosa')).toEqual({ first: null, held: 0, notHeld: [], latest: null, silla: null, corona: null, eventYears: [] });
  });

  it('roll of honour: newest first, approved facts only, nothing when winners are not public', () => {
    expect(rollOfHonour(approved, 'chubut', true)).toEqual([
      { year: 2026, corona: 'W. G.' }, { year: 2025, silla: 'S. B.', corona: 'A. L.' }, { year: 1880, silla: 'Glan Tywi' },
    ]);
    expect(rollOfHonour(approved, 'chubut', false)).toEqual([]);
  });
});

describe('festival page for search engines', () => {
  const s = festivalSummary(approved, editions, 'chubut');

  it('festivalJsonLd: the collection of the archive about the festival, pointing at the year pages that are Events', () => {
    const ld = festivalJsonLd({ name: 'Eisteddfod del Chubut', alternateName: 'Eisteddfod y Wladfa', url: absUrl('chubut/'), first: s.first, eventUrls: s.eventYears.map((y) => absUrl(`chubut/${y}/`)) });
    expect(ld).toMatchObject({
      '@type': 'CollectionPage', name: 'Eisteddfod del Chubut', url: 'https://amgueddfa.org/chubut/', temporalCoverage: '1876/..',
      about: { '@type': 'Thing', name: 'Eisteddfod del Chubut', alternateName: 'Eisteddfod y Wladfa' },
      hasPart: [{ '@id': 'https://amgueddfa.org/chubut/2025/#evento' }],
    });
    // Never an Event of its own: the first edition on record is not the festival's start (#16).
    expect(ld).not.toHaveProperty('startDate');
  });

  it('festivalJsonLd: nothing on record, nothing asserted; the same name is not an alternate name', () => {
    const ld = festivalJsonLd({ name: 'Eisteddfod Mimosa', alternateName: 'Eisteddfod Mimosa', url: absUrl('mimosa/'), first: null, eventUrls: [] });
    expect(ld).toMatchObject({ '@type': 'CollectionPage', about: { name: 'Eisteddfod Mimosa' } });
    expect(ld.about).not.toHaveProperty('alternateName');
    expect(ld).not.toHaveProperty('temporalCoverage');
    expect(ld).not.toHaveProperty('hasPart');
  });

  it('festivalDescription: starts with the name and fits a search result', () => {
    const d = festivalDescription('Eisteddfod del Chubut', s, 1200);
    expect(d.startsWith('Eisteddfod del Chubut')).toBe(true);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(festivalDescription('Eisteddfod Mimosa', festivalSummary([], [], 'mimosa'), 0)).toBe('Eisteddfod Mimosa.');
  });
});
