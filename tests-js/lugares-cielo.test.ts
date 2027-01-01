import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ESTRELLAS_SUR, ecuatorialAHorizontal } from '../src/lib/lugares/cielo';
import { posicionesReflectores } from '../src/lib/lugares/noche';

describe('cielo del hemisferio sur', () => {
  it('mantiene toda la Cruz del Sur sobre el horizonte sur a −43.3°', () => {
    const cruz = ESTRELLAS_SUR.slice(0, 5); // Acrux, Mimosa, Gacrux, Imai, Ginan
    for (const estrella of cruz) {
      const h = ecuatorialAHorizontal(estrella.ra, estrella.dec, 12.6, -43.3);
      expect(h.altura).toBeGreaterThan(60);
      expect(h.azimut).toBeGreaterThan(120);
      expect(h.azimut).toBeLessThan(240);
    }
  });

  it('ubica los dos reflectores bajos delante de la fachada', () => {
    const target = new THREE.Vector3(0, 3, 0);
    const frente = new THREE.Vector3(24, 6, 0);
    const { focoA, focoB, blanco } = posicionesReflectores(target, frente, 4);
    expect(focoA.x).toBeGreaterThan(0);
    expect(focoB.x).toBeGreaterThan(0);
    expect(focoA.y).toBeLessThan(2);
    expect(focoB.y).toBeLessThan(2);
    expect(focoA.z * focoB.z).toBeLessThan(0); // opposite sides of the facade axis
    expect(blanco.y).toBe(4);
  });
});
