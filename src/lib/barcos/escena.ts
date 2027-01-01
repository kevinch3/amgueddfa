/**
 * The 3D view of a ship, whichever she is: her canvas, light and sea, the flight from one part to another, the cut hull, what
 * a finger touches and the rest when nobody looks. The shape of each ship, her cameras and what moves in her are her own
 * (`mimosa.ts`, `vesta.ts`): she hands them over as a `Modelo`.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { esOscuro } from '../lectura';
import { crearCielo } from '../lugares/cielo';
import type { Mar } from '../lugares/mar';
import { mecer, type Ola } from '../lugares/olas';
import { haciaElSol, type Sol } from '../lugares/sol';

const T = THREE;
/** `dentro`: whether a view opens the hull. */
export interface Escena { ir: (vista: string, ya?: boolean) => void; acercar: (factor: number) => void; dentro: (vista: string) => boolean }
/** Each view: what it looks at, and from where. */
export type Vistas = Record<string, [number[], number[]]>;
/** One picture: `s` seconds (0 for who asked for less motion), and `ya` when nothing should be on its way: the first, or a still one. */
export interface Cuadro { s: number; vista: string; abierto: boolean; quieto: boolean; ya: boolean }

export interface Modelo {
  ship: THREE.Object3D; eslora: number; manga: number;
  vistas: Vistas;
  /** The views that open the hull. */
  adentro: Set<string>;
  /** How many times further than its view the camera goes on a square canvas, by view. */
  encuadre: (vista: string) => number;
  camara: { cerca: number; lejos: number; min: number; max: number; polo: number };
  /** The sun, how far its light stands, and the ship's heading (degrees clockwise from north). */
  sol: { sol: Sol; lejos: number; rumbo: number };
  agua: Mar; olas: Ola[];
  /** A steady heel, radians. */
  inclina?: number;
  /** What goes with her in the scene and is not the ship: birds, smoke. */
  aparte?: THREE.Object3D[];
  /** Shows what a view shows; the sea and the colour behind are the scene's. */
  abrir: (abierto: boolean, vista: string) => void;
  /** Whether what was touched counts: a hull cut by a plane is still there for the ray. */
  cuenta?: (h: THREE.Intersection, abierto: boolean) => boolean;
  /** The part a touched group (`userData.id`) belongs to, if one can be looked at. */
  parte: (id: string) => string | undefined;
  /** Whether the picture changes by itself. If not, it is drawn only when the camera moves or the view changes. */
  vive: (c: Pick<Cuadro, 'abierto' | 'quieto'>) => boolean;
  mover?: (c: Cuadro) => void;
  /** Whether who looks wants stillness, asked again on every frame: the site's own setting changes without loading the page. */
  quieto: () => boolean;
  /** Whether the turn glides on after the finger leaves it. */
  desliza: (quieto: boolean) => boolean;
  /** Planes that cut some of her materials. */
  recorta?: boolean;
  /** Arrows turn her, plus and minus bring her closer. */
  teclado?: boolean;
}

/** Builds the view in `stage` and lets the ship be turned; `tocar` is told which part was touched. */
export function montarBarco(stage: HTMLElement, tocar: (id: string) => void, crear: () => Modelo): Escena {
  const ren = new T.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 2)); stage.prepend(ren.domElement);
  const lienzo = ren.domElement, CIELO = new T.Color(0xe9eee9), PAPEL = new T.Color(0xf3efe6), PAPEL_NOCHE = new T.Color(0x16191f);
  const { ship, eslora, manga, vistas, adentro, encuadre, camara, sol: luz, agua, olas, inclina = 0, aparte = [], abrir, cuenta, parte, vive, mover, quieto, desliza, recorta, teclado } = crear();
  const scene = new T.Scene(); scene.background = CIELO;
  const cam = new T.PerspectiveCamera(30, 1, camara.cerca, camara.lejos), ctl = new OrbitControls(cam, lienzo);
  Object.assign(ctl, { enableDamping: desliza(quieto()), minDistance: camara.min, maxDistance: camara.max, maxPolarAngle: camara.polo, enablePan: false, enableZoom: false }); // the wheel and a vertical swipe belong to the page; buttons bring it closer
  lienzo.style.touchAction = 'pan-y'; if (recorta) ren.localClippingEnabled = true;
  const amb = new T.AmbientLight(0xffffff, 1.95); scene.add(amb);
  const sol = new T.DirectionalLight(0xfff4e0, 1.55); sol.position.set(...haciaElSol(luz.sol, 90 - luz.rumbo)).multiplyScalar(luz.lejos); scene.add(sol);
  // Southern celestial dome (#605) & warm on-board deck lanterns (0 shadow casters for mobile perf)
  const cieloNocturno = crearCielo({ radio: Math.min(camara.lejos * 0.85, 650), latitud: -43.3 });
  scene.add(cieloNocturno.grupo);
  const faroles = new T.Group();
  const farolMat = new T.MeshBasicMaterial({ color: 0xffd79a });
  const farolGeo = new T.SphereGeometry(0.18, 8, 6);
  const farolSpots: T.PointLight[] = [];
  for (const fx of [-eslora * 0.28, 0, eslora * 0.28]) {
    const fl = new T.PointLight(0xffcb82, 26, eslora * 0.9, 1.5);
    fl.position.set(fx, 4.6, 0);
    farolSpots.push(fl);
    const bulb = new T.Mesh(farolGeo, farolMat);
    bulb.position.copy(fl.position);
    faroles.add(fl, bulb);
  }
  faroles.visible = false;
  ship.add(faroles);
  scene.add(ship, agua.grupo, ...aparte);

  let oscuro = false;
  const pintarFondo = () => {
    cieloNocturno.mostrar(oscuro && !abierto);
    scene.background = abierto ? (oscuro ? PAPEL_NOCHE : PAPEL) : (oscuro ? null : CIELO);
  };
  const aplicarTema = (next: boolean) => {
    oscuro = next;
    agua.tema(next);
    faroles.visible = next;
    if (next) {
      amb.color.setHex(0x63789c); amb.intensity = 0.82;
      sol.color.setHex(0x9ab4e0); sol.intensity = 0.65;
    } else {
      amb.color.setHex(0xffffff); amb.intensity = 1.95;
      sol.color.setHex(0xfff4e0); sol.intensity = 1.55;
    }
    pintarFondo();
    pedir();
  };

  /* ---- camera, opening, touch ---- */
  let abierto = false, actual = 'barco', pinta = true, primero = true, antes = quieto(), vuelo: { t0: number; a0: THREE.Vector3; b0: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3 } | null = null;
  const pedir = () => { pinta = true; };
  function ir(vista: string, ya = false) {
    actual = vista in vistas ? vista : 'barco';
    const [t, p] = vistas[actual], a = new T.Vector3(t[0], t[1], t[2]), b = new T.Vector3(p[0], p[1], p[2]).sub(a).multiplyScalar(Math.max(1, encuadre(actual) / cam.aspect)).add(a);
    abierto = adentro.has(actual); agua.grupo.visible = !abierto; pintarFondo(); abrir(abierto, actual);
    if (ya || quieto()) { ctl.target.copy(a); cam.position.copy(b); vuelo = null; } else vuelo = { t0: performance.now(), a0: ctl.target.clone(), b0: cam.position.clone(), a, b };
    pedir();
  }
  const rayo = new T.Raycaster(), pt = new T.Vector2(); let desde: [number, number] | null = null;
  const tocado = (e: PointerEvent): string | undefined => {
    const r = lienzo.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rayo.setFromCamera(pt, cam);
    const visibles = ship.children.filter((g) => g.visible), h = rayo.intersectObjects(visibles, true).find((x) => (x.object as THREE.Mesh).isMesh && (!cuenta || cuenta(x, abierto)));
    for (let o: THREE.Object3D | null = h?.object ?? null; o; o = o.parent) if (o.userData.id) return parte(o.userData.id);
  };
  lienzo.addEventListener('pointerdown', (e) => { desde = [e.clientX, e.clientY]; vuelo = null; });
  lienzo.addEventListener('pointerup', (e) => { if (!desde || Math.hypot(e.clientX - desde[0], e.clientY - desde[1]) > 6) return; const id = tocado(e); if (id) tocar(id); });
  lienzo.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) stage.classList.toggle('sobre', Boolean(tocado(e))); });
  ctl.addEventListener('change', pedir);
  const acercar = (f: number) => { const a = ctl.target.clone(), d = cam.position.clone().sub(a), l = T.MathUtils.clamp(d.length() * f, ctl.minDistance, ctl.maxDistance); vuelo = { t0: performance.now() - (quieto() ? 1100 : 600), a0: a, b0: cam.position.clone(), a, b: a.clone().add(d.setLength(l)) }; };
  if (teclado) {
    const giros: Record<string, [number, number]> = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, -0.09], ArrowDown: [0, 0.09] };
    lienzo.tabIndex = 0;
    lienzo.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key in giros) { e.preventDefault(); vuelo = null; const s = new T.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)); s.theta += giros[e.key][0]; s.phi = T.MathUtils.clamp(s.phi + giros[e.key][1], 0.15, camara.polo); cam.position.copy(ctl.target).add(new T.Vector3().setFromSpherical(s)); pedir(); }
      else if (e.key === '+' || e.key === '=') acercar(0.75); else if (e.key === '-') acercar(1.33);
    });
  }
  const medir = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pedir(); };
  new ResizeObserver(medir).observe(stage); medir(); ir('barco', true);
  // Follow site dark mode + optional local Día / Noche toggle inside the ship viewer
  let overrideModo: boolean | null = null;
  const raizBarco = (stage as { closest?: (s: string) => Element | null }).closest?.('.escena') ?? stage.parentElement ?? globalThis.document;
  const modoBtns = raizBarco && typeof raizBarco.querySelectorAll === 'function' ? [...raizBarco.querySelectorAll<HTMLButtonElement>('[data-modo-barco]')] : [];
  const notaNoche = raizBarco && typeof raizBarco.querySelector === 'function' ? raizBarco.querySelector<HTMLElement>('[data-nota-noche-barco]') : null;
  const sincronizarModo = (osc: boolean) => {
    aplicarTema(osc);
    for (const b of modoBtns) b.setAttribute('aria-pressed', String((b.dataset.modoBarco === 'noche') === osc));
    if (notaNoche) notaNoche.hidden = !osc;
  };
  sincronizarModo(esOscuro());
  for (const b of modoBtns) b.addEventListener('click', () => { overrideModo = b.dataset.modoBarco === 'noche'; sincronizarModo(overrideModo); });
  const alTema = () => { if (overrideModo === null) sincronizarModo(esOscuro()); };
  globalThis.document?.addEventListener?.('amg:tema', alTema);
  if (typeof globalThis.matchMedia === 'function') globalThis.matchMedia('(prefers-color-scheme: dark)')?.addEventListener?.('change', alTema);
  let cerca = true; new IntersectionObserver(([x]) => { cerca = x.isIntersecting; pedir(); }).observe(stage); // off screen it rests
  ren.setAnimationLoop((t) => {
    if (!cerca) return;
    const q = quieto(); if (q !== antes) { antes = q; ctl.enableDamping = desliza(q); pedir(); }
    if (vuelo) { const k = Math.min(1, (t - vuelo.t0) / 1100), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; ctl.target.lerpVectors(vuelo.a0, vuelo.a, e); cam.position.lerpVectors(vuelo.b0, vuelo.b, e); if (k >= 1) vuelo = null; pedir(); }
    ctl.update();
    if (!pinta && !vive({ abierto, quieto: q })) return;
    pinta = false;
    // it rides the swell it is drawn on; cut open, or for who asked for less motion, it stands still
    const s = q ? 0 : t / 1000, m = abierto || q ? null : mecer(olas, eslora, manga, s);
    ship.position.y = m?.alza ?? 0; ship.rotation.set((m?.balanceo ?? 0) + inclina * Number(!abierto), 0, m?.cabeceo ?? 0); agua.mover(s);
    mover?.({ s, vista: actual, abierto, quieto: q, ya: primero || q }); primero = false;
    ren.render(scene, cam);
  });
  return { ir, acercar, dentro: (v) => adentro.has(v) };
}
