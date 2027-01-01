/**
 * Day / Night controller for 3D place scenes (#605).
 *
 * At night:
 * - Shows the southern-hemisphere celestial dome (`cielo.ts`) instead of the flat day sky.
 * - Reverses dark ink outlines into crisp light slate/ivory edges so buildings and neighbouring
 *   footprints remain legible against the dark ground.
 * - Dims ambient light into cool midnight blue and turns on warm directional facade floodlights
 *   aimed from low in front of the building (derived from `sitio.vistas.frente`).
 *
 * Mobile budget: max 1 shadow-casting light (the primary facade floodlight); the fill floodlight
 * and cool moonlight cast no shadow.
 */
import * as THREE from 'three';
import { crearCielo } from './cielo';
import type { Contexto } from './motor-escena';
import type { Sitio } from './tipos';

export const COLOR_NOCHE = {
  CIELO_DIA: 0xfaf8f3,
  PAPEL_NOCHE: 0x16191f,
  INK_NOCHE: 0xd8d4ca,
  SOFT_NOCHE: 0x6f7989,
  RULE_NOCHE: 0x3b4352,
  PANEL_NOCHE: 0xa69480,
  FILL_NOCHE: 0x9aa0aa,
  ROOF_NOCHE: 0x5c6472,
  BASE_NOCHE: 0x454b56,
  LUZ_CALIDA: 0xffd296,
  LUNA: 0x8ea8d4,
  AMBIENTE_NOCHE: 0x5d7091,
} as const;

interface MatBackup { mat: THREE.Material; color: THREE.Color }

/** Computes the ground position of the primary and fill facade floodlights from the opening view. */
export function posicionesReflectores(target: THREE.Vector3, frentePos: THREE.Vector3, alto = 3.5) {
  const dir = frentePos.clone().sub(target);
  dir.y = 0;
  if (dir.lengthSq() < 1e-4) dir.set(1, 0, 1);
  const dist = THREE.MathUtils.clamp(dir.length() * 0.52, 10, 26);
  dir.normalize();
  const lado = new THREE.Vector3(-dir.z, 0, dir.x);
  const lateral = Math.min(dist * 0.42, 8.5);
  const focoA = target.clone().addScaledVector(dir, dist).addScaledVector(lado, lateral).setY(Math.max(0.7, target.y * 0.16));
  const focoB = target.clone().addScaledVector(dir, dist * 0.95).addScaledVector(lado, -lateral).setY(Math.max(0.7, target.y * 0.16));
  const blanco = target.clone().setY(Math.max(2.0, alto));
  return { focoA, focoB, blanco };
}

export interface Noche {
  aplicar: (oscuro: boolean) => void;
  esOscuro: () => boolean;
  /** The light that currently casts shadows when `Sombras` is checked. */
  luzSombra: () => THREE.DirectionalLight | THREE.SpotLight;
}

export function crearNoche(c: Contexto, sitio: Sitio): Noche {
  const { scene, world, papel, sol, ambient, wallMat, roofMat, baseMat, inkLine, softLine, ruleLine, panelLine, rotulos } = c;
  const { CIELO_DIA, PAPEL_NOCHE, INK_NOCHE, SOFT_NOCHE, RULE_NOCHE, PANEL_NOCHE, LUZ_CALIDA, LUNA, AMBIENTE_NOCHE } = COLOR_NOCHE;

  // Save daytime colours once before anything is swapped
  const dayWall = wallMat.color.clone();
  const dayRoof = roofMat.color.clone();
  const dayBase = baseMat.color.clone();
  const dayInk = inkLine.color.clone();
  const daySoft = softLine.color.clone();
  const dayRule = ruleLine.color.clone();
  const dayPanel = panelLine.color.clone();
  const dayPapel = (papel.material as THREE.MeshBasicMaterial).color.clone();
  const dayAmbColor = ambient.color.clone();
  const dayAmbInt = ambient.intensity;
  const daySolColor = sol.color.clone();
  const daySolInt = sol.intensity;
  const daySolPos = sol.position.clone();

  // Capture per-site bespoke lines & unlit flat patches created via `detalle.ts` or direct `new`
  const lineasExtra: MatBackup[] = [];
  const planosExtra: MatBackup[] = [];
  const vistos = new Set<THREE.Material>([inkLine, softLine, ruleLine, panelLine, wallMat, roofMat, baseMat, papel.material as THREE.Material]);
  const luma = (col: THREE.Color) => 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;

  world.traverse((obj) => {
    const line = obj as THREE.Line;
    if (line.isLine || (obj as THREE.LineSegments).isLineSegments) {
      const m = line.material;
      if (m instanceof THREE.LineBasicMaterial && !vistos.has(m)) {
        vistos.add(m);
        if (luma(m.color) < 0.55) lineasExtra.push({ mat: m, color: m.color.clone() });
      }
      return;
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material instanceof THREE.MeshBasicMaterial && !vistos.has(mesh.material) && !mesh.material.map && !mesh.material.transparent) {
      vistos.add(mesh.material);
      if (luma(mesh.material.color) > 0.35) planosExtra.push({ mat: mesh.material, color: mesh.material.color.clone() });
    }
  });

  // Southern celestial dome centred around the front view's target
  const t = sitio.vistas.frente.target;
  const p = sitio.vistas.frente.pos;
  const targetV = new THREE.Vector3(t.x, t.y, t.z);
  const posV = new THREE.Vector3(p.x, p.y, p.z);
  const eje = sitio.eje ?? sitio.relieve?.eje ?? 0;
  const cielo = crearCielo({ radio: 650, latitud: -43.3, eje });
  cielo.mover(new THREE.Vector3(t.x, 0, t.z));
  scene.add(cielo.grupo);

  // Warm directional facade floodlights aimed upward from low in front of the building
  const { focoA, focoB, blanco } = posicionesReflectores(targetV, posV, Math.max(2.6, t.y + 0.8));
  const reflectorA = new THREE.SpotLight(LUZ_CALIDA, 0, 95, Math.PI / 3.4, 0.72, 1.35);
  reflectorA.position.copy(focoA);
  reflectorA.target.position.copy(blanco);
  reflectorA.visible = false;
  scene.add(reflectorA, reflectorA.target);

  const reflectorB = new THREE.SpotLight(LUZ_CALIDA, 0, 85, Math.PI / 3.2, 0.82, 1.45);
  reflectorB.position.copy(focoB);
  reflectorB.target.position.copy(blanco);
  reflectorB.visible = false;
  scene.add(reflectorB, reflectorB.target);

  let oscuro = false;
  const tmp = new THREE.Color();

  function aplicar(next: boolean) {
    oscuro = next;
    cielo.mostrar(next);
    scene.background = next ? null : new THREE.Color(CIELO_DIA);

    // Core context materials
    inkLine.color.copy(next ? tmp.setHex(INK_NOCHE) : dayInk);
    softLine.color.copy(next ? tmp.setHex(SOFT_NOCHE) : daySoft);
    ruleLine.color.copy(next ? tmp.setHex(RULE_NOCHE) : dayRule);
    panelLine.color.copy(next ? tmp.setHex(PANEL_NOCHE) : dayPanel);
    (papel.material as THREE.MeshBasicMaterial).color.copy(next ? tmp.setHex(PAPEL_NOCHE) : dayPapel);

    // Keep lit architectural materials slightly cooler/neutral so warm floodlights pop nicely
    wallMat.color.copy(next ? dayWall.clone().multiplyScalar(0.82) : dayWall);
    roofMat.color.copy(next ? dayRoof.clone().multiplyScalar(0.62) : dayRoof);
    baseMat.color.copy(next ? dayBase.clone().multiplyScalar(0.66) : dayBase);

    // Per-site dark ink lines -> lightened slate; bright flat ground planes -> darkened tint
    for (const { mat, color } of lineasExtra) {
      const m = mat as THREE.LineBasicMaterial;
      if (next) {
        m.color.copy(color).lerp(new THREE.Color(INK_NOCHE), 0.72);
      } else {
        m.color.copy(color);
      }
    }
    for (const { mat, color } of planosExtra) {
      const m = mat as THREE.MeshBasicMaterial;
      if (next) {
        m.color.copy(color).multiplyScalar(0.24).lerp(new THREE.Color(PAPEL_NOCHE), 0.25);
      } else {
        m.color.copy(color);
      }
    }

    // Text sprites (`rotulo`) drawn with white glyphs -> tinted ink by day, light ivory by night
    for (const { sp, italic } of rotulos) {
      sp.material.color.setHex(next ? (italic ? 0x9aa3b2 : 0xd8d4ca) : (italic ? 0x4d5557 : 0x22282b));
    }

    // Lighting rig
    if (next) {
      ambient.color.setHex(AMBIENTE_NOCHE);
      ambient.intensity = 0.64;
      sol.color.setHex(LUNA);
      sol.intensity = 0.44;
      sol.position.copy(daySolPos);
      reflectorA.visible = true;
      reflectorB.visible = true;
      reflectorA.intensity = 48;
      reflectorB.intensity = 30;
    } else {
      ambient.color.copy(dayAmbColor);
      ambient.intensity = dayAmbInt;
      sol.color.copy(daySolColor);
      sol.intensity = daySolInt;
      sol.position.copy(daySolPos);
      reflectorA.visible = false;
      reflectorB.visible = false;
      reflectorA.intensity = 0;
      reflectorB.intensity = 0;
    }
  }

  return {
    aplicar,
    esOscuro: () => oscuro,
    luzSombra: () => (oscuro ? reflectorA : sol),
  };
}
