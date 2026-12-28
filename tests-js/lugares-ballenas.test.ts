import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  ballenas, elegirLugar, pose, puedeSalir,
  DURA, ESPERA_BALLENA, HUELLA, LEJOS_BARCO, LEJOS_ORILLA, PRIMERA_BALLENA, SOPLO_ANTES, type AguaDeBallenas,
} from '../src/lib/lugares/ballenas';
import { rng } from '../src/lib/lugares/geo';

/** The sea is the half-plane z < 0; the shore is the line z = 0. */
const mar = (evitar: [number, number][] = []): AguaDeBallenas => ({
  moja: (_x, z) => z < 0, orilla: (_x, z) => -z, y: 0.1, evitar: () => evitar, caja: [[-2000, 2000], [-2000, 0]],
});
const siempre = () => true;

describe('elegirLugar', () => {
  it('picks wet water, far enough from the shore and from the ship', () => {
    const barco: [number, number] = [0, -600];
    for (let s = 1; s <= 200; s++) {
      const p = elegirLugar(rng(s), mar([barco]), siempre);
      expect(p).not.toBeNull();
      const [x, z] = p!;
      expect(z).toBeLessThan(0);
      expect(-z).toBeGreaterThanOrEqual(LEJOS_ORILLA);
      expect(Math.hypot(x - barco[0], z - barco[1])).toBeGreaterThanOrEqual(LEJOS_BARCO);
    }
  });
  it('draws its candidates from the sampler when it has one (points in the camera\'s frame)', () => {
    const p = elegirLugar(rng(5), mar(), siempre, 60, () => [123, -456]);
    expect(p).toEqual([123, -456]);
  });
  it('gives up when the camera sees none of the water', () => {
    expect(elegirLugar(rng(3), mar(), () => false)).toBeNull();
  });
  it('lets a whale come as close as right whales do off Puerto Madryn: 40 m out is far enough', () => {
    const cerca: AguaDeBallenas = { ...mar(), moja: (_x, z) => z < 0 && z > -40, caja: [[-2000, 2000], [-40, 0]] };
    expect(elegirLugar(rng(3), cerca, siempre)).not.toBeNull();
  });
  it('gives up on water that is never far enough from the shore', () => {
    const estrecho: AguaDeBallenas = { ...mar(), moja: (_x, z) => z < 0 && z > -25, caja: [[-2000, 2000], [-25, 0]] };
    expect(elegirLugar(rng(3), estrecho, siempre)).toBeNull();
  });
});

describe('puedeSalir', () => {
  it('keeps the whale away from a camera that looks straight down', () => {
    expect(puedeSalir({ y: -0.9 })).toBe(false);
    expect(puedeSalir({ y: -0.3 })).toBe(true);
  });
});

describe('pose', () => {
  it('starts and ends under water, with the tail up in the middle', () => {
    expect(pose(0).alza).toBeLessThanOrEqual(0);
    expect(pose(1).alza).toBeLessThanOrEqual(0);
    expect(pose(0.42).alza).toBeGreaterThan(0);
    expect(pose(0.42).cola).toBeGreaterThan(0.9);
  });
});

describe('ballenas over a long afternoon', () => {
  it('surfaces one at a time, on time, and never piles up meshes', () => {
    const camara = new THREE.PerspectiveCamera(40, 1.6, 0.5, 4000);
    camara.position.set(0, 60, 200); camara.lookAt(0, 0, -800); camara.updateMatrixWorld(); camara.updateProjectionMatrix();
    const b = ballenas({ agua: mar(), semilla: 7 }), salidas: number[] = [];
    let antes = false, piezas = -1;
    for (let t = 0; t <= 3 * 3600; t += 0.5) {
      b.mover(t, camara);
      if (b.grupo.visible && !antes) salidas.push(t);
      antes = b.grupo.visible;
      if (salidas.length) { if (piezas < 0) piezas = b.grupo.children.length; expect(b.grupo.children.length).toBe(piezas); }
    }
    expect(salidas.length).toBeGreaterThan(30);
    expect(salidas[0]).toBeGreaterThanOrEqual(PRIMERA_BALLENA);
    for (let i = 1; i < salidas.length; i++) {
      const hueco = salidas[i] - salidas[i - 1];
      expect(hueco).toBeGreaterThanOrEqual(ESPERA_BALLENA[0] + DURA + HUELLA - 0.5);
      expect(hueco).toBeLessThanOrEqual(ESPERA_BALLENA[1] + DURA + HUELLA + SOPLO_ANTES + 0.5);
    }
  });
});

describe('the water of Punta Cuevas', () => {
  it('is the gulf, not the land, and knows how far the shore is', async () => {
    const { aguaPuntaCuevas } = await import('../src/lib/lugares/sitios/punta-cuevas');
    const { marco } = await import('../src/lib/lugares/geo');
    const L = marco(0, [-80, -25]), agua = aguaPuntaCuevas();
    const lejos = L([0, 400]), museo = L([11, -86]), playa = L([-70, -150]);
    expect(agua.moja(...lejos)).toBe(true);
    expect(agua.orilla(...lejos)).toBeGreaterThan(300);
    expect(agua.moja(...museo)).toBe(false);
    expect(agua.moja(...playa)).toBe(true);
    expect(agua.orilla(...playa)).toBeLessThan(60);
  });
});
