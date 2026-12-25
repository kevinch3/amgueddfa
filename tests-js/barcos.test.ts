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
