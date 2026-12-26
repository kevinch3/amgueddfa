import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PASAJEROS, diferencia, validarPasajeros, type Pasajeros, type Persona } from '../src/lib/barcos/pasajeros';
import { coincide } from '../src/lib/barcos/pasajeros-buscar';

const f = { texto: 'x', url: 'https://x.org/' };
const persona = (over: Partial<Persona> = {}): Persona => ({ nombre: 'Ann', listas: ['1894', '1914', '1999'], ...over });
const datos = (...personas: Persona[]): Pasajeros => ({ listas: [f, f, f], foto: { nombres: ['A', 'B'], fuente: f }, vivos: f, familias: [{ apellido: 'Jones', lugar: 'Bala', personas }], esperaban: [] });

describe('barcos-pasajeros.json', () => {
  it('is valid', () => expect(validarPasajeros(PASAJEROS)).toEqual([]));

  it('links only to press articles that we have', () => {
    const fuentes = [...PASAJEROS.listas, PASAJEROS.vivos, ...(PASAJEROS.foto.nota?.fuentes ?? []), ...PASAJEROS.familias.flatMap((x) => x.personas).concat(PASAJEROS.esperaban).flatMap((p) => p.fuentes ?? [])];
    for (const u of new Set(fuentes.map((x) => x.url).filter((x) => x.startsWith('/prensa/')))) {
      const [, , col, num, ancla] = u.split('/'), file = join(__dirname, '..', 'src/data/prensa', col, num.slice(0, 4), `${num}.md`);
      expect(existsSync(file), u).toBe(true);
      expect(readFileSync(file, 'utf8'), u).toContain(`{${ancla}}`);
    }
  });
});

describe('validarPasajeros', () => {
  it('names each problem', () => {
    expect(validarPasajeros(datos(persona()))).toEqual([]);
    expect(validarPasajeros(datos(persona({ vida: 'algo' })))).toEqual(['Ann: lo que se cuenta va con su fuente']);
    expect(validarPasajeros(datos(persona({ listas: [] })))).toEqual(['Ann: ninguna lista lo nombra']);
    expect(validarPasajeros(datos(persona({ listas: ['1900'] })))).toEqual(['Ann: lista desconocida']);
    expect(validarPasajeros(datos(persona({ foto: 1 }), persona({ foto: 1 }), persona({ foto: 3 })))).toEqual(['Ann: número de foto inválido', 'Ann: número de foto inválido']);
    const conNota = (fuentes: typeof f[]) => { const d = datos(persona()); return { ...d, foto: { ...d.foto, nota: { texto: 'algo', fuentes } } }; };
    expect(validarPasajeros(conNota([f]))).toEqual([]);
    expect(validarPasajeros(conNota([]))).toEqual(['foto: la nota va con su fuente']);
    expect(validarPasajeros(datos())).toEqual(['Jones: familia incompleta']);
  });
});

describe('diferencia', () => {
  it('says which list leaves a person out', () => {
    expect(diferencia(persona())).toBe('');
    expect(diferencia(persona({ listas: [] }))).toBe('');
    expect(diferencia(persona({ listas: ['1894', '1999'] }))).toBe('No está en la lista de 1914.');
    expect(diferencia(persona({ listas: ['1914'] }))).toBe('Solo está en la lista de 1914.');
  });
});

describe('coincide', () => {
  it('matches the start of each word, in any order, without accents', () => {
    expect(coincide('Hugh Hughes Cadfan', 'cad hugh')).toBe(true);
    expect(coincide('Richard Jones, Glyn Du', 'JONÉS ric')).toBe(true);
    expect(coincide('Thomas Harris', 'arris')).toBe(false);
    expect(coincide('Ann', '')).toBe(true);
  });
});
