import { describe, expect, it } from 'vitest';
import { inicio, paso } from '../src/lib/volver-arriba';

const PANTALLA = 800;
const andar = (desde: number, ...ys: number[]) => ys.reduce((m, y) => paso(m, y, PANTALLA), inicio(desde));

describe('volver arriba', () => {
  it('stays out of the way while reading down', () => expect(andar(0, 1000, 3000, 9000).visible).toBe(false));
  it('shows when the reader turns back up, also in small steps', () => {
    expect(andar(9000, 8900).visible).toBe(true);
    expect(andar(9000, 8990, 8980, 8970).visible).toBe(true);
  });
  it('does not blink with a small movement', () => {
    expect(andar(9000, 8990).visible).toBe(false);
    expect(andar(9000, 8900, 8920).visible).toBe(true);
  });
  it('goes when the reader reads on', () => expect(andar(9000, 8900, 9000).visible).toBe(false));
  it('never shows near the top', () => expect(andar(1500, 1400).visible).toBe(false));
  it('goes on the way up, before the top', () => expect(andar(9000, 8900, 1500).visible).toBe(false));
});
