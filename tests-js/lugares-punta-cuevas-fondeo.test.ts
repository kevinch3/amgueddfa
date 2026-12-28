import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fondeo } from '../src/lib/lugares/fondeo';
import { encuadrar, alcance, alejarHasta, colorDeCerca } from '../src/lib/lugares/sitios/punta-cuevas';

/** What runs once FONDEO_MIMOSA is set (#475): CI never builds it switched on, so it is tested here with made-up points. */
const punta = new THREE.Vector3(100, 10, -30), antes = new THREE.Vector3(-70, 150, 190);
const lejos = (m: number) => fondeo({ fondeo: [punta.x - m * Math.SQRT1_2, punta.z - m * Math.SQRT1_2], desembarco: [punta.x, punta.z], y: 0.1, quieto: false });

describe('Punta Cuevas with the ship switched on', () => {
  for (const m of [800, 1200]) {
    it(`frames the point and a ship ${m} m out in Conjunto, within the zoom limit`, () => {
      const f = lejos(m), toma = encuadrar(f, punta, antes);
      const cam = new THREE.PerspectiveCamera(30, 1200 / 720, 1, 5000);
      cam.position.copy(toma.pos); cam.lookAt(toma.target); cam.updateMatrixWorld();
      for (const p of [punta, f.barco.ship.position]) { const n = p.clone().project(cam); expect(Math.abs(n.x)).toBeLessThan(1); expect(Math.abs(n.y)).toBeLessThan(1); }
      expect(toma.pos.distanceTo(toma.target)).toBeLessThanOrEqual(alejarHasta(f.distancia));
    });
  }
  it('lets the target wander over the point and out to the ship', () => {
    const f = lejos(1200), a = alcance(f), b = f.barco.ship.position;
    for (const p of [punta, b]) { expect(p.x).toBeGreaterThanOrEqual(a.x[0]); expect(p.x).toBeLessThanOrEqual(a.x[1]); expect(p.z).toBeGreaterThanOrEqual(a.z[0]); expect(p.z).toBeLessThanOrEqual(a.z[1]); }
  });
  it('gives her true colours as one comes aboard, pale from afar', () => {
    expect(colorDeCerca(5)).toBe(1); expect(colorDeCerca(500)).toBe(0);
    for (let d = 0; d < 300; d += 10) expect(colorDeCerca(d + 10)).toBeLessThanOrEqual(colorDeCerca(d));
  });
  it('shows no boats to who asked for less motion', () => {
    const f = fondeo({ fondeo: [-565.7, -565.7], desembarco: [0, 0], y: 0.1, quieto: true });
    const botes = f.grupo.children.filter((o) => o.getObjectByName('remos'));
    expect(botes).toHaveLength(2);
    for (const b of botes) expect(b.visible).toBe(false);
  });
});
