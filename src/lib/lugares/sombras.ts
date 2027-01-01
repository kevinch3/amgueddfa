/**
 * Shadows, for the visitor who asks for them (the «Sombras» box): the sun casts every still shape onto the
 * ground and onto the other shapes. A place does not move, so the shadow is drawn once, and again only when
 * the box changes. What a place turns on every frame (`vivos`) casts none: its shadow would stand still.
 */
import * as THREE from 'three';
import type { Contexto } from './motor-escena';

const RADIO = 140; // metres around the place that can be in shadow: beyond it the shadow would be too coarse to read

export function sombras(c: Contexto, o: { suelo?: THREE.Object3D; vivos?: THREE.Object3D[]; luz?: () => THREE.DirectionalLight | THREE.SpotLight } = {}) {
  const { renderer, scene, world, papel } = c;
  const sol = scene.children.find((l) => (l as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
  let hecho = false, activa: THREE.DirectionalLight | THREE.SpotLight | null = null, visible = false;
  const piso = new THREE.Group();
  let mat: THREE.ShadowMaterial | null = null;
  function preparar() {
    hecho = true;
    world.updateMatrixWorld(true);
    // lit shapes cast a shadow and take one; unlit ones (the ground a place shaped, lawns, paving, water) only take
    // one, on a see-through skin of their own, since an unlit material cannot be shaded
    const planos: THREE.Mesh[] = [], fuera = new Set<THREE.Object3D>([papel]), caja = new THREE.Box3(), limite = new THREE.Box3(new THREE.Vector3(-RADIO, -50, -RADIO), new THREE.Vector3(RADIO, 200, RADIO));
    for (const g of o.vivos ?? []) g.traverse((h) => fuera.add(h));
    world.traverse((h) => {
      const m = h as THREE.Mesh, matM = m.material as THREE.Material;
      if (!m.isMesh || fuera.has(h) || Array.isArray(matM) || matM.transparent) return;
      if (!(matM as THREE.MeshLambertMaterial).isMeshLambertMaterial) { planos.push(m); return; }
      m.castShadow = m.receiveShadow = true;
      const b = new THREE.Box3().setFromObject(m).intersect(limite);
      if (!b.isEmpty()) caja.union(b);
    });
    if (caja.isEmpty()) caja.copy(limite);
    mat = new THREE.ShadowMaterial({ opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    for (const m of planos) { const s = new THREE.Mesh(m.geometry, mat); s.applyMatrix4(m.matrixWorld); s.position.y += 0.02; s.receiveShadow = true; piso.add(s); }
    if (!o.suelo) { const s = new THREE.Mesh(new THREE.PlaneGeometry(4 * RADIO, 4 * RADIO).rotateX(-Math.PI / 2), mat); s.position.y = 0.02; s.receiveShadow = true; piso.add(s); }
    scene.add(piso);
    const centro = caja.getCenter(new THREE.Vector3()), r = caja.getSize(new THREE.Vector3()).length() / 2, dir = sol.position.clone().normalize();
    sol.position.copy(centro).addScaledVector(dir, r + 60); sol.target.position.copy(centro); scene.add(sol.target);
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 2 * r + 120 });
    sol.shadow.camera.updateProjectionMatrix(); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.06;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  }
  function configurarLuz(l: THREE.DirectionalLight | THREE.SpotLight) {
    if (activa && activa !== l) activa.castShadow = false;
    activa = l;
    if ((l as THREE.SpotLight).isSpotLight) {
      l.shadow.mapSize.set(1024, 1024);
      l.shadow.bias = -0.0008;
      l.shadow.normalBias = 0.04;
      if (mat) mat.opacity = 0.34;
    } else if (mat) {
      mat.opacity = 0.16;
    }
    l.castShadow = visible;
  }
  return (ver: boolean) => {
    visible = ver;
    if (ver && !hecho) preparar();
    if (!hecho) return;
    configurarLuz(o.luz ? o.luz() : sol);
    piso.visible = ver;
    renderer.shadowMap.needsUpdate = true;
  };
}
