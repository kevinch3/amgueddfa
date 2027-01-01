/**
 * Southern-hemisphere celestial dome (#605) for the 3D views at night.
 * Projects a compact catalog of real bright stars (including Crux / Southern Cross,
 * Alpha & Beta Centauri, Sirius, Canopus, Achernar, Scorpius and Orion) for a given
 * southern latitude (default: Trelew / Chubut valley, −43.3°).
 *
 * Mobile budget: 1 sky-gradient dome mesh + 1 `THREE.Points` draw call for all stars.
 */
import * as THREE from 'three';

const RAD = Math.PI / 180;

export interface Estrella {
  /** Right ascension in hours (0..24). */
  ra: number;
  /** Declination in degrees (−90..+90). */
  dec: number;
  /** Apparent visual magnitude (lower = brighter). */
  mag: number;
  /** Optional tint hex (spectral colour, kept subtle). */
  color?: number;
}

export interface Horizontal {
  /** Altitude above the horizon in degrees (−90..+90). */
  altura: number;
  /** Azimuth clockwise from North in degrees (0..360). */
  azimut: number;
}

/**
 * Converts equatorial coordinates (RA in hours, Dec in degrees) to horizontal coordinates
 * (altitude, azimuth clockwise from North) for an observer at `latitud` and local sidereal
 * time `lstHoras`. Pure function, tested in Node without WebGL.
 */
export function ecuatorialAHorizontal(raHoras: number, decDeg: number, lstHoras: number, latitud = -43.3): Horizontal {
  const H = ((lstHoras - raHoras) * 15) * RAD;
  const dec = decDeg * RAD;
  const lat = latitud * RAD;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const y = -Math.cos(dec) * Math.sin(H);
  const x = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H);
  const az = ((Math.atan2(y, x) / RAD) + 360) % 360;
  return { altura: alt / RAD, azimut: az };
}

/**
 * Curated bright southern-hemisphere star catalog (J2000 rounded, plenty for a sky dome).
 * Crux (Acrux, Mimosa, Gacrux, Imai, Ginan) and the Pointers (α/β Centauri) lead the sky.
 */
export const ESTRELLAS_SUR: readonly Estrella[] = [
  // Crux (Southern Cross)
  { ra: 12.443, dec: -63.099, mag: 0.77, color: 0xcfe0ff }, // Acrux (α Cru)
  { ra: 12.795, dec: -59.689, mag: 1.25, color: 0xc9dcff }, // Mimosa (β Cru)
  { ra: 12.519, dec: -57.113, mag: 1.63, color: 0xffd2a8 }, // Gacrux (γ Cru)
  { ra: 12.252, dec: -58.749, mag: 2.79, color: 0xcfe0ff }, // Imai (δ Cru)
  { ra: 12.353, dec: -60.401, mag: 3.59, color: 0xffe2be }, // Ginan (ε Cru)
  // Pointers & Centaurus
  { ra: 14.660, dec: -60.834, mag: -0.01, color: 0xfff0d4 }, // Alpha Centauri
  { ra: 14.064, dec: -60.373, mag: 0.61, color: 0xc9dcff }, // Hadar (β Cen)
  { ra: 14.111, dec: -36.370, mag: 2.06, color: 0xffdfb8 }, // Menkent
  { ra: 13.665, dec: -53.466, mag: 2.30, color: 0xcfe0ff }, // ε Cen
  { ra: 13.926, dec: -47.288, mag: 2.55, color: 0xcfe0ff }, // ζ Cen
  { ra: 12.972, dec: -48.960, mag: 2.17, color: 0xe8eeff }, // γ Cen
  // Carina / Vela / Puppis (False Cross & southern Milky Way)
  { ra: 6.399, dec: -52.696, mag: -0.72, color: 0xf4f6ff }, // Canopus
  { ra: 9.220, dec: -69.717, mag: 1.68, color: 0xe6eeff }, // Miaplacidus
  { ra: 8.375, dec: -59.510, mag: 1.86, color: 0xffe2c0 }, // Avior
  { ra: 8.745, dec: -54.709, mag: 1.96, color: 0xd8e6ff }, // δ Vel
  { ra: 9.133, dec: -43.433, mag: 2.21, color: 0xffcda0 }, // λ Vel
  { ra: 9.368, dec: -55.011, mag: 2.47, color: 0xcfe0ff }, // κ Vel
  { ra: 8.159, dec: -47.337, mag: 1.78, color: 0xc9dcff }, // γ Vel
  { ra: 10.229, dec: -61.332, mag: 3.30, color: 0xcfe0ff }, // q Car
  { ra: 10.716, dec: -64.394, mag: 2.74, color: 0xdde8ff }, // θ Car
  { ra: 8.059, dec: -40.003, mag: 2.25, color: 0xd8e6ff }, // Naos (ζ Pup)
  // Canis Major & Orion
  { ra: 6.752, dec: -16.716, mag: -1.46, color: 0xdceaff }, // Sirius
  { ra: 6.977, dec: -28.972, mag: 1.50, color: 0xc9dcff }, // Adhara
  { ra: 7.140, dec: -26.393, mag: 1.84, color: 0xfff2dc }, // Wezen
  { ra: 7.402, dec: -29.303, mag: 2.45, color: 0xd0e2ff }, // Aludra
  { ra: 5.242, dec: -8.202, mag: 0.12, color: 0xcfe2ff }, // Rigel
  { ra: 5.919, dec: 7.407, mag: 0.50, color: 0xffbfa0 }, // Betelgeuse
  { ra: 5.419, dec: 6.350, mag: 1.64, color: 0xcfe0ff }, // Bellatrix
  { ra: 5.533, dec: -0.299, mag: 2.23, color: 0xc9dcff }, // Mintaka
  { ra: 5.603, dec: -1.202, mag: 1.70, color: 0xc9dcff }, // Alnilam
  { ra: 5.679, dec: -1.943, mag: 1.77, color: 0xc9dcff }, // Alnitak
  { ra: 5.796, dec: -9.670, mag: 2.06, color: 0xc9dcff }, // Saiph
  // Eridanus, Piscis Austrinus, Grus, Pavo, Triangulum Australe
  { ra: 1.629, dec: -57.237, mag: 0.46, color: 0xc9dcff }, // Achernar
  { ra: 22.961, dec: -29.622, mag: 1.16, color: 0xe6eeff }, // Fomalhaut
  { ra: 22.137, dec: -46.961, mag: 1.74, color: 0xd0e2ff }, // Alnair (α Gru)
  { ra: 22.711, dec: -46.885, mag: 2.10, color: 0xffcba0 }, // Tiaki (β Gru)
  { ra: 20.427, dec: -56.735, mag: 1.94, color: 0xc9dcff }, // Peacock (α Pav)
  { ra: 16.811, dec: -69.028, mag: 1.92, color: 0xffd0a0 }, // Atria (α TrA)
  { ra: 15.919, dec: -63.431, mag: 2.85, color: 0xf4f0e6 }, // β TrA
  { ra: 15.315, dec: -68.680, mag: 2.89, color: 0xe8eeff }, // γ TrA
  { ra: 20.289, dec: -56.517, mag: 3.10, color: 0xffe4c4 }, // β Pav
  { ra: 0.438, dec: -42.306, mag: 2.39, color: 0xffd8b0 }, // Ankaa (α Phe)
  // Scorpius & Sagittarius
  { ra: 16.490, dec: -26.432, mag: 0.96, color: 0xffb894 }, // Antares
  { ra: 17.560, dec: -37.104, mag: 1.63, color: 0xc9dcff }, // Shaula
  { ra: 17.622, dec: -42.998, mag: 1.87, color: 0xf4f0e0 }, // Sargas
  { ra: 16.836, dec: -34.293, mag: 2.29, color: 0xffd8b0 }, // ε Sco
  { ra: 17.202, dec: -43.239, mag: 2.41, color: 0xd0e2ff }, // η Sco
  { ra: 16.005, dec: -22.622, mag: 2.32, color: 0xc9dcff }, // Dschubba
  { ra: 16.091, dec: -19.805, mag: 2.62, color: 0xc9dcff }, // Graffias
  { ra: 17.708, dec: -39.030, mag: 2.41, color: 0xffe6cc }, // κ Sco
  { ra: 18.403, dec: -34.385, mag: 1.85, color: 0xcfe0ff }, // Kaus Australis
  { ra: 18.921, dec: -26.297, mag: 2.02, color: 0xc9dcff }, // Nunki
  // Aquila, Pegasus, Taurus, Leo, Virgo, Procyon
  { ra: 19.846, dec: 8.868, mag: 0.76, color: 0xeef2ff }, // Altair
  { ra: 7.655, dec: 5.225, mag: 0.34, color: 0xfff4e0 }, // Procyon
  { ra: 4.599, dec: 16.509, mag: 0.85, color: 0xffc89e }, // Aldebaran
  { ra: 10.139, dec: 11.967, mag: 1.35, color: 0xdceaff }, // Regulus
  { ra: 13.420, dec: -11.161, mag: 0.97, color: 0xcfe0ff }, // Spica
  { ra: 11.818, dec: 14.572, mag: 2.14, color: 0xeef2ff }, // Denebola
  { ra: 12.263, dec: -17.542, mag: 2.59, color: 0xcfe0ff }, // Gienah (γ Crv)
  { ra: 12.573, dec: -23.397, mag: 2.65, color: 0xffe0bc }, // β Crv
  { ra: 9.460, dec: -8.659, mag: 1.98, color: 0xffd2a8 }, // Alphard
  // Musca, Chamaeleon, Apus, Tucana, Indus
  { ra: 12.619, dec: -69.136, mag: 2.69, color: 0xc9dcff }, // α Mus
  { ra: 12.771, dec: -68.108, mag: 3.05, color: 0xc9dcff }, // β Mus
  { ra: 11.531, dec: -63.019, mag: 3.13, color: 0xffd8b0 }, // λ Mus
  { ra: 22.309, dec: -60.260, mag: 2.86, color: 0xffcfa0 }, // α Tuc
  { ra: 20.626, dec: -47.292, mag: 3.11, color: 0xffe0bc }, // α Ind
  { ra: 17.518, dec: -49.876, mag: 2.85, color: 0xffd2a8 }, // α Ara
  { ra: 17.422, dec: -55.530, mag: 2.85, color: 0xffcfa0 }, // β Ara
  { ra: 18.043, dec: -50.092, mag: 3.67, color: 0xffe2be }, // θ Ara
  { ra: 15.053, dec: -47.120, mag: 2.68, color: 0xd0e2ff }, // β Lup
  { ra: 14.699, dec: -47.388, mag: 2.30, color: 0xc9dcff }, // α Lup
  { ra: 15.585, dec: -41.167, mag: 2.78, color: 0xcfe0ff }, // γ Lup
  { ra: 11.062, dec: -58.975, mag: 3.15, color: 0xffd6ae }, // χ Car
];

/** Deterministic PRNG (Mulberry32) so background faint stars are stable across renders. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function crearTexturaDomo(): THREE.CanvasTexture | null {
  if (typeof globalThis.document?.createElement !== 'function') return null;
  const w = 512, h = 256;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  // Vertical midnight gradient: deep navy zenith fading softly to dusk slate at the horizon
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#09101f');
  grad.addColorStop(0.32, '#0e172c');
  grad.addColorStop(0.49, '#19243b');
  grad.addColorStop(0.54, '#141a26');
  grad.addColorStop(1.0, '#0e1118');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Delicate diagonal Milky Way band positioned so it arcs visibly above the horizon behind buildings
  ctx.save();
  ctx.translate(w * 0.56, h * 0.41);
  ctx.rotate(-0.42);
  const mw = ctx.createRadialGradient(0, 0, 6, 0, 0, w * 0.34);
  mw.addColorStop(0.0, 'rgba(205, 220, 248, 0.24)');
  mw.addColorStop(0.45, 'rgba(170, 192, 232, 0.11)');
  mw.addColorStop(1.0, 'rgba(120, 145, 200, 0.0)');
  ctx.scale(1.35, 0.32);
  ctx.fillStyle = mw;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface Cielo {
  grupo: THREE.Group;
  mostrar: (ver: boolean) => void;
  mover: (centro: THREE.Vector3) => void;
}

/**
 * Builds the night sky dome (`radio` metres) with real southern stars rotated so Crux
 * sits prominently above the horizon opposite the viewer's opening side.
 */
export function crearCielo(o: { radio?: number; latitud?: number; lstHoras?: number; eje?: number; giroY?: number } = {}): Cielo {
  const { radio = 650, latitud = -43.3, lstHoras = 12.6, eje = 0, giroY = 0 } = o;
  const grupo = new THREE.Group();
  grupo.visible = false;
  grupo.renderOrder = -10;

  // Gradient + Milky Way sky sphere (falls back to flat midnight colour in headless tests)
  const texDomo = crearTexturaDomo();
  const domoMat = new THREE.MeshBasicMaterial(
    texDomo
      ? { map: texDomo, side: THREE.BackSide, depthWrite: false, fog: false }
      : { color: 0x0e172c, side: THREE.BackSide, depthWrite: false, fog: false },
  );
  const domo = new THREE.Mesh(new THREE.SphereGeometry(radio, 24, 16), domoMat);
  domo.frustumCulled = false;
  grupo.add(domo);

  // Single `Points` draw call combining catalogued bright stars + subtle faint background dust
  const r = radio * 0.96;
  const faintCount = 460;
  const total = ESTRELLAS_SUR.length + faintCount;
  const pos = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const tmp = new THREE.Color();
  let idx = 0;

  const pushStar = (altDeg: number, azDeg: number, brightness: number, hex = 0xf4f6ff) => {
    const alt = altDeg * RAD;
    const az = azDeg * RAD;
    const e = eje * RAD;
    const E = Math.sin(az) * Math.cos(alt);
    const N = Math.cos(az) * Math.cos(alt);
    const x = E * Math.cos(e) + N * Math.sin(e);
    const z = E * Math.sin(e) - N * Math.cos(e);
    const y = Math.sin(alt);
    pos[idx * 3] = x * r;
    pos[idx * 3 + 1] = y * r;
    pos[idx * 3 + 2] = z * r;
    tmp.setHex(hex).multiplyScalar(brightness);
    col[idx * 3] = tmp.r;
    col[idx * 3 + 1] = tmp.g;
    col[idx * 3 + 2] = tmp.b;
    idx++;
  };

  for (const s of ESTRELLAS_SUR) {
    const h = ecuatorialAHorizontal(s.ra, s.dec, lstHoras, latitud);
    if (h.altura < 2) continue;
    // Scale apparent magnitude nicely into 0.45..1.0 brightness
    const b = THREE.MathUtils.clamp(1.08 - s.mag * 0.17, 0.45, 1.0);
    pushStar(h.altura, h.azimut, b, s.color ?? 0xf4f6ff);
  }

  const rand = rng(4303);
  for (let i = 0; i < faintCount; i++) {
    // Biased into the lower sky band (3..44°) so stars frame the horizon views clearly
    const u = rand();
    const alt = 3 + Math.pow(u, 1.15) * 76;
    const az = rand() * 360;
    const b = 0.28 + rand() * 0.44;
    pushStar(alt, az, b, rand() > 0.35 ? 0xdde6ff : 0xffe8cc);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, idx * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, idx * 3), 3));

  const mat = new THREE.PointsMaterial({
    size: 2.5,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    fog: false,
  });

  const estrellas = new THREE.Points(geo, mat);
  estrellas.frustumCulled = false;
  grupo.add(estrellas);
  grupo.rotation.y = giroY;

  return {
    grupo,
    mostrar(ver: boolean) { grupo.visible = ver; },
    mover(centro: THREE.Vector3) { grupo.position.copy(centro); },
  };
}
