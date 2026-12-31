/**
 * The page of a ship: folded texts that open for a link, the bar of chapters, the voyage (the ship sails to the step
 * being read) and the 3D view, loaded only when the ship has a model. Without it every text and the numbered map are there.
 */
import { enCamino, pasoLeido, tramo } from '../lib/barcos/navegar';

const raiz = document.querySelector<HTMLElement>('[data-barco]');
const todos = <T extends Element>(sel: string, en: ParentNode = document) => [...en.querySelectorAll<T>(sel)];
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.movimiento === 'reducido';
/** The 3D models, by `modelo`: each brings three.js, so a page without one never asks for it. */
type Montar = typeof import('../lib/barcos/mimosa').montar;
const MODELOS: Record<string, () => Promise<{ montar: Montar }>> = { mimosa: () => import('../lib/barcos/mimosa'), vesta: () => import('../lib/barcos/vesta') };

/** Opens the folds around the target of the address, and goes to it. Browsers that do it alone find them open. */
function abrirAncla() {
  let id = '';
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const el = id ? document.getElementById(id) : null;
  let cerrado = false;
  for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) if (!d.open) d.open = cerrado = true;
  if (cerrado) el!.scrollIntoView();
}

/** Marks in the bar the chapter being read. */
function capitulos(barra: HTMLElement) {
  const enlaces = todos<HTMLAnchorElement>('a', barra);
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) for (const a of enlaces) if (a.hash === `#${e.target.id}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }, { rootMargin: '-30% 0px -69% 0px' });
  for (const s of todos('.capitulo')) io.observe(s);
}

/**
 * The voyage. The ship goes to a step when it is read, touched or named by the address, or with the buttons under the map. On a
 * phone the map is not beside the list: the ship waits, and sails to the furthest step read when the map comes back into view
 * (`pasoLeido`).
 */
function viaje(seccion: HTMLElement) {
  const mapa = seccion.querySelector<SVGSVGElement>('[data-pasos]')!, figura = mapa.closest('figure')!, pasos = todos<HTMLElement>('[data-paso]', seccion);
  const ruta = mapa.querySelector<SVGPathElement>('[data-ruta]')!, navegado = mapa.querySelector<SVGPathElement>('[data-navegado]')!, nave = mapa.querySelector<SVGGElement>('[data-nave]')!;
  const d = ruta.getAttribute('d')!, leyendo = seccion.querySelector<HTMLElement>('[data-leyendo]')!, antes = seccion.querySelector<HTMLButtonElement>('[data-antes]')!, sigue = seccion.querySelector<HTMLButtonElement>('[data-sigue]')!;
  const largos = (JSON.parse(mapa.dataset.pasos!) as number[]).map((k) => { ruta.setAttribute('d', tramo(d, k)); return ruta.getTotalLength(); }); // on the line in sight: a hidden one may not be measured
  const etiquetas = todos<SVGGElement>('[data-etiqueta]', mapa);
  /** The style sheet decides when the map stays beside the list. */
  const alLado = () => getComputedStyle(figura).position === 'sticky';
  let paso = 0, donde = largos[0], aLaVista = false, cuadro = 0, altura = scrollY;
  ruta.setAttribute('d', d);
  navegado.setAttribute('d', d);
  const poner = (l: number) => {
    donde = l; navegado.style.strokeDasharray = `${l} 1000`;
    const p = ruta.getPointAtLength(l); nave.setAttribute('transform', `translate(${p.x} ${p.y})`);
  };
  const navegar = () => {
    cancelAnimationFrame(cuadro);
    if (!aLaVista) return;
    for (const e of etiquetas) e.classList.toggle('aqui', e.dataset.etiqueta!.split(' ').includes(String(paso + 1)));
    const de = donde, a = largos[paso];
    if (de === a) return;
    if (quieto()) { poner(a); return; }
    const t0 = performance.now(), dura = Math.min(1800, 500 + Math.abs(a - de) * 25);
    const mover = (t: number) => { const k = (t - t0) / dura; poner(enCamino(de, a, k)); if (k < 1) cuadro = requestAnimationFrame(mover); };
    cuadro = requestAnimationFrame(mover);
  };
  const ir = (n: number, decir = false) => {
    if (n < 0 || n >= pasos.length) return;
    paso = n;
    leyendo.setAttribute('aria-live', decir ? 'polite' : 'off'); // said aloud only when a button asked for it
    const a = Object.assign(document.createElement('a'), { href: `#${pasos[n].id}`, textContent: pasos[n].querySelector('h3')!.textContent });
    leyendo.replaceChildren(`Paso ${n + 1} de ${pasos.length}: `, a);
    pasos.forEach((p, i) => { if (i === n) p.setAttribute('aria-current', 'step'); else p.removeAttribute('aria-current'); });
    antes.disabled = n === 0; sigue.disabled = n === pasos.length - 1;
    navegar();
  };
  antes.addEventListener('click', () => ir(paso - 1, true)); sigue.addEventListener('click', () => ir(paso + 1, true));
  pasos.forEach((p, i) => p.addEventListener('click', (e) => {
    const en = (e.target as Element).closest('a, summary');
    if (en && !en.matches('[data-al-mapa]')) return;
        ir(i);
  }));
  new IntersectionObserver((es) => { aLaVista = es.at(-1)!.isIntersecting; if (aLaVista) navegar(); }, { threshold: 0.35 }).observe(mapa);
  const lectura = new IntersectionObserver((es) => {
    const lado = alLado(), bajando = scrollY > altura;
    altura = scrollY;
    if (!lado && figura.getBoundingClientRect().bottom > innerHeight * 0.35) return; // looking at the map, not reading the list
    for (const e of es) if (e.isIntersecting) { const n = pasoLeido(paso, pasos.indexOf(e.target as HTMLElement), lado, bajando); if (n !== paso) ir(n); }
  }, { rootMargin: '-30% 0px -65% 0px' });
  for (const p of pasos) lectura.observe(p);
  const nombrado = () => { const n = pasos.findIndex((p) => `#${p.id}` === location.hash); if (n >= 0) ir(n); };
  addEventListener('hashchange', nombrado);
  poner(donde); ir(0); nombrado();
  seccion.classList.add('con-nave');
}

/** The 3D view. A part turns the ship and says where to read of it; the page never jumps by itself. */
function modelo(barco: HTMLElement, cargar: () => Promise<{ montar: Montar }>) {
  const partes = todos<HTMLAnchorElement>('[data-parte]', barco), vistas = todos<HTMLButtonElement>('[data-ver]', barco), dice = barco.querySelector<HTMLElement>('[data-tocado]')!, stage = barco.querySelector<HTMLElement>('[data-escena]')!;
  cargar().then(({ montar }) => {
    const escena = montar(stage, (id) => ver(id));
    function ver(id: string) {
      const parte = partes.find((p) => p.dataset.parte === id), dentro = escena.dentro(id);
      for (const p of partes) if (p === parte) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current');
      const suya = vistas.some((b) => b.dataset.ver === id) ? id : dentro ? 'abierto' : 'barco', general = vistas.find((b) => b.dataset.ver === id)?.dataset.dice;
      for (const b of vistas) b.setAttribute('aria-pressed', String(b.dataset.ver === suya));
      if (parte) dice.replaceChildren(`${parte.dataset.titulo}. `, Object.assign(document.createElement('a'), { href: parte.hash, textContent: 'Leer' }));
      else dice.textContent = general ?? 'Arrastrá para girar. Tocá una parte para saber más.';
      escena.ir(id);
    }
    /** The buttons are under the view: on a low screen it may be mostly out of sight when one is touched. */
    function asomar() {
      const { top, height } = stage.getBoundingClientRect(), barra = barco.querySelector('.capitulos')!.getBoundingClientRect().bottom;
      if (top < Math.max(barra, 0) - height * 0.25) stage.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' });
    }
    const lienzo = stage.querySelector('canvas')!;
    lienzo.setAttribute('role', 'img'); lienzo.setAttribute('aria-label', `${stage.querySelector('img')!.alt}${lienzo.tabIndex === 0 ? '. Con las flechas se gira; con más y menos se acerca y se aleja.' : ''}`);
    const invita = barco.querySelector<HTMLElement>('[data-invita]');
    if (invita) invita.textContent = invita.dataset.invita!; // now a part is looked at, not read
    barco.classList.add('en-3d'); ver('barco');
    for (const b of vistas) b.addEventListener('click', () => ver(b.dataset.ver!));
    for (const p of partes) p.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); ver(p.dataset.parte!); asomar(); });
    for (const b of todos<HTMLButtonElement>('[data-zoom]', barco)) b.addEventListener('click', () => escena.acercar(Number(b.dataset.zoom)));
  }).catch((e) => { console.error(e); dice.textContent = 'No se pudo dibujar el barco en 3D en este aparato. Esta es su imagen.'; });
}

if (raiz) {
  addEventListener('hashchange', abrirAncla);
  // the same link touched twice does not change the address
  raiz.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (a && a.hash === location.hash && !e.defaultPrevented) setTimeout(abrirAncla); });
  abrirAncla();
  capitulos(raiz.querySelector<HTMLElement>('.capitulos')!);
  // a mistake in the voyage leaves the numbered map and the list, and does not stop the 3D view
  const mar = raiz.querySelector<HTMLElement>('[data-viaje]')!;
  try { viaje(mar); } catch (e) { console.error(e); mar.classList.remove('con-nave'); mar.querySelector('[data-timon]')!.remove(); }
  const cargar = MODELOS[raiz.dataset.modelo ?? ''];
  if (cargar) modelo(raiz, cargar);
}
