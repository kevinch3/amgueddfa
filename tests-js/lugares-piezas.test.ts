import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Taller } from '../src/lib/lugares/piezas';

describe('Taller', () => {
  it('merges what it is given into one geometry per material, with the ink edges apart', () => {
    const muro = new THREE.MeshLambertMaterial(), vidrio = new THREE.MeshBasicMaterial(), tinta = new THREE.LineBasicMaterial();
    const p = new Taller().solido(new THREE.BoxGeometry(1, 1, 1), muro, tinta).solido(new THREE.BoxGeometry(1, 1, 1).translate(2, 0, 0), muro, tinta)
      .solido(new THREE.PlaneGeometry(1, 1), vidrio).trazo([new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 1, 0)], tinta, true).pieza();
    expect(p.partes.map((q) => q.mat)).toEqual([muro, vidrio]);
    expect(p.partes[0].geo.attributes.position.count).toBe(72); // two boxes, twelve triangles each
    expect(p.lineas).toHaveLength(1);
    expect(p.lineas[0].geo.attributes.position.count).toBe(2 * 24 + 6); // two boxes' edges and a closed three-point stroke
  });
});
