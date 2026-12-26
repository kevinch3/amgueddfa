import { describe, expect, it } from 'vitest';
import { LISTAS_DIARIOS, validarListas, type Lista } from '../src/lib/barcos/listas';

const lista = (over: Partial<Lista> = {}): Lista => ({ id: 'a', titulo: 'A', parrafos: ['x'], nota: '', fuentes: [{ texto: 'x', url: 'https://x.org/' }], grupos: [{ apellido: 'Jones', nombres: ['Ann'] }], ...over });

it('barcos-listas.json is valid', () => expect(validarListas(LISTAS_DIARIOS)).toEqual([]));

describe('validarListas', () => {
  it('names each problem', () => {
    expect(validarListas([lista()])).toEqual([]);
    expect(validarListas([lista(), lista()])).toEqual(['listas: id repetido']);
    expect(validarListas([lista({ parrafos: [] })])).toEqual(['a: sin texto']);
    expect(validarListas([lista({ fuentes: [] })])).toEqual(['a: fuente inválida']);
    expect(validarListas([lista({ grupos: [{ apellido: 'Jones', nombres: [] }] })])).toEqual(['a: grupo incompleto']);
  });
});
