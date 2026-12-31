import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BARCOS } from '../src/lib/barcos';
import { ARCHIVOS, LADO_CITA, porTipo, validarArchivos, type Archivos, type Imagen } from '../src/lib/barcos/archivo';

const imagen = (mas: Partial<Imagen> = {}): Imagen => ({ id: 'cuadro', que: 'Un cuadro del barco.', quien: 'No se sabe', fecha: 'Sin fecha', donde: 'Un museo', url: 'https://ejemplo.org/1', derechos: 'consultar', sin_miniatura: 'No se pudo copiar.', ...mas });
const con = (...imagenes: Imagen[]): Archivos => ({ uno: { imagenes, leer: [{ tipo: 'libro', texto: 'Un libro', sobre: 'El viaje.' }] } });
const libre = { derechos: 'libre', miniatura: 'cuadro.webp', credito: 'Dominio público', ancho: 640, alto: 400 } as const;

describe('the pictures and readings of the ships', () => {
  it('accepts a picture with its details, and a free one with its thumbnail', () => {
    expect(validarArchivos(con(imagen(), imagen({ id: 'otro', ...libre })), ['uno'])).toEqual([]);
  });
  it('asks for a thumbnail, small when the picture is not free, or for the reason it has none', () => {
    expect(validarArchivos(con(imagen({ sin_miniatura: undefined })), ['uno'])).toHaveLength(1);
    expect(validarArchivos(con(imagen({ ...libre, derechos: 'consultar', ancho: LADO_CITA + 1 })), ['uno'])).toHaveLength(1);
    expect(validarArchivos(con(imagen({ ...libre, derechos: 'consultar', ancho: LADO_CITA })), ['uno'])).toEqual([]);
  });
  it('refuses a thumbnail without its credit', () => {
    expect(validarArchivos(con(imagen({ ...libre, credito: undefined })), ['uno'])).toHaveLength(1);
  });
  it('refuses a picture without its holder or its link, a repeated id, and a ship left out', () => {
    expect(validarArchivos(con(imagen({ donde: '' })), ['uno'])).toHaveLength(1);
    expect(validarArchivos(con(imagen({ url: '' })), ['uno'])).toHaveLength(1);
    expect(validarArchivos(con(imagen(), imagen()), ['uno'])).toHaveLength(1);
    expect(validarArchivos(con(imagen()), ['uno', 'dos'])).toHaveLength(1);
  });
  it('groups the readings by kind and leaves out the empty kinds', () => {
    expect(porTipo([{ tipo: 'video', texto: 'V', sobre: 's' }, { tipo: 'libro', texto: 'L', sobre: 's' }]).map(([t]) => t)).toEqual(['Libros', 'Videos']);
  });
  it('has no mistake in the data, and every thumbnail is there', () => {
    expect(validarArchivos(ARCHIVOS, BARCOS.barcos.map((b) => b.id))).toEqual([]);
    for (const a of Object.values(ARCHIVOS)) for (const i of a.imagenes) if (i.miniatura) expect(existsSync(`public/barcos/archivo/${i.miniatura}`), i.miniatura).toBe(true);
  });
});
