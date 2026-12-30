// An issue of the press: the scan beside the text shows the page of the article being read. Without room for it
// (a phone) a link to a page (#p3) opens it large, as the page numbers do (scripts/lightbox.ts).
import { openLightbox } from './lightbox';

const visor = document.getElementById('np-paginas');
if (visor) {
  const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-movimiento') === 'reducido';
  let pagina = 1;
  /** Until the reader moves it, the scan keeps its page while the images above it load. */
  let nuestra = true;
  /** The article being read: what the reader did with the scan stands until the next one. */
  let articulo: Element | null = null;

  const poner = (suave: boolean) => {
    const hoja = document.getElementById(`p${pagina}`);
    if (hoja) visor.scrollTo({ top: hoja.offsetTop, behavior: suave && !reducido() ? 'smooth' : 'instant' });
  };
  /** Whether the reader has most of the page in front, or a screenful of it: then it is left where they put it. */
  const seVe = () => {
    const [v, h] = [visor, document.getElementById(`p${pagina}`)].map((x) => x!.getBoundingClientRect());
    return Math.min(v.bottom, h.bottom) - Math.max(v.top, h.top) > Math.min(v.height, h.height) / 2;
  };
  const ver = (el: Element | null | undefined, suave = true, enlace = false) => {
    const a = el?.closest<HTMLElement>('[data-pag]');
    const p = Number(a?.dataset.pag);
    if (!a || !p || (a === articulo && !enlace)) return;
    articulo = a;
    if (p === pagina && (nuestra || !document.getElementById(`p${p}`) || seVe())) return;
    pagina = p;
    nuestra = true;
    poner(suave);
  };
  visor.addEventListener('load', () => nuestra && poner(false), true);
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) visor.addEventListener(ev, () => { nuestra = false; }, { passive: true });

  // Which article is being read: the one that crosses a line near the top of the window.
  let llegada = false;
  const linea = new IntersectionObserver((vistos) => {
    for (const x of vistos) if (x.isIntersecting && !llegada) ver(x.target);
  }, { rootMargin: '-15% 0px -84% 0px' });
  for (const a of document.querySelectorAll('[data-pag]')) linea.observe(a);
  document.addEventListener('tts:lee', (ev) => ver(ev.target as Element));

  // A link to an article shows its page, also when the article is too near the end to reach that line.
  const llegar = () => {
    const el = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    const hoja = /^#p\d+$/.test(location.hash) ? el : null;
    llegada = Boolean(el);
    if (hoja && !visor.getClientRects().length) openLightbox(hoja.querySelector('a')!);
    else if (hoja) pagina = Number(hoja.id.slice(1));
    else ver(el, false, true);
  };
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { llegada = false; }, { passive: true, capture: true });
  addEventListener('hashchange', llegar);
  llegar();
}
