/** The page `scripts/lugares_capturas.mjs` opens: one place, mounted as on the site, driven from outside. */
import { montar } from '../src/lib/lugares/motor-vista';
import { CARGAR } from '../src/lib/lugares/cargar';
import type { Contexto } from '../src/lib/lugares/motor-escena';
import { VISTAS, type NombreVista } from '../src/lib/lugares/tipos';

const slug = new URLSearchParams(location.search).get('lugar')!;
(async () => {
  const construir = (await CARGAR[slug]()).default;
  let ctx!: Contexto;
  const t0 = performance.now();
  const m = montar(document.querySelector<HTMLElement>('[data-stage]')!, document.querySelector<HTMLElement>('[data-panel]')!, (c) => {
    ctx = c;
    const s = construir(c);
    s.animar = undefined; // still pictures: two runs must give the same frame
    return s;
  });
  const listo = performance.now() - t0;
  if (new URLSearchParams(location.search).get('sombras')) m.verSombras(true);
  await new Promise((r) => setTimeout(r, 0));
  (window as unknown as Record<string, unknown>).__lugar = {
    vistas: Object.keys(VISTAS), listo,
    ir: (v: NombreVista) => m.irVista(v, 0.001),
    cuenta: () => { const i = ctx.renderer.info.render; return { dibujos: i.calls, triangulos: i.triangles, lineas: i.lines }; },
    objetos: () => m.objetos.map((o) => ({ id: o.id, hits: o.hits.length })),
  };
})();
