import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALTO_ETIQUETA, BARCOS, CAPITULOS, CHUBUT, aLaVista, citar, completar, enMapa, enUnaLinea, esLibro, etiquetas, fuenteValida, juntar, llenar, naves, repetidas, ruta, sinPresentar, textos, trazo, validar, type Barco, type Datos, type Ficha, type Fuente, type Libro, type Nave, type Punto } from '../src/lib/barcos';
import { MODELOS, cruzar } from '../src/lib/barcos/cruces';
import { LISTAS_DIARIOS } from '../src/lib/barcos/listas';
import { enCamino, pasoLeido, tramo } from '../src/lib/barcos/navegar';
import { PASAJEROS, type Pasajeros } from '../src/lib/barcos/pasajeros';
import { silueta } from '../src/lib/barcos/silueta';

const PRENSA = join(__dirname, '..', 'src/data/prensa');
const numero = (n: string) => join(PRENSA, n.split('/')[0], n.split('/')[1].slice(0, 4), `${n.split('/')[1]}.md`);
const f = [{ texto: 'x', url: 'https://x.org/' }];
const libro: Libro = { autor: 'A. Autora', titulo: 'Un libro', editorial: 'Casa', anio: 2015, pagina: '157' };
const paso = (lat: number, lon = 0) => ({ lat, lon, cuando: 'Un día', titulo: `p${lat}`, parrafos: ['Sopla.'] });
const ficha = (over: Partial<Ficha> = {}): Ficha => ({ id: 'pan', titulo: 'Pan', resumen: 'Había pan.', parrafos: ['Era duro.'], fuentes: f, ...over });
const falta = { titulo: 'No se sabe', texto: 'Lo diría una carta.' };
/** A ship with a page: the least that is valid. */
const nave = (over: Partial<Barco> = {}): Barco => ({
  id: 'a', nombre: 'A', anio: 1900, tipo: 'vapor', largo: 90, dibujo: 'vesta', ruta: 'X a Y', gente: '3 personas', resumen: 'Un vapor.', descripcion: 'Un vapor.', hay: 'El viaje',
  barco: { parrafos: ['Era gris.'], pie: 'No es un retrato.', fuentes: f }, vida: { fichas: [ficha()] }, viaje: { intro: 'Fueron dos días.', por: [], pasos: [paso(10), paso(0)], fuentes: f },
  familias: { parrafos: ['Venían tres.'], fuentes: f }, murieron: { falta }, falta: ['Un plano.'], ...over });
const datos = (...barcos: Barco[]): Datos => ({ indice: { resumen: 'x', descripcion: 'x', escala: 'x', otros: 'x', mapa: 'x', pregunta: 'x', pregunta_otros: 'x' }, barcos });
const conImagen = { ...nave().barco!, imagen: 'Un vapor gris.' };
const errores = (over: Partial<Barco>) => validar(datos(nave(over)));
const fichas = (b: Barco) => [...(b.barco?.fichas ?? []), ...(b.vida?.fichas ?? [])];

describe('barcos.json', () => {
  it('is valid, and every list, model and part it names exists', () => {
    expect(validar(BARCOS)).toEqual([]);
    expect(cruzar(BARCOS, PASAJEROS, LISTAS_DIARIOS)).toEqual([]);
  });

  it('quotes our press word for word', () => {
    for (const x of BARCOS.barcos.flatMap(fichas)) if (x.cita) expect(readFileSync(numero(x.cita.prensa), 'utf8'), x.id).toContain(x.cita.cy);
  });

  it('links only to press issues, and articles, that we have', () => {
    const fuentes = BARCOS.barcos.flatMap((b) => [b.fuentes, b.barco?.fuentes, b.viaje?.fuentes, b.familias?.fuentes, b.murieron?.fuentes, ...fichas(b).map((x) => x.fuentes)].flatMap((x) => x ?? []));
    for (const u of new Set(fuentes.filter((x): x is Fuente => !esLibro(x)).map((x) => x.url).filter((x) => x.startsWith('/prensa/')))) {
      const [, , col, num, ancla] = u.split('/'), file = numero(`${col}/${num}`);
      expect(existsSync(file), u).toBe(true);
      if (ancla) expect(readFileSync(file, 'utf8'), u).toContain(`{${ancla}}`);
    }
  });
});

describe('validar', () => {
  it('takes a ship with a page, and one of which little is known', () => {
    expect(errores({})).toEqual([]);
    expect(validar(datos({ id: 'b', nombre: 'B', anio: 1881, resumen: 'Salió en marzo.', fuentes: f }))).toEqual([]);
    expect(validar(datos({ id: 'b', nombre: 'B', anio: 1881, fuentes: f }))).toEqual(['b: sin texto']);
    expect(naves(datos({ id: 'b', nombre: 'B', anio: 1881, resumen: 'x', fuentes: f }, nave())).map((b) => b.id)).toEqual(['a']);
  });
  it('wants each ship once, at an address of its own, with sources', () => {
    expect(validar(datos(nave(), nave()))).toEqual(['barcos: id repetido']);
    expect(errores({ id: 'pasajeros' })).toEqual(['pasajeros: no puede ser una dirección']);
    expect(validar(datos({ id: 'b', nombre: 'B', anio: 1881, resumen: 'x', fuentes: [] }))).toEqual(['b: sin fuentes']);
    expect(errores({ fuentes: f })).toEqual(['a: las fuentes van en su capítulo, donde se ven']); // a page never shows the ship's own
    expect(errores({ largo: null })).toEqual(['a: sin medidas, no se dibuja con trazo lleno']);
    expect(errores({ largo: null, dibujo: 'goleta' })).toEqual([]);
  });
  it('wants every chapter, with a text or with what is not known', () => {
    for (const k of ['barco', 'vida', 'familias', 'murieron'] as const) expect(errores({ [k]: undefined }), k).toEqual([`a: falta el capítulo «${k}»`]);
    expect(errores({ falta: [] })).toEqual(['a: falta el capítulo «falta»']);
    expect(errores({ vida: {} })).toEqual(['a, vida: ni texto ni qué falta']);
    expect(errores({ familias: {} })).toEqual(['a, familias: ni texto ni qué falta']);
    expect(errores({ murieron: {} })).toEqual(['a, murieron: ni texto ni qué falta']);
    expect(errores({ murieron: { falta: { ...falta, texto: '' } } })).toEqual(['a, murieron: lo que falta va con lo que lo diría']);
    expect(errores({ murieron: { personas: [{ quien: 'Un bebé', texto: 'Murió en el mar.' }] } })).toEqual(['a, murieron: sin fuentes']);
  });
  it('checks the cards: anchors, quotations, parts of a model', () => {
    expect(errores({ vida: { fichas: [ficha(), ficha({ resumen: 'Otra cosa.' })] } })).toEqual(['a: dos fichas con la misma ancla']);
    for (const id of ['mar', 'mapa', 'paso-1']) expect(errores({ vida: { fichas: [ficha({ id })] } }), id).toEqual(['a: dos fichas con la misma ancla']);
    expect(errores({ vida: { fichas: [ficha({ parrafos: [] })] } })).toEqual(['a, pan: se abre y no dice nada más']);
    expect(errores({ vida: { fichas: [ficha({ cita: { es: 'x', cy: '', prensa: 'x' } })] } })).toEqual(['a, pan: cita incompleta']);
    const modelo = { modelo: 'm', barco: conImagen };
    expect(errores({ barco: { ...nave().barco!, vistas: { costado: 'De costado.' } } })).toEqual(['a, barco: habla de vistas de un modelo que no tiene']);
    expect(errores({ ...modelo, barco: { ...conImagen, vistas: { costado: 'De costado.' } } })).toEqual([]);
    expect(errores({ ...modelo, barco: nave().barco })).toEqual(['a, barco: la imagen del modelo va con sus palabras']);
    expect(errores({ ...modelo, vida: { fichas: [ficha({ parte: 'cocina' })] } })).toEqual(['a, pan: una parte del barco va con su botón']);
    expect(errores({ vida: { fichas: [ficha({ parte: 'cocina', boton: 'Cocina' })] } })).toEqual(['a, pan: nombra una parte y el barco no tiene modelo']);
  });
  it('takes a book cited by its page as a source, and refuses one without its page', () => {
    const con = (...fuentes: (Fuente | Libro)[]) => errores({ barco: { ...nave().barco!, fuentes } });
    expect(con(libro)).toEqual([]);
    expect(con({ ...libro, pagina: ' ' })).toEqual(['a, barco: fuente inválida']);
    expect(con({ texto: 'sin dirección' } as unknown as Fuente)).toEqual(['a, barco: fuente inválida']);
  });
  it('keeps the steps on the map and from north to south', () => {
    const viaje = nave().viaje!;
    expect(errores({ viaje: { ...viaje, pasos: [paso(10), paso(20)] } })).toEqual(['a, viaje: los pasos van de norte a sur']);
    expect(errores({ viaje: { ...viaje, pasos: [paso(80), paso(0)] } })).toEqual(['a, viaje: p80 fuera del mapa']);
  });
  it('lets a step go north only on a voyage that says so, and then each step carries the points before it', () => {
    const viaje = nave().viaje!, vuelve = [paso(10), paso(-20), paso(-10)], orden = 'ruta' as const, malos = ['a, viaje: los puntos intermedios van en \u00abpor\u00bb del viaje, o en cada paso si dice \u00aborden\u00bb'];
    expect(errores({ viaje: { ...viaje, pasos: vuelve, orden } })).toEqual([]);
    expect(errores({ viaje: { ...viaje, orden } })).toEqual(['a, viaje: dice \u00aborden\u00bb y va siempre de norte a sur']);
    expect(errores({ viaje: { ...viaje, pasos: vuelve, orden, por: [[5, 5]] } })).toEqual(malos);
    expect(errores({ viaje: { ...viaje, pasos: [paso(10), { ...paso(0), por: [[5, 5]] }] } })).toEqual(malos);
  });
  it('wants a voyage with its introduction, two steps, and what each one tells', () => {
    const viaje = nave().viaje!, corto = ['a, viaje: va con su presentación y dos pasos por lo menos'];
    for (const malo of [{ pasos: [] }, { pasos: [paso(10)] }, { intro: ' ' }]) expect(errores({ viaje: { ...viaje, ...malo } }), JSON.stringify(malo)).toEqual(corto);
    for (const malo of [{ titulo: '' }, { cuando: '' }, { parrafos: [] }]) expect(errores({ viaje: { ...viaje, pasos: [paso(10), { ...paso(0), ...malo }] } }), JSON.stringify(malo)).toEqual([`a, viaje: ${malo.titulo ?? 'p0'} sin texto`]);
  });
  it('refuses a blank the page cannot fill: only a ship with a list of names has figures', () => {
    const familias = { parrafos: ['Son {nombres}.'], fuentes: f };
    expect(errores({ familias })).toEqual(['a, familias: pide {nombres}, que la página no sabe llenar']);
    expect(errores({ familias: { ...familias, lista: 'l' } })).toEqual([]);
    expect(errores({ familias: { ...familias, lista: 'l', parrafos: ['Son {menores}.'] } })).toEqual(['a, familias: pide {menores}, que la página no sabe llenar']);
    // also in a title or the words of a drawing, which the page fills like the rest
    expect(errores({ barco: { ...nave().barco!, pie: 'Son {nombres}.' } })).toEqual(['a, barco: pide {nombres}, que la página no sabe llenar']);
    expect(errores({ resumen: 'Son {nombres}.' })).toEqual(['a, resumen: pide {nombres}, que la página no sabe llenar']);
  });
  it('tells a sentence once in a page', () => {
    const x = 'El viento rompió dos velas esa noche.';
    expect(errores({ barco: { parrafos: [x], pie: 'No es un retrato.', fuentes: f }, familias: { parrafos: [`Venían tres. ${x}`], fuentes: f } })).toEqual([`a: dice dos veces «${x.slice(0, -1)}»`]);
    expect(repetidas(['Corta. Corta.'])).toEqual([]); // a date or a few words may come back
  });
  it('gives the full name of a writer the first time in each chapter', () => {
    expect(sinPresentar(['Según Susan Wilkinson, llovía.', 'Wilkinson dice más.'])).toEqual([]);
    expect(sinPresentar(['Según Wilkinson, llovía.', 'Susan Wilkinson dice más.'])).toEqual(['Wilkinson']);
    expect(errores({ falta: ['Lo que Matthews calla.'] })).toEqual(['a, falta: la primera vez va «Abraham Matthews»']);
    // a full name inside a fold does not introduce anyone
    const barco = { ...nave().barco!, fichas: [ficha({ id: 'v', resumen: 'Eso dice Matthews.', parrafos: [] , cita: { es: 'x', cy: 'x', prensa: 'x' } })], seguridad: [['Visto', 'Lo vio Abraham Matthews.']] as [string, string][] };
    expect(errores({ barco })).toEqual(['a, barco: la primera vez va «Abraham Matthews»']);
    expect(aLaVista(nave({ barco })).barco).toEqual(['Era gris.', 'No es un retrato.', 'Eso dice Matthews.']);
  });
  it('introduces at the top a writer who comes back in several chapters', () => {
    const dos = { murieron: { falta: { ...falta, texto: 'Lo diría Susan Wilkinson.' } }, falta: ['El libro de Susan Wilkinson.'] };
    expect(errores(dos)).toEqual(['a: «presentacion» no dice quién es Susan Wilkinson, y vuelve en varios capítulos']);
    expect(errores({ ...dos, presentacion: ['Lo cuenta la escritora Susan Wilkinson.'] })).toEqual([]);
  });
  it('does not speak of 3D on a ship without a model', () => {
    expect(errores({ falta: ['Una vista en 3D.'] })).toEqual(['a: habla de una vista en 3D que no tiene']);
    expect(errores({ falta: ['Un modelo en tres dimensiones.'] })).toEqual(['a: habla de una vista en 3D que no tiene']);
    expect(errores({ vida: { fichas: [ficha({ titulo: 'En 3D' })] } })).toEqual(['a: habla de una vista en 3D que no tiene']);
    expect(errores({ falta: ['Una vista en 3D.'], modelo: 'm', barco: conImagen })).toEqual([]);
  });
  it('reads every chapter there is', () => expect(Object.keys(textos(nave()))).toEqual(CAPITULOS.map((c) => c.id)));
});

describe('cruzar', () => {
  const gente = { eventos: { nacio: {}, murio: { mar: ['', ''], antes: ['', ''] } }, familias: [] } as unknown as Pasajeros, listas = [{ id: 'l' }] as unknown as typeof LISTAS_DIARIOS;
  const cruce = (over: Partial<Barco>) => cruzar(datos(nave(over)), gente, listas, { m: ['cocina'] });
  it('finds a model, a part or a list that does not exist', () => {
    expect(cruce({ modelo: 'm', vida: { fichas: [ficha({ parte: 'cocina', boton: 'Cocina' })] }, familias: { lista: 'l' } })).toEqual([]);
    expect(cruce({ modelo: 'n' })).toEqual(['a: el modelo «n» no existe']);
    expect(cruce({ modelo: 'm', vida: { fichas: [ficha({ parte: 'ancla', boton: 'Ancla' })] } })).toEqual(['a, pan: el modelo no tiene la parte «ancla»']);
    expect(cruce({ familias: { lista: 'k' } })).toEqual(['a: la lista «k» no existe']);
  });
  it('wants each death of the list in one group, so nobody is left out or told twice', () => {
    const grupos = (...g: string[][]) => cruce({ familias: { lista: 'pasajeros' }, murieron: { grupos: g.map((lugares) => ({ titulo: 'x', lugares })) } });
    expect(grupos(['mar'], ['antes'])).toEqual([]);
    expect(grupos(['mar'])).toEqual(['a: los que murieron en «antes» van en un grupo, y en uno solo']);
    expect(grupos(['mar', 'antes'], ['mar'])).toEqual(['a: los que murieron en «mar» van en un grupo, y en uno solo']);
  });
  it('introduces a writer before the deaths of the list, which are in sight', () => {
    const uno = { ...gente, familias: [{ apellido: 'J', lugar: 'B', personas: [{ nombre: 'Ann', listas: [], murio: { fecha: '1865', lugar: 'mar', dato: 'Lo dice Wilkinson.', fuentes: f } }] }] } as unknown as Pasajeros;
    const con = (parrafos: string[]) => cruzar(datos(nave({ familias: { lista: 'pasajeros' }, murieron: { parrafos, grupos: [{ titulo: 'x', lugares: ['mar', 'antes'] }] } })), uno, listas);
    expect(con(['Eran pocos.'])).toEqual(['a, murieron: la primera vez a la vista va «Susan Wilkinson»']);
    expect(con(['Las fechas son de Susan Wilkinson.'])).toEqual([]);
  });
  it('knows the same parts as the model', async () => {
    const vistas = { mimosa: (await import('../src/lib/barcos/mimosa')).VISTAS, vesta: (await import('../src/lib/barcos/vesta')).VISTAS };
    expect(Object.keys(vistas).sort()).toEqual(Object.keys(MODELOS).sort());
    for (const [m, v] of Object.entries(vistas)) for (const p of ['barco', 'abierto', ...MODELOS[m]]) expect(Object.keys(v), `${m}: ${p}`).toContain(p);
  });
});

describe('sources', () => {
  it('cites a book by its page, or its pages', () => {
    expect(citar(libro)).toBe('A. Autora, Un libro (Casa, 2015), p. 157');
    expect(citar({ ...libro, editorial: undefined, pagina: '161–162' })).toBe('A. Autora, Un libro (2015), pp. 161–162');
  });
  it('tells a link from a book, and checks each', () => {
    expect(fuenteValida(f[0])).toBe(true);
    expect(fuenteValida({ texto: 'x', url: '/prensa/y-drafod/1919-10-10/#a1' })).toBe(true);
    expect(fuenteValida({ texto: 'x', url: 'http://x.org/' }, /^https:/)).toBe(false);
    expect(fuenteValida({ texto: ' ', url: 'https://x.org/' })).toBe(false);
    expect(fuenteValida(libro)).toBe(true);
    for (const pagina of ['12', '161–162', '155-172, 177–178', '12, 157']) expect(fuenteValida({ ...libro, pagina }), pagina).toBe(true);
    for (const malo of [{ autor: '' }, { titulo: '' }, { pagina: '' }, { pagina: 'p. 12' }, { pagina: 'doce' }, { editorial: ' ' }, { anio: Number.NaN }, { anio: 20155 }]) expect(fuenteValida({ ...libro, ...malo }), JSON.stringify(malo)).toBe(false);
  });
  it('joins lists of sources: each link once, each book once with its pages in order', () => {
    const otro = { texto: 'y', url: 'https://y.org/' };
    expect(juntar([f[0], { ...libro, pagina: '177' }], [otro, f[0], { ...libro, pagina: '12, 177' }, libro])).toEqual([f[0], otro, { ...libro, pagina: '12, 157, 177' }]);
    expect(juntar([])).toEqual([]);
  });
  it('fills the blanks of a sentence, and stops at one without a value', () => {
    expect(llenar('Son {a} y {b}, {a}.', { a: 3, b: 'dos' })).toBe('Son 3 y dos, 3.');
    expect(() => llenar('Son {c}.', { a: 3 })).toThrow('{c}');
    expect(completar({ t: 'Son {a}.', l: [['{a}', 2]], n: null }, { a: 3 })).toEqual({ t: 'Son 3.', l: [['3', 2]], n: null });
  });
});

describe('the map', () => {
  it('puts the points between steps in order and says where each step falls', () => {
    const r = ruta({ pasos: [paso(50), paso(0)], por: [[25, -10]] });
    expect(r.puntos).toEqual([enMapa(50, 0), enMapa(25, -10), enMapa(0, 0)]);
    expect(r.paso).toEqual([0, 2]);
  });
  it('keeps the order of the steps on a voyage that turns back', () => {
    const r = ruta({ orden: 'ruta', por: [], pasos: [paso(10), { ...paso(-20), por: [[0, 5]] }, paso(-10)] });
    expect(r.puntos).toEqual([enMapa(10, 0), enMapa(0, 5), enMapa(-20, 0), enMapa(-10, 0)]);
    expect(r.paso).toEqual([0, 2, 3]);
  });
  it('draws a path from the first point to the last', () => {
    expect(trazo([[1, 2]])).toBe('M1 2');
    expect(trazo([[0, 0], [10, 10]])).toMatch(/^M0 0C.* 10 10$/);
  });
  it('cuts the route at a step, so the ship can stop there', () => {
    const d = trazo([[0, 0], [10, 10], [20, 30]]);
    expect(tramo(d, 0)).toBe('M0 0');
    expect(tramo(d, 1)).toMatch(/ 10 10$/);
    expect(tramo(d, 2)).toBe(d);
  });
  it('sails from one step to another and arrives', () => {
    expect([enCamino(10, 30, 0), enCamino(10, 30, 0.5), enCamino(10, 30, 1), enCamino(10, 30, 1.2)]).toEqual([10, 20, 30, 30]);
    expect(enCamino(30, 10, 0.25)).toBeGreaterThan(20); // it leaves slowly, also going back
  });
  it('follows the reader beside the list; on a phone it keeps the furthest step while the map is scrolled back to', () => {
    expect([pasoLeido(8, 3, true, false), pasoLeido(3, 8, true, true)]).toEqual([3, 8]);
    expect(pasoLeido(3, 4, false, true)).toBe(4);
    expect(pasoLeido(8, 7, false, false)).toBe(8); // going back up to the map
    expect(pasoLeido(4, 1, false, true)).toBe(4); // step 5 chosen with the buttons, then reading on from the first
    expect(pasoLeido(0, 11, false, false)).toBe(0); // coming up from the end of the page
  });
  it('never writes a number over «Chubut»', () => {
    for (const b of naves(BARCOS)) {
      const r = ruta(b.viaje), ps = r.paso.map((k) => r.puntos[k]), x0 = Math.min(8, Math.floor(Math.min(...ps.map(([x]) => x)) - 6));
      const encima = etiquetas(ps, x0, x0 + 80).filter((e) => e.x < CHUBUT.x + CHUBUT.w && e.x + e.w > CHUBUT.x && e.y < CHUBUT.y && e.y + ALTO_ETIQUETA > CHUBUT.y - 2.4);
      expect(encima, b.id).toEqual([]);
    }
  });
  it('gives every step a number; steps too close to tell apart share one label, and labels do not cover each other', () => {
    const ps: Punto[] = [[60, 5], [60, 30], [59, 32], [30, 80], [29, 81], [28, 82]], es = etiquetas(ps);
    expect(es.map((e) => e.texto)).toEqual(['1', '2 y 3', '4 a 6']);
    expect(es.flatMap((e) => e.pasos)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const [i, a] of es.entries()) for (const b of es.slice(i + 1)) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + 4.7 && b.y < a.y + 4.7).toBe(false);
  });
});

describe('a ship in few words', () => {
  it('writes her line from what is known', () => {
    expect(enUnaLinea(nave({ tiempo: '9 días' }))).toBe('Vapor, 90 metros. De X a Y, 9 días. 3 personas.');
    expect(enUnaLinea(nave({ largo: null, gente: undefined }))).toBe('Vapor. De X a Y.');
    expect(enUnaLinea({ id: 'b', nombre: 'B', anio: 1881, resumen: 'Salió en marzo.', fuentes: f })).toBe('Salió en marzo.');
  });
  it('draws a ship without sizes with a dashed line, and says so', () => {
    const goleta = silueta({ nombre: 'G', largo: null, dibujo: 'goleta' } as Nave);
    expect(goleta).toContain('stroke-dasharray');
    expect(goleta).toContain('Silueta del G, sin medidas');
    const vapor = silueta({ nombre: 'V', largo: null, dibujo: 'vapor' } as Nave);
    expect(vapor).toContain('stroke-dasharray');
    expect(vapor).not.toMatch(/<path fill="#(22282b|3a3a38)"/); // an outline: no dark hull or funnel
    expect(errores({ largo: null, dibujo: 'vapor' })).toEqual([]);
    expect(errores({ largo: 90, dibujo: 'vapor' })).toEqual(['a: «vapor» es para los que no tienen medidas']);
    expect(silueta(nave())).not.toContain('stroke-dasharray');
    expect(silueta({ nombre: 'B' })).toBe('');
  });
});

describe('construirMimosa', async () => {
  const THREE = await import('three');
  const { construirMimosa, colorear } = await import('../src/lib/barcos/mimosa');
  const triangulos = (g: import('three').Object3D) => { let n = 0; g.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return n; };
  it('keeps the register\'s sizes', () => {
    const m = construirMimosa({ velas: 'izadas', interior: true });
    expect(m.eslora).toBeCloseTo(42.6, 5);
    expect(m.manga).toBeCloseTo(7.8, 5);
    const largo = new THREE.Box3().setFromObject(m.G.casco).getSize(new THREE.Vector3()).x;
    expect(largo).toBeGreaterThan(42.6);
    expect(largo).toBeLessThan(50); // the clipper bow rakes forward and the rudder hangs aft of the register's length
  });
  it('furls the sails at anchor: much less cloth than under way', () => {
    const tela = (g: import('three').Object3D) => { let area = 0; const t = new THREE.Triangle(), p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3();
      g.traverse((o) => { const m = o as import('three').Mesh; if (!m.isMesh || (m.material as import('three').Material).userData.color !== 0xf7f1e2) return;
        const pos = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : pos.count, at = (k: number) => (ix ? ix.getX(k) : k);
        for (let k = 0; k < n; k += 3) { t.set(p.fromBufferAttribute(pos, at(k)), q.fromBufferAttribute(pos, at(k + 1)), r.fromBufferAttribute(pos, at(k + 2))); area += t.getArea(); } });
      return area; };
    const izadas = tela(construirMimosa({ velas: 'izadas', interior: false }).G.velas);
    const aferradas = tela(construirMimosa({ velas: 'aferradas', interior: false }).G.velas);
    expect(izadas).toBeGreaterThan(500);
    expect(aferradas).toBeLessThan(izadas * 0.25);
  });
  it('leaves the inside out when nobody will look in', () => {
    const m = construirMimosa({ velas: 'aferradas', interior: false });
    expect(m.G.entrepuente.children.length).toBe(0);
    expect(m.G.bodega.children.length).toBe(0);
  });
  it('draws her pale, and gives her true colours back', () => {
    const m = construirMimosa({ velas: 'aferradas', interior: false, palida: true }), mats: import('three').MeshLambertMaterial[] = [];
    m.ship.traverse((o) => { const x = (o as import('three').Mesh).material as import('three').MeshLambertMaterial; if (x?.color && x.userData?.color !== undefined && !mats.includes(x)) mats.push(x); });
    expect(mats.length).toBeGreaterThan(5);
    expect(mats.some((x) => x.color.getHex() !== x.userData.color)).toBe(true);
    colorear(m, 1);
    for (const x of mats) expect(x.color.getHex()).toBe(x.userData.color);
  });
});

describe('construirVesta', async () => {
  const THREE = await import('three');
  const { construirVesta, M, PARTES } = await import('../src/lib/barcos/vesta');
  const v = construirVesta(), caja = (g: import('three').Object3D) => new THREE.Box3().setFromObject(g);
  it("keeps the register's sizes: 112.1 x 12.0 x 8.4 m", () => {
    expect([v.eslora, v.manga, M.puntal]).toEqual([112.1, 12, 8.4]);
    const { x, z } = caja(v.g.casco).getSize(new THREE.Vector3());
    expect(x).toBeGreaterThan(112.1);
    expect(x).toBeLessThan(119); // the counter hangs 4.4 m past the sternpost and the stem leans 1.3 m
    expect(z).toBeGreaterThan(11.9);
    expect(z).toBeLessThan(12.3); // the anchors and the sidelights stand a little proud of the plates
  });
  it('has a group for every part one can look at', () => {
    expect([...PARTES].sort()).toEqual([...MODELOS.vesta].sort());
    for (const p of PARTES) expect(v.g[p].children.length, p).toBeGreaterThan(0);
  });
  it('shows her inside only when she is cut open, and leaves the upper deck empty', () => {
    expect([v.g.bodega.visible, v.g.dentro.visible, v.g.corte.visible]).toEqual([false, false, true]);
    v.abrir(true);
    expect([v.g.bodega.visible, v.g.dentro.visible, v.g.corte.visible]).toEqual([true, true, false]);
    v.abrir(false);
    const techo = caja(v.g.bodega).max.y; // the cargo stays in the hold, under the deck where the people slept
    expect(techo).toBeLessThan(M.FB - 2.4 + 0.5);
  });
});

describe('the smoke of a funnel', async () => {
  const { Vector3 } = await import('three');
  const { humo, AIRES } = await import('../src/lib/barcos/humo');
  const { AIRE, conHumo } = await import('../src/lib/barcos/vesta');
  const boca = new Vector3(0, 20, 0);
  const dibujo = (aire: keyof typeof AIRES, s = 40) => { const h = humo(); h.mover(s, boca, aire, true); const { sitio, pinta } = h.malla.geometry.attributes, n = sitio.count; return { x: Array.from({ length: n }, (_, i) => sitio.getX(i)), denso: Array.from({ length: n }, (_, i) => pinta.getX(i)).reduce((a, b) => a + b, 0) }; };
  it('is one draw: a single mesh of see-through discs', () => {
    const { malla } = humo();
    expect(malla.children).toEqual([]);
    expect(malla.geometry.instanceCount).toBe(64);
    expect(Array.isArray(malla.material)).toBe(false);
  });
  it('is the same picture every time for the same moment', () => expect(dibujo('viaje')).toEqual(dibujo('viaje')));
  it('trails aft while she steams, and goes forward with a fair wind', () => {
    const lejos = (xs: number[]) => xs.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0);
    expect(lejos(dibujo('viaje').x)).toBeLessThan(-40);
    expect(lejos(dibujo('favor').x)).toBeGreaterThan(5);
  });
  it('is thinner with the engines stopped: at the burial and while they fetch the cap', () => {
    expect([AIRE.borda, AIRE.botes, AIRE.velas]).toEqual(['parado', 'parado', 'favor']);
    expect(dibujo('parado').denso).toBeLessThan(dibujo('viaje').denso * 0.6);
  });
  it('is not drawn in the cut hull, but for the card of the funnel', () => {
    expect(['barco', 'costado', 'borda', 'maquinas'].map(conHumo)).toEqual([true, true, true, true]);
    expect(['abierto', 'bodega'].map(conHumo)).toEqual([false, false]);
  });
});
