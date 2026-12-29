import { describe, expect, it } from 'vitest';
import { bloques, cruces, enlaces, numeroDe, sinFuentes, validar, type Datos, type Linea, type Mapa } from '../src/lib/plebiscito';
import { dibujar } from '../src/lib/plebiscito/dibujo';

const F = [{ texto: 'Una fuente', url: 'https://x.org/' }];
const CUERPO = `Apertura.

[[antes-despues]]

## Los pasos

[[mapa]]

## La ley

Decía «una cosa».

Fuentes: [Un diario](/prensa/recortes/1902-01-01/) · [Un libro](https://x.org/libro)

## Quiénes

[[personas]]

## La prensa

[[prensa]]

## Lo que falta

[[falta]]

[Escribinos](/contacto/).
`;
const datos = (x: Partial<Datos> = {}): Datos => ({
  pasos: [{ id: 'laudo', boton: '1902', cuando: '1902', titulo: 'T', texto: 'x', capas: ['laudo', 'valle'], fuentes: F }],
  personas: { grupos: [], fuentes: F },
  prensa: [{ pais: 'Gales', notas: [], falta: 'Todavía nada.' }],
  falta: [], citas: [{ texto: 'una cosa', numero: 'recortes/1902-01-01' }], ...x,
});
const linea = (x: Partial<Linea> = {}): Linea => ({
  nombre: 'L', origen_del_trazo: 'Un mapa.', trazo: [[-72, -41], [-72, -42], [-72, -43]],
  tramos: [{ desde: 0, hasta: 1, estado: 'documentado', por: 'a' }, { desde: 1, hasta: 2, estado: 'interpolado', por: 'b' }],
  puntos: [{ nombre: 'P', fuente: 'mapa', coordenada: 'mapa', estado: 'documentado' }], ...x,
});
const mapa = (x: Partial<Linea> = {}): Mapa => ({
  licencia: { nombre: 'L', url: 'https://x.org/l', credito: 'c' }, marco: { oeste: -73, sur: -43, este: -70, norte: -41 },
  fuentes: { mapa: { titulo: 'Mapa', url: 'https://x.org/m' } },
  lineas: { argentina: linea(x), chile: linea({ trazo: [[-72, -41], [-71, -42], [-71, -43]] }), laudo: linea(), hoy: linea(), divisoria: linea() },
  lugares: [{ id: 'colonia', nombre: 'C', lat: -42, lon: -71.5 }], base: { tierra: [], lagos: {}, rios: {} }, recuadro: { tierra: [], borde: [] },
});
const numero = (n: string) => (n === 'recortes/1902-01-01' ? 'El diario escribió una cosa.' : null);
const ver = (d = datos(), m = mapa(), c = CUERPO) => validar(d, m, c, numero);

describe('the text', () => {
  it('is cut at its marks, and each piece knows how many lines come before it', () => {
    expect(bloques('a\nb\n[[mapa]]\nc\n')).toEqual([{ md: 'a\nb', linea: 0 }, { marca: 'mapa' }, { md: 'c\n', linea: 3 }]);
    expect(bloques('dice [[mapa]] acá')).toEqual([{ md: 'dice [[mapa]] acá', linea: 0 }]); // only on a line of its own
  });

  it('every heading names a source, or holds a block that brings its own', () => {
    expect(sinFuentes(CUERPO)).toEqual([]);
    expect(sinFuentes('## A\n\ntexto\n\n## B\n\nFuente: [x](https://x.org/)\n')).toEqual(['A']);
    // with subheadings, each one names its own
    expect(sinFuentes('## A\n\n### uno\n\nFuentes: [x](https://x.org/)\n\n### dos\n\ntexto\n')).toEqual(['dos']);
    // and what is said before the first one, too
    expect(sinFuentes('## A\n\nentrada\n\n### uno\n\nFuentes: [x](https://x.org/)\n')).toEqual(['A']);
    expect(sinFuentes('## A\n\nFuentes: por confirmar\n')).toEqual(['A']);
  });

  it('reads its links, and knows an issue of our press', () => {
    expect(enlaces('[a](/x/) y [b](https://x.org/c)')).toEqual(['/x/', 'https://x.org/c']);
    expect(numeroDe('/prensa/el-regional/1975-10-12/')).toBe('el-regional/1975-10-12');
    expect(numeroDe('https://x.org/prensa/a/b/')).toBeNull();
  });
});

describe('validar', () => {
  it('takes what is complete', () => expect(ver()).toEqual([]));

  it('refuses a link that leads nowhere', () => {
    expect(ver(datos(), mapa(), CUERPO.replace('/prensa/recortes/1902-01-01/', '/prensa/recortes/1899-01-01/'))).toEqual(['texto: enlace sin destino: /prensa/recortes/1899-01-01/']);
    expect(ver(datos(), mapa(), CUERPO.replace('/contacto/', '/otra/'))).toEqual(['texto: enlace sin destino: /otra/']);
    expect(ver(datos({ personas: { grupos: [], fuentes: [{ texto: 'x', url: 'http://x.org' }] } }))).toEqual(['personas: enlace sin destino: http://x.org']);
  });

  it('wants a source for every step, and for every country something read or something missing', () => {
    const [p] = datos().pasos;
    expect(ver(datos({ pasos: [{ ...p, fuentes: [] }] }))).toEqual(['paso laudo: sin fuentes']);
    expect(ver(datos({ pasos: [{ ...p, id: 'otro' }] }))).toEqual(['pasos: falta «laudo», el que se ve sin JavaScript']);
    expect(ver(datos({ prensa: [{ pais: 'Chile', notas: [], falta: '' }] }))).toEqual(['prensa Chile: sin notas, y no dice qué falta']);
  });

  it('holds a quotation to the words of its issue, and to a page that uses it', () => {
    expect(ver(datos({ citas: [{ texto: 'La ley', numero: 'recortes/1902-01-01' }] }))).toEqual(['cita que no está en recortes/1902-01-01: «La ley»']);
    expect(ver(datos({ citas: [{ texto: 'El diario', numero: 'recortes/1902-01-01' }] }))).toEqual(['cita que la página no usa: «El diario»']);
  });

  it('wants each block once', () => {
    expect(ver(datos(), mapa(), CUERPO.replace('[[antes-despues]]', ''))).toEqual(['texto: [[antes-despues]] tiene que estar una vez']);
  });

  it('wants every point of a line inside a stretch that says how sure it is', () => {
    const [a, b] = linea().tramos;
    expect(ver(datos(), mapa({ tramos: [a] }))).toEqual(['línea argentina: hay trazo sin tramo desde 1']);
    expect(ver(datos(), mapa({ tramos: [a, { ...b, por: '' }] }))).toEqual(['línea argentina: tramo 1 sin estado o sin motivo']);
    expect(ver(datos(), mapa({ tramos: [] }))).toEqual(['línea argentina: hay trazo sin tramo desde 0']);
  });

  it('wants the settlement between the two claims, east of the award', () => {
    const fuera = (lon: number) => ({ ...mapa(), lugares: [{ id: 'colonia', nombre: 'C', lat: -41.5, lon }] });
    expect(cruces([[-72, -41], [-71, -42]], -41.5)).toEqual([-71.5]);
    expect(ver(datos(), fuera(-71.6))).toEqual([]);
    for (const lon of [-72.1, -71.4]) expect(ver(datos(), fuera(lon)), String(lon)).toEqual(['mapa: la colonia tiene que quedar entre los dos pedidos y al este del laudo']);
  });

  it('wants a known source for every named point, and a licence for the file', () => {
    expect(ver(datos(), mapa({ puntos: [{ nombre: 'P', fuente: 'nadie', coordenada: 'mapa', estado: 'documentado' }] }))).toEqual(['línea argentina, P: fuente desconocida: nadie']);
    expect(ver(datos(), { ...mapa(), licencia: { nombre: '', url: '', credito: '' } })).toEqual(['mapa: sin licencia']);
  });
});

describe('dibujar', () => {
  const m = dibujar(mapa());
  it('draws a line point by point with straight segments, the unsure stretch apart', () => {
    const [a, b] = m.linea('argentina');
    expect([a.claro, b.claro]).toEqual([false, true]);
    expect(a.d).toMatch(/^M[\d.]+ [\d.-]+L[\d.]+ [\d.-]+$/);
    expect(b.d.slice(1).split('L')[0]).toBe(a.d.split('L')[1]); // they meet
    expect(m.entera('argentina').split('L')).toHaveLength(3);
  });
  it('puts the settlement between the two claims', () => {
    const x = (d: string) => Number(d.split('L')[1].split(' ')[0]);
    expect(m.colonia.x).toBeGreaterThan(x(m.entera('argentina')));
    expect(m.colonia.x).toBeLessThan(x(m.entera('chile')));
  });
  it('closes the disputed zone', () => expect(m.disputa.endsWith('Z')).toBe(true));
});
