import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { blancosDe, esLibro, type Fuente, type Libro } from '../src/lib/barcos';
import { PASAJEROS, contar, cuando, cuentas, diferencia, edadEs, embarcaron, fechaEs, fechaValida, origenes, porApellido, sucesos, validarPasajeros, type Familia, type Pasajeros, type Persona, type Suceso } from '../src/lib/barcos/pasajeros';
import { coincide } from '../src/lib/barcos/pasajeros-buscar';

const f = { texto: 'x', url: 'https://x.org/' };
const persona = (over: Partial<Persona> = {}): Persona => ({ nombre: 'Ann', listas: ['1894', '1914', '1999'], ...over });
const eventos: Pasajeros['eventos'] = { nacio: { mar: ['Nació en el mar', 'Nacieron en el mar'] }, murio: { antes: ['Murió antes de zarpar', 'Murieron antes de zarpar'], mar: ['Murió en el mar', 'Murieron en el mar'], sin_lugar: ['Murió', 'Murieron'] } };
const conFamilias = (familias: Familia[], esperaban: Persona[] = []): Pasajeros => ({ listas: [f, f, f], foto: { nombres: ['A', 'B'], fuente: f }, vivos: f, pasaje: 'Trabajó a bordo.', eventos, familias, esperaban });
const datos = (...personas: Persona[]): Pasajeros => conFamilias([{ apellido: 'Jones', lugar: 'Bala', personas }]);
const libro: Libro = { autor: 'A. Autora', titulo: 'Un libro', anio: 2015, pagina: '157' };
const suceso = (over: Partial<Suceso> = {}): Suceso => ({ fecha: '1865-06-09', lugar: 'mar', fuentes: [libro], ...over });

describe('barcos-pasajeros.json', () => {
  it('is valid', () => expect(validarPasajeros(PASAJEROS)).toEqual([]));

  it('links only to press articles that we have', () => {
    const fuentes = [...PASAJEROS.listas, PASAJEROS.vivos, ...(PASAJEROS.foto.nota?.fuentes ?? []), ...PASAJEROS.familias.flatMap((x) => x.personas).concat(PASAJEROS.esperaban).flatMap((p) => [...(p.fuentes ?? []), ...(p.nacio?.fuentes ?? []), ...(p.murio?.fuentes ?? [])])];
    for (const u of new Set(fuentes.filter((x): x is Fuente => !esLibro(x)).map((x) => x.url).filter((x) => x.startsWith('/prensa/')))) {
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
  it('wants a source for every birth and death, a date it can read and a place it has words for', () => {
    expect(validarPasajeros(datos(persona({ nacio: suceso(), murio: suceso({ fecha: '1865-08', aprox: true, lugar: undefined, fuentes: [f] }) })))).toEqual([]);
    expect(validarPasajeros(datos(persona({ murio: suceso({ fuentes: [] }) })))).toEqual(['Ann, murio: va con su fuente']);
    expect(validarPasajeros(datos(persona({ murio: suceso({ fuentes: [{ ...libro, pagina: '' }] }) })))).toEqual(['Ann, murio: va con su fuente']);
    expect(validarPasajeros(datos(persona({ nacio: suceso({ fuentes: [{ texto: 'x', url: 'http://x.org/' }] }) })))).toEqual(['Ann, nacio: va con su fuente']);
    expect(validarPasajeros(datos(persona({ murio: suceso({ fecha: '9 de junio' }) })))).toEqual(['Ann, murio: fecha inválida']);
    for (const fecha of ['1865-13-01', '1865-06-31', '1866-02-29', '1856-06-09', '1868']) expect(validarPasajeros(datos(persona({ murio: suceso({ fecha }) }))), fecha).toEqual(['Ann, murio: fecha inválida']);
    for (const fecha of ['1865', '1865-08', '1865-06-30', '1867-12-31']) expect(fechaValida(fecha), fecha).toBe(true);
    expect(validarPasajeros(datos(persona({ nacio: suceso({ lugar: 'antes' }) })))).toEqual(['Ann, nacio: lugar desconocido']);
    expect(validarPasajeros(datos(persona({ nacio: suceso({ lugar: undefined }) })))).toEqual(['Ann, nacio: lugar desconocido']); // births have no words for an unknown place
  });
  it('says who a writer is before quoting them, and does not count the titles of the sources', () => {
    const d = datos(persona({ vida: 'Lo cuenta Wilkinson.', fuentes: [libro] }));
    expect(validarPasajeros(d)).toEqual(['presentacion: no dice quién es Wilkinson']);
    expect(validarPasajeros({ ...d, presentacion: ['Sale del libro de Susan Wilkinson.'] })).toEqual([]);
    expect(validarPasajeros(datos(persona({ vida: 'Era sastre.', fuentes: [{ ...libro, autor: 'S. Wilkinson' }] })))).toEqual([]);
  });
  it('takes a book cited by its page for what is told of a person, and a child born later that no list names', () => {
    expect(validarPasajeros(datos(persona({ vida: 'algo', fuentes: [libro] })))).toEqual([]);
    expect(validarPasajeros(datos(persona({ listas: [], nacio: suceso() })))).toEqual([]);
    expect(validarPasajeros(datos(persona({ trabajaba_el_pasaje: true })))).toEqual(['Ann: que trabajaba el pasaje va con su fuente']);
    expect(validarPasajeros(datos(persona({ trabajaba_el_pasaje: true, vida: 'Era cocinero.', fuentes: [libro] })))).toEqual([]);
    expect(validarPasajeros({ ...datos(persona({ trabajaba_el_pasaje: true, vida: 'Era cocinero.', fuentes: [libro] })), pasaje: '' })).toEqual(['Ann: falta la frase de los que trabajaban el pasaje']);
  });
  it('wants the words of each place for one person and for several', () => {
    const d = datos(persona());
    expect(validarPasajeros({ ...d, eventos: { ...eventos, murio: { ...eventos.murio, mar: ['Murió en el mar', ''] } } })).toEqual(['eventos, murio, mar: faltan las palabras para uno y para varios']);
  });
});

describe('dates', () => {
  it('writes a day, a month or a year in words, and can leave the year out', () => {
    expect(fechaEs('1865-06-09')).toBe('9 de junio de 1865');
    expect(fechaEs('1865-06-09', 1865)).toBe('9 de junio');
    expect(fechaEs('1866-01', 1865)).toBe('enero de 1866');
    expect(fechaEs('1865-08', 1865)).toBe('agosto');
    expect(fechaEs('1865', 1865)).toBe('1865');
  });
  it('ends a sentence with the right word before the date', () => {
    expect(cuando({ fecha: '1865-06-09' })).toBe('el 9 de junio de 1865');
    expect(cuando({ fecha: '1865-08-04', aprox: true })).toBe('hacia el 4 de agosto de 1865');
    expect(cuando({ fecha: '1865-11' })).toBe('en noviembre de 1865');
    expect(cuando({ fecha: '1865-11', aprox: true })).toBe('hacia noviembre de 1865');
    expect(cuando({ fecha: '1865' })).toBe('en 1865');
  });
  it('tells a birth or a death in sentences: where and when, the cause, the burial, the note', () => {
    expect(contar('murio', suceso({ causa: 'Fue crup.', entierro: 'La sepultaron en el mar.', nota: 'Tenía dos años.' }), eventos)).toBe('Murió en el mar el 9 de junio de 1865. Fue crup. La sepultaron en el mar. Tenía dos años.');
    expect(contar('murio', suceso({ fecha: '1865-11', aprox: true, lugar: undefined }), eventos)).toBe('Murió hacia noviembre de 1865.');
    expect(contar('nacio', suceso(), eventos)).toBe('Nació en el mar el 9 de junio de 1865.');
    expect(contar('murio', suceso({ fecha: '1865', lugar: 'antes' }), eventos)).toBe('Murió antes de zarpar, en 1865.');
    expect(contar('murio', suceso({ fecha: '1865', lugar: undefined }), eventos)).toBe('Murió en 1865.');
  });
});

describe('what the Mimosa page counts from the list', () => {
  const d = conFamilias([
    { apellido: 'Jones', lugar: 'Bala', personas: [persona({ edad: 31 }), persona({ nombre: 'Mary', edad: 2, murio: suceso({ fecha: '1865-07-17' }) }), persona({ nombre: 'Jane', edad: 'bebé', listas: ['1914'], murio: suceso({ fecha: '1865-07', aprox: true }) })] },
    { apellido: 'Davies', lugar: 'Aberaman, Aberdare', personas: [persona({ nombre: 'Evan', edad: 13 }), persona({ nombre: 'Tom', listas: ['1999'], murio: suceso({ fecha: '1865', lugar: 'antes' }) }), persona({ nombre: 'Rachel', listas: [], nacio: suceso({ fecha: '1865-06-25', fuentes: [f] }) })] },
    { apellido: 'Evans', lugar: 'Aberdare', personas: [persona({ nombre: 'Dan', edad: undefined, murio: suceso({ fecha: '1866-01-02', lugar: undefined, fuentes: [{ ...libro, pagina: '12' }] }) })] },
  ], [persona({ nombre: 'Lewis' }), persona({ nombre: 'Ellen', listas: ['1999'] })]);

  it('leaves out of those who boarded the ones born on the way and one who died before she sailed', () => {
    expect(embarcaron(d).map(({ p }) => p.nombre)).toEqual(['Ann', 'Mary', 'Jane', 'Evan', 'Dan']);
  });
  it('counts names, the 1894 list with those who waited, births, and the children among those who boarded', () => {
    expect(cuentas(d)).toEqual({ nombres: 7, lista_1894: 5, esperaban: 1, nacidos: 1, embarcaron: 5, menores: 2, sin_edad: 1 });
    // the blanks a sentence of that page may leave are these figures
    expect(blancosDe({ id: 'a', nombre: 'A', anio: 1865, fuentes: [f], familias: { lista: 'pasajeros' } })).toEqual(Object.keys(cuentas(d)));
  });
  it('counts where those who boarded gathered, a neighbourhood with its town, the largest first', () => {
    expect(origenes(d)).toEqual([['Bala', 3], ['Aberdare', 2]]);
    expect(origenes(d, 1)).toEqual([['Bala', 3]]);
    const par = (lugar: string): Familia => ({ apellido: 'X', lugar, personas: [persona()] });
    expect(origenes(conFamilias([par('Rhos'), par('Bala'), par('Ébano')]))).toEqual([['Bala', 1], ['Ébano', 1], ['Rhos', 1]]); // a tie goes by the alphabet
  });
  it('gives births, and the deaths of some places, by date', () => {
    const nombres = (...x: Parameters<typeof sucesos>) => sucesos(...x).map(({ p }) => p.nombre);
    expect(nombres(d, 'nacio')).toEqual(['Rachel']);
    expect(nombres(d, 'murio')).toEqual(['Mary', 'Jane', 'Tom', 'Dan']);
    expect(nombres(d, 'murio', ['mar'])).toEqual(['Mary', 'Jane']);
    expect(nombres(d, 'murio', ['sin_lugar'])).toEqual(['Dan']);
    expect(sucesos(d, 'nacio')[0].f.lugar).toBe('Aberaman, Aberdare');
    // a date without its day comes after the days of its month, and one with only the year after its months
    const tres = datos(persona({ nombre: 'A', murio: suceso({ fecha: '1865' }) }), persona({ nombre: 'B', murio: suceso({ fecha: '1865-07' }) }), persona({ nombre: 'C', murio: suceso({ fecha: '1865-07-17' }) }), persona({ nombre: 'D', murio: suceso({ fecha: '1865-08-01' }) }));
    expect(nombres(tres, 'murio')).toEqual(['C', 'B', 'D', 'A']);
  });
  it('gathers the families of one surname, the largest first', () => {
    const jones = (nombre: string, lugar: string): Familia => ({ apellido: 'Jones', lugar, personas: [persona({ nombre })] });
    const g = porApellido(conFamilias([{ apellido: 'Evans', lugar: 'Bala', personas: [persona()] }, jones('A', 'Bala'), { apellido: 'Davies', lugar: 'Bala', personas: [persona()] }, jones('B', 'Rhos')]));
    expect(g.map((x) => [x.apellido, x.personas.map(({ p, f: fam }) => `${p.nombre} ${fam.lugar}`)])).toEqual([['Jones', ['A Bala', 'B Rhos']], ['Davies', ['Ann Bala']], ['Evans', ['Ann Bala']]]);
  });
  it('writes an age in words', () => {
    expect([1, 2, 'bebé', undefined].map((edad) => edadEs(persona({ edad })))).toEqual(['1 año', '2 años', 'bebé', '']);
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
