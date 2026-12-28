import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BARCOS, enMapa, repartidos, ruta, trazo, validar, type Datos } from '../src/lib/barcos';

const PRENSA = join(__dirname, '..', 'src/data/prensa');
const numero = (n: string) => join(PRENSA, n.split('/')[0], n.split('/')[1].slice(0, 4), `${n.split('/')[1]}.md`);
const f = [{ texto: 'x', url: 'https://x.org/' }];
const datos = (over: Partial<Datos>): Datos => ({ partes: [], flota: [], viajes: [], falta: [], abordo: { personas: 3, menores_de_13: 1, oficios: '', origen: [], comida: [], fuentes: { gente: f, origen: f, comida: f, precio: f } }, ...over });
const paso = (lat: number, lon = 0) => ({ lat, lon, cuando: '', titulo: `p${lat}`, texto: '' });

describe('barcos.json', () => {
  it('is valid', () => expect(validar(BARCOS)).toEqual([]));

  it('quotes our press word for word', () => {
    for (const p of BARCOS.partes) if (p.cita) expect(readFileSync(numero(p.cita.prensa), 'utf8'), p.id).toContain(p.cita.cy);
  });

  it('links only to press issues, and articles, that we have', () => {
    const urls = [...BARCOS.partes, ...BARCOS.flota, ...BARCOS.viajes].flatMap((x) => x.fuentes).concat(Object.values(BARCOS.abordo.fuentes).flat()).map((x) => x.url).filter((u) => u.startsWith('/prensa/'));
    for (const u of new Set(urls)) {
      const [, , col, num, ancla] = u.split('/'), file = numero(`${col}/${num}`);
      expect(existsSync(file), u).toBe(true);
      if (ancla) expect(readFileSync(file, 'utf8'), u).toContain(`{${ancla}}`);
    }
  });
});

describe('validar', () => {
  it('names each problem', () => {
    expect(validar(datos({}))).toEqual([]);
    const barco = { id: 'a', nombre: 'A', anio: 1900, tipo: 'vapor', largo: null, dibujo: 'orita' as const, ruta: '', tiempo: null, gente: '', fuentes: [] };
    expect(validar(datos({ flota: [barco] }))).toEqual(['a: sin fuentes', 'a: sin medidas, no se dibuja con trazo lleno']);
    const viaje = { id: 'v', nombre: 'V', nota: '', fuentes: f, por: [] as [number, number][] };
    expect(validar(datos({ viajes: [{ ...viaje, pasos: [paso(10), paso(20)] }] }))).toEqual(['viaje v: los pasos van de norte a sur']);
    expect(validar(datos({ viajes: [{ ...viaje, pasos: [paso(80)] }] }))).toEqual(['viaje v: p80 fuera del mapa']);
    expect(validar(datos({ partes: [{ id: 'p', titulo: 'P', parrafos: ['x'], fuentes: f, cita: { es: 'x', cy: '', prensa: 'x' } }] }))).toEqual(['p: cita incompleta']);
  });
});

describe('the map', () => {
  it('puts the points between steps in order and says where each step falls', () => {
    const r = ruta({ id: 'v', nombre: 'V', nota: '', fuentes: f, pasos: [paso(50), paso(0)], por: [[25, -10]] });
    expect(r.puntos).toEqual([enMapa(50, 0), enMapa(25, -10), enMapa(0, 0)]);
    expect(r.paso).toEqual([0, 2]);
  });
  it('draws a path from the first point to the last', () => {
    expect(trazo([[1, 2]])).toBe('M1 2');
    expect(trazo([[0, 0], [10, 10]])).toMatch(/^M0 0C.* 10 10$/);
  });
});

it('spreads the children evenly, and exactly', () => {
  expect(repartidos(153, 40).filter(Boolean)).toHaveLength(40);
  expect(repartidos(4, 2)).toEqual([false, true, false, true]);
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
