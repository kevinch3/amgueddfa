import { describe, expect, it } from 'vitest';
import { estadoTexto, hay, hizo } from '../src/lib/estado';

const HOY = '2026-12-23';
const nada = { state: 'none' as const, publicos: 0, videos: 0, reservados: 0, datos: 0 };

describe('did it take place?', () => {
  it('says what somebody said, whatever the date', () => {
    expect(hizo('held', null, 1985, HOY)).toBe('si');
    expect(hizo('held', '2027-05-07', 2027, HOY)).toBe('si');
    expect(hizo('not_held', null, 1896, HOY)).toBe('no');
  });
  it('is unconfirmed when nobody has said, even with a date', () => {
    expect(hizo('unknown', null, 1985, HOY)).toBe('sin_confirmar');
    expect(hizo(null, '1985-08-24', 1985, HOY)).toBe('sin_confirmar');
    expect(hizo(null, '2026-12-23', 2026, HOY)).toBe('sin_confirmar');
  });
  it('is still to come by its date, else by its year', () => {
    expect(hizo(null, '2027-05-07', 2027, HOY)).toBe('futura');
    expect(hizo(null, '2026-12-30', 2026, HOY)).toBe('futura');
    expect(hizo(null, null, 2027, HOY)).toBe('futura');
    expect(hizo(null, '2027-05-07', 2027, '2027-06-01')).toBe('sin_confirmar');
    expect(hizo(null, 'mayo', 2026, HOY)).toBe('sin_confirmar');
  });
});

describe('what is there?', () => {
  it('goes from the complete programa down to nothing', () => {
    expect(hay({ ...nada, state: 'full', publicos: 3 })).toBe('programa');
    expect(hay({ ...nada, state: 'some', publicos: 1 })).toBe('material');
    expect(hay({ ...nada, videos: 47 })).toBe('material');
    expect(hay({ ...nada, state: 'some', reservados: 2, datos: 1 })).toBe('reservado');
    expect(hay({ ...nada, datos: 1 })).toBe('datos');
    expect(hay(nada)).toBe('nada');
  });
  it('reads as words', () => {
    expect(estadoTexto('si', 'material')).toBe('Se hizo · Hay material');
    expect(estadoTexto('sin_confirmar', 'programa')).toBe('Falta confirmar si se hizo · Programa completo');
  });
});

describe('the live label', () => {
  it('is written from the marks on the node, so a change to one half keeps the other', async () => {
    const { etiqueta } = await import('../src/scripts/states');
    expect(etiqueta({ hizo: 'sin_confirmar', state: 'some', base: 'datos' })).toBe('Falta confirmar si se hizo · Hay material');
    expect(etiqueta({ hizo: 'si', state: 'none', base: 'datos' })).toBe('Se hizo · Solo datos');
    expect(etiqueta({ hizo: 'no', state: 'full' })).toBe('No se hizo · Programa completo');
    expect(etiqueta({})).toBe('Falta confirmar si se hizo · Nada todavía');
  });
});
