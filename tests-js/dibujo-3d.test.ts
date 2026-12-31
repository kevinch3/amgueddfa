/**
 * Two faults of drawing that no picture taken from the front shows, looked for in every place of Lugares and in the ships:
 * strokes that hang in the air (lineas-sueltas.ts) and faces that fight for the same plane (caras-encimadas.ts).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { crearContexto } from '../src/lib/lugares/motor-escena';
import { CARGAR } from '../src/lib/lugares/cargar';
import { montar as montarMimosa } from '../src/lib/barcos/mimosa';
import { montar as montarVesta } from '../src/lib/barcos/vesta';
import { carasEncimadas, type Encimada } from './caras-encimadas';
import { lineasSueltas, type Suelta } from './lineas-sueltas';

let escena: THREE.Scene | undefined;
const nada = () => {}, lienzo = () => ({ style: {}, addEventListener: nada, removeEventListener: nada, getRootNode: () => ({ addEventListener: nada, removeEventListener: nada }), clientWidth: 800, clientHeight: 600 });
// the scenes are built for real; only what paints pixels is a stand-in
vi.mock('three', async (real) => ({
  ...(await real<typeof THREE>()),
  WebGLRenderer: class {
    domElement = lienzo(); setPixelRatio = nada; setSize = nada;
    render(s: THREE.Scene) { escena = s; }
    setAnimationLoop(f: ((t: number) => void) | null) { f?.(0); }
  },
}));
const pincel: unknown = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 100 }) : k === 'getImageData' || k === 'createImageData' ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(4 * w * h) }) : () => pincel), set: () => true });
const etapa = () => ({ prepend: nada, clientWidth: 800, clientHeight: 600, classList: { toggle: nada, add: nada, remove: nada } }) as unknown as HTMLElement;

beforeAll(() => {
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pincel }) });
  vi.stubGlobal('Path2D', class {});
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  for (const o of ['ResizeObserver', 'IntersectionObserver']) vi.stubGlobal(o, class { observe = nada; });
});
afterAll(() => { vi.unstubAllGlobals(); });

const decir = (s: Suelta[]) => s.map((x) => `#${x.color} (${x.a.join(', ')}) → (${x.b.join(', ')})`);
const decirCaras = (s: Encimada[]) => s.map((x) => `${x.colores.map((c) => `#${c}`).join(' y ')} en (${x.en.join(', ')}) mirando a (${x.mira.join(', ')}), ${x.area} m²`);

describe('lineasSueltas', () => {
  const tinta = new THREE.LineBasicMaterial(), P = (...v: number[]) => new THREE.Vector3(...v);
  const muro = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(4, 4, 1), new THREE.MeshBasicMaterial())); return g; };
  const linea = (g: THREE.Group, ...pts: THREE.Vector3[]) => { g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), tinta)); return g; };
  it('takes a stroke drawn on a wall, and finds the same stroke a hand in front of it', () => {
    expect(lineasSueltas(linea(muro(), P(-1, 0, 0.51), P(1, 0, 0.51)))).toEqual([]);
    expect(lineasSueltas(linea(muro(), P(-1, 0, 0.82), P(1, 0, 0.82)))).toHaveLength(1);
  });
  it('takes a rope held at one end, and what hangs from it, but not a cross that only touches itself', () => {
    expect(lineasSueltas(linea(linea(muro(), P(0, 0, 0.5), P(0, 0, 3)), P(0, 0, 2), P(0, -1, 2)))).toEqual([]);
    expect(lineasSueltas(linea(linea(muro(), P(-1, 0, 1), P(1, 0, 1)), P(0, -1, 1), P(0, 1, 1)))).toHaveLength(2);
  });
  it('lets the lines of the land be: long, a little over the ground', () => {
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()));
    expect(lineasSueltas(linea(g, P(-20, 0.6, 0), P(20, 0.6, 5)))).toEqual([]);
    expect(lineasSueltas(linea(g, P(-20, 4, 0), P(20, 4, 5)))).toHaveLength(1);
    expect(lineasSueltas(linea(g, P(0, 0.6, 0), P(1, 0.6, 0)))).toHaveLength(2);
    const cortos = [0, 2, 4, 6].flatMap((x) => [P(x, 0.6, 20), P(x + 0.8, 0.6, 20)]);
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cortos), tinta)); // drawn together, still four short ones
    expect(lineasSueltas(g)).toHaveLength(6);
  });
});

describe('carasEncimadas', () => {
  const caja = (w: number, h: number, y: number, color: number) => new THREE.Mesh(new THREE.BoxGeometry(w, h, w).translate(0, y, 0), new THREE.MeshLambertMaterial({ color }));
  const grupo = (...m: THREE.Object3D[]) => new THREE.Group().add(...m);
  it('finds a coping whose top is level with the wall it covers, and takes one that stands above it', () => {
    const muro = () => caja(4, 4, 2, 0xcc6655);
    expect(carasEncimadas(grupo(muro(), caja(4.2, 0.2, 3.9, 0xe2a48a)))).toHaveLength(1);
    expect(carasEncimadas(grupo(muro(), caja(4.2, 0.2, 3.92, 0xe2a48a)))).toEqual([]);
  });
  it('finds it at any height, however each box was placed, and behind a row of windows', () => {
    for (let h = 2.005; h < 4; h += 0.05) {
      const tapa = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 4.2), new THREE.MeshLambertMaterial({ color: 0xe2a48a })); tapa.position.y = h - 0.1;
      expect(carasEncimadas(grupo(caja(4, h, h / 2, 0xcc6655), tapa)), String(h)).toHaveLength(1);
    }
    const frente = (color: number) => new THREE.Mesh(new THREE.BoxGeometry(10, 4, 1).translate(0, 2, 0), new THREE.MeshLambertMaterial({ color })), g = grupo(frente(0xcc6655), frente(0xe2a48a));
    for (const x of [-3.6, -1.67, 1.67, 3.6]) g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1.6, 0.06).translate(x, 2, 0.53), new THREE.MeshLambertMaterial({ color: 0x99aabb })));
    expect(carasEncimadas(g).filter((e) => e.mira[2] === 1)).toHaveLength(1);
  });
  it('lets be what nobody can tell apart or see: one colour, faces back to back, an overlap under a lid', () => {
    expect(carasEncimadas(grupo(caja(4, 4, 2, 0xcc6655), caja(4.2, 0.2, 3.9, 0xcc6655)))).toEqual([]);
    expect(carasEncimadas(grupo(caja(4, 4, 2, 0xcc6655), caja(4, 4, 6, 0xe2a48a)))).toEqual([]);
    expect(carasEncimadas(grupo(caja(4, 4, 2, 0xcc6655), caja(4.2, 0.2, 3.9, 0xe2a48a), caja(9, 9, 4, 0xffffff)))).toEqual([]);
  });
});

/** A landscape kilometres wide lifts its roads higher over its coarse ground. */
const ALZADAS: Record<string, number> = { 'valle-de-los-martires': 2.5 };

describe.each(Object.keys(CARGAR))('%s', (slug) => {
  let mundo: THREE.Object3D;
  beforeAll(async () => { const c = crearContexto(etapa()); (await CARGAR[slug]()).default(c); mundo = c.world; });
  it('has no stroke hanging in the air', () => { expect(decir(lineasSueltas(mundo, ALZADAS[slug]))).toEqual([]); });
  it('has no faces fighting for one plane', () => { expect(decirCaras(carasEncimadas(mundo))).toEqual([]); });
});

describe.each([['Mimosa', montarMimosa, ''], ['Vesta', montarVesta, ''], ['Vesta, cut open', montarVesta, 'abierto'], ['Vesta, under sail', montarVesta, 'velas']] as const)('the %s', (_, montar, vista) => {
  let barco: THREE.Object3D;
  beforeAll(() => { const e = montar(etapa(), nada); if (vista) e.ir(vista, true); barco = escena!.children.find((o) => o.children.some((g) => g.userData.id === 'velas'))!; });
  it('has no stroke hanging in the air', () => { expect(decir(lineasSueltas(barco))).toEqual([]); });
  it('has no faces fighting for one plane', () => { expect(decirCaras(carasEncimadas(barco))).toEqual([]); });
});
