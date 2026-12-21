/** The page `scripts/lugares_capturas.mjs` opens: one place, mounted as on the site, driven from outside. */
import { montar } from '../src/lib/lugares/motor-vista';
import { CARGAR } from '../src/lib/lugares/cargar';
import type { Contexto } from '../src/lib/lugares/motor-escena';

const slug = new URLSearchParams(location.search).get('lugar')!;
(async () => {
  const construir = (await CARGAR[slug]()).default;
  let ctx!: Contexto, vistas: string[] = [];
  const t0 = performance.now();
  const m = montar(document.querySelector<HTMLElement>('[data-stage]')!, document.querySelector<HTMLElement>('[data-panel]')!, (c) => {
    ctx = c;
    const s = construir(c);
    s.animar = undefined; // still pictures: two runs must give the same frame
    queueMicrotask(() => { vistas = Object.keys(s.vistas); });
    return s;
  });
  const listo = performance.now() - t0;
  await new Promise((r) => setTimeout(r, 0));
  (window as unknown as Record<string, unknown>).__lugar = {
    vistas, listo,
    ir: (v: string) => m.irVista(v, 0.001),
    cuenta: () => { const i = ctx.renderer.info.render; return { dibujos: i.calls, triangulos: i.triangles, lineas: i.lines }; },
    objetos: () => m.objetos.map((o) => ({ id: o.id, hits: o.hits.length })),
  };
})();
