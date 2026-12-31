/** The 3D view of a ship (src/lib/barcos/escena.ts): when it draws, when it rests, and what each view of the Vesta shows. Only what paints pixels is a stand-in. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as THREE from 'three';

let dibujos = 0, escena: THREE.Scene | undefined, cuadro: (t: number) => void = () => {}, aLaVista: (x: { isIntersecting: boolean }[]) => void = () => {}, menos = false;
const nada = () => {}, raiz = { dataset: {} as Record<string, string> };
const lienzo = () => ({ style: {}, addEventListener: nada, removeEventListener: nada, getRootNode: () => ({ addEventListener: nada, removeEventListener: nada }), clientWidth: 800, clientHeight: 640 });
vi.mock('three', async (real) => ({
  ...(await real<typeof THREE>()),
  WebGLRenderer: class {
    domElement = lienzo(); setPixelRatio = nada; setSize = nada;
    render(s: THREE.Scene) { escena = s; dibujos++; }
    setAnimationLoop(f: (t: number) => void) { cuadro = f; }
  },
}));
vi.stubGlobal('devicePixelRatio', 1);
vi.stubGlobal('document', { documentElement: raiz });
vi.stubGlobal('matchMedia', () => ({ get matches() { return menos; } }));
vi.stubGlobal('ResizeObserver', class { observe = nada; });
vi.stubGlobal('IntersectionObserver', class { constructor(f: typeof aLaVista) { aLaVista = f; } observe = nada; });
const { montar } = await import('../src/lib/barcos/vesta');
const etapa = () => ({ prepend: nada, clientWidth: 800, clientHeight: 640, classList: { toggle: nada } }) as unknown as HTMLElement;

const nube = () => escena!.children.find((o) => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry) as THREE.Mesh;
const humo = () => [...nube().geometry.attributes.sitio.array];
const grupo = (id: string) => escena!.children.flatMap((o) => o.children).find((g) => g.userData.id === id)!;
const pasar = (...ts: number[]) => { const n = dibujos; for (const t of ts) cuadro(t); return dibujos - n; };

describe('the view of the Vesta', () => {
  beforeEach(() => { menos = false; delete raiz.dataset.movimiento; dibujos = 0; });
  it('moves while she steams, and rests off screen', () => {
    montar(etapa(), nada);
    expect(pasar(0, 16)).toBe(2);
    const antes = humo();
    expect(pasar(900)).toBe(1);
    expect(humo()).not.toEqual(antes);
    aLaVista([{ isIntersecting: false }]);
    expect(pasar(1000, 2000)).toBe(0);
    aLaVista([{ isIntersecting: true }]);
    expect(pasar(3000)).toBe(1);
  });
  it.each([['the system', () => { menos = true; }], ['the setting of the site', () => { raiz.dataset.movimiento = 'reducido'; }]])('is one still picture when less motion is asked for by %s, even after loading', (_, pedir) => {
    const e = montar(etapa(), nada);
    pasar(0, 500);
    pedir();
    expect(pasar(1000)).toBe(1); // drawn once more, now still
    const quieta = humo();
    expect(pasar(2000, 9000)).toBe(0);
    expect(humo()).toEqual(quieta);
    e.ir('casco'); // no flight: one picture, there at once
    expect(pasar(9100, 9200)).toBe(1);
    expect(humo()).toEqual(quieta);
  });
  it('draws the cut hull once, without smoke or sea; the funnel keeps its smoke', () => {
    const e = montar(etapa(), nada);
    e.ir('abierto', true); pasar(0);
    expect(pasar(500, 900)).toBe(0);
    expect([nube().visible, grupo('bodega').visible, e.dentro('abierto')]).toEqual([false, true, true]);
    e.ir('maquinas', true);
    expect(pasar(1000, 1100)).toBe(2);
    expect(nube().visible).toBe(true);
    e.ir('barco', true); pasar(1200);
    expect([nube().visible, grupo('bodega').visible, e.dentro('barco')]).toEqual([true, false, false]);
  });
  it('sets the sails only to tell of the day they were set', () => {
    const e = montar(etapa(), nada);
    for (const [v, si] of [['barco', false], ['velas', true], ['casco', false], ['abierto', false]] as const) { e.ir(v, true); pasar(0); expect(grupo('izadas').visible, v).toBe(si); }
  });
});
