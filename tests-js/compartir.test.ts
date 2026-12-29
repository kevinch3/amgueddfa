import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TARJETAS, tarjetaDe } from '../src/lib/compartir';

describe('the picture a page is shared with when it has none', () => {
  it('is its section\'s, and the museum\'s for the rest', () => {
    const casos: [string, string][] = [
      ['/', 'museo'], ['/contacto/', 'museo'], ['/fuente/abc/', 'museo'],
      ['/eisteddfod/', 'eisteddfod'], ['/eisteddfod/ranking/', 'eisteddfod'], ['/eisteddfod/chubut/1865/', 'eisteddfod'],
      ['/prensa/', 'prensa'], ['/prensa/y-drafod/1913/', 'prensa'], ['/prensa/cartas/', 'cartas'], ['/prensa/colonia-1882/', 'colonia-1882'],
      ['/lugares/', 'lugares'],
    ];
    for (const [ruta, tarjeta] of casos) expect(tarjetaDe(ruta), ruta).toBe(tarjeta);
    expect(tarjetaDe('/eisteddfod/item/abc/', true)).toBe('prensa');
  });

  it('every card is drawn', () => {
    for (const c of TARJETAS) expect(existsSync(join(__dirname, '..', 'public', 'compartir', `${c}.jpg`)), c).toBe(true);
  });
});
