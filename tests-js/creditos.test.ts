import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aportantes, MODELO_RECONSTRUCCION } from '../src/lib/creditos';

describe('credits page', () => {
  it('names the model the reconstruction really uses (scripts/reconstruct/model.py)', () => {
    const py = readFileSync(join(__dirname, '..', 'scripts', 'reconstruct', 'model.py'), 'utf-8');
    expect(/^MODEL = "([^"]+)"/m.exec(py)?.[1]).toBe(MODELO_RECONSTRUCCION);
  });

  it('lists who contributed, most first then by name, skipping rows without a name', () => {
    const rows = [{ display_name: 'Nain Jones' }, { display_name: 'Ana' }, { display_name: ' Nain Jones ' }, { display_name: 'Zoe' }, { display_name: null }, { display_name: '  ' }, {}];
    expect(aportantes(rows)).toEqual([{ nombre: 'Nain Jones', n: 2 }, { nombre: 'Ana', n: 1 }, { nombre: 'Zoe', n: 1 }]);
    expect(aportantes([])).toEqual([]);
  });
});
