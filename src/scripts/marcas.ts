/**
 * An issue opened from a search (`?q=pugh#a12`): the word is marked in that article, the page goes to the first
 * one that is the word as typed, and a notice says what is marked and takes the marks away. The word is the reader's own text: it only
 * reaches the page as text, never as HTML. What is marked: lib/marcas.ts.
 */
import { t } from '../lib/i18n';
import { marcar, trozos, type Lado } from '../lib/marcas';
import { conPalabra, escribirPalabra, palabraDe } from '../lib/palabra';
import { queryTerms } from '../lib/video-search';

/** Letters of the word the notice repeats. */
const LARGO = 60;

/** What the search reads of an article, as the read-aloud does (scripts/tts-ui.ts): its headline and its paragraphs. */
const textosDe = (articulo: Element) => [...articulo.querySelectorAll<HTMLElement>('h3 > [lang], p[lang]')];

/** The language an article was printed in, when it stands beside its translation. */
const impresoEn = (articulo: Element) => /\bnp-de-(\w+)/.exec(articulo.className)?.[1];

function ladoDe(el: HTMLElement, impreso: string | undefined): Lado {
  if (!impreso || el.matches('.np-uno')) return 'ambos';
  return el.lang === impreso ? 'original' : 'traduccion';
}

/** Marks the ranges, in order; `ir` is the first piece of the range to go to. */
function ponerMarcas(el: HTMLElement, rangos: [number, number][], ir?: number): { marcas: HTMLElement[]; ir?: HTMLElement } {
  const nodos: Text[] = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) nodos.push(w.currentNode as Text);
  // From the last one back: cutting a node leaves what is before it in place.
  const lugares = trozos(nodos.map((n) => n.length), rangos);
  const marcas = [...lugares].reverse().map(({ nodo, desde, hasta }) => {
    const marca = document.createElement('mark');
    const trozo = nodos[nodo].splitText(desde);
    trozo.splitText(hasta - desde);
    trozo.replaceWith(marca);
    marca.append(trozo);
    return marca;
  }).reverse();
  return { marcas, ir: marcas[lugares.findIndex((x) => x.rango === ir)] };
}

function quitarMarcas(marcas: HTMLElement[]): void {
  for (const m of marcas) {
    const padre = m.parentNode;
    m.replaceWith(...m.childNodes);
    padre?.normalize();
  }
}

function aviso(texto: string): HTMLElement {
  const caja = document.createElement('div');
  caja.className = 'np-marcas';
  caja.dataset.ttsIgnore = '';
  const p = document.createElement('p');
  p.setAttribute('role', 'status');
  caja.append(p);
  // A live region is read when its text changes, not when it arrives already written.
  requestAnimationFrame(() => { p.textContent = texto; });
  return caja;
}

/** The mark the reader meets first: the site's language may come first by CSS, whatever the order in the HTML. */
function primera(marcas: HTMLElement[]): HTMLElement {
  const lugar = (m: HTMLElement) => m.closest<HTMLElement>('[lang]')!.getBoundingClientRect();
  return marcas.reduce((a, b) => {
    const [x, y] = [lugar(a), lugar(b)];
    return y.top < x.top - 1 || (Math.abs(y.top - x.top) <= 1 && y.left < x.left) ? b : a;
  });
}

/** Takes the page to the mark again, while it is still settling (llevarA). */
let encuadrar = () => {};

/**
 * Keeps the notice in view while the article is read, whole if it is small beside the window, and only its button if
 * not (large text, a phone on its side). Its height goes to the CSS, so that nothing scrolled to ends up under it.
 */
function fijar(caja: HTMLElement): () => void {
  const raiz = document.documentElement;
  const medir = () => {
    caja.classList.remove('np-suelta');
    const alta = caja.offsetHeight > innerHeight / 4;
    caja.classList.toggle('np-suelta', alta);
    raiz.style.setProperty('--marcas-alto', `${(alta ? caja.querySelector('button')! : caja).offsetHeight}px`);
    encuadrar();
  };
  let cuadro = 0;
  const luego = () => {
    cancelAnimationFrame(cuadro);
    cuadro = requestAnimationFrame(medir);
  };
  const mira = new ResizeObserver(luego);
  for (const x of caja.children) mira.observe(x);
  addEventListener('resize', luego);
  return () => {
    mira.disconnect();
    removeEventListener('resize', luego);
    cancelAnimationFrame(cuadro);
    raiz.style.removeProperty('--marcas-alto');
  };
}

/** Where the reader was, kept with this step of the history when they leave. */
const LUGAR = 'marcasY';

/**
 * Takes the page to a mark, and again while what is above it settles (pictures, the labels of another language),
 * until the reader moves. After Back or a reload, to where the reader was: the browser looks for that place by
 * counting the paragraphs before it, and the notice, put in later, throws the count off.
 */
function llevarA(marca: HTMLElement): void {
  addEventListener('pagehide', () => history.replaceState({ ...history.state, [LUGAR]: scrollY }, ''));
  const como = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
  const vuelve = como === 'back_forward' || como === 'reload';
  const y: unknown = history.state?.[LUGAR];
  if (vuelve && typeof y !== 'number') return;
  const ir = () => (vuelve ? scrollTo({ top: y as number, behavior: 'instant' }) : marca.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const mira = new ResizeObserver(ir);
  const soltar = () => {
    encuadrar = () => {};
    mira.disconnect();
    removeEventListener('load', ir);
  };
  encuadrar = ir;
  mira.observe(document.body);
  addEventListener('load', ir);
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, soltar, { once: true, passive: true, capture: true });
  setTimeout(soltar, 4000);
  ir();
}

function destino(): Element | null {
  try {
    return document.getElementById(decodeURIComponent(location.hash.slice(1)));
  } catch {
    return null; // an anchor that is not one
  }
}

/** The word leaves the address, and the language links with it: a reload, or another language, does not bring the marks back. */
function olvidar(): void {
  escribirPalabra('');
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-idioma]')) a.setAttribute('href', conPalabra(a.getAttribute('href')!, ''));
}

const bajoTitulo = (articulo: Element, caja: HTMLElement) => (articulo.querySelector('.np-meta') ?? articulo.querySelector('h3')!).after(caja);
const corta = (q: string) => (q.length > LARGO ? `${q.slice(0, LARGO)}…` : q);

/** What is shown now: its article, if it is one, and how to take it away. */
let puesto: { articulo?: Element; quitar: () => void } | null = null;

/** Marks the word in an article, with its notice; the mark to go to, or null when the article does not have it. */
function marcarEn(articulo: Element, consulta: string): HTMLElement | null {
  const q = corta(consulta);
  const impreso = impresoEn(articulo);
  const els = textosDe(articulo);
  const { textos, formas, parecidas, solo } = marcar(els.map((el) => ({ texto: el.textContent ?? '', lado: ladoDe(el, impreso), lang: el.lang })), consulta);
  if (!textos.length) return null;
  const hechas = textos.map(({ i, rangos, ir }) => ponerMarcas(els[i], rangos, ir));

  // Which half the reader sees first (the page's CSS): only the other one needs saying.
  const suyo = document.documentElement.lang.split('-')[0] === impreso ? 'original' : 'traduccion';
  const caja = aviso([
    parecidas.length ? t('prensa.marcas.parecido', { q, formas: parecidas.join(', ') }) : t('prensa.marcas.palabra', { q }),
    solo && solo !== suyo ? t(`prensa.marcas.en_${solo}`) : '',
    formas.length ? t('prensa.marcas.formas', { formas: formas.join(', ') }) : '',
  ].filter(Boolean).join(' '));
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'btn-link';
  boton.textContent = t('prensa.marcas.quitar');
  caja.append(boton);
  bajoTitulo(articulo, caja);
  const soltar = fijar(caja);
  puesto = {
    articulo,
    quitar: () => {
      soltar();
      quitarMarcas(hechas.flatMap((x) => x.marcas));
      caja.remove();
      puesto = null;
    },
  };
  boton.addEventListener('click', () => {
    puesto?.quitar();
    olvidar();
    const titulo = articulo.querySelector<HTMLElement>('h3');
    titulo?.setAttribute('tabindex', '-1');
    titulo?.focus({ preventScroll: true });
  });
  return primera(hechas.flatMap((x) => x.ir ?? []));
}

function empezar(): void {
  const consulta = palabraDe(location.search);
  const columna = document.querySelector('.np-texto');
  if (!columna || !queryTerms(consulta).length) return;
  const decir = (caja: HTMLElement, articulo?: Element | null) => {
    if (articulo) bajoTitulo(articulo, caja);
    else columna.prepend(caja);
    puesto = { articulo: articulo ?? undefined, quitar: () => { caja.remove(); puesto = null; } };
  };

  const pagina = /^#p(\d+)$/.exec(location.hash);
  if (pagina && destino()) {
    decir(aviso(t('prensa.marcas.en_imagen', { q: corta(consulta), n: pagina[1] })));
    return;
  }

  const pedido = destino()?.closest('.np-articulo');
  const articulos = pedido ? [pedido] : [...document.querySelectorAll('.np-articulo')];
  if (!articulos.length) return;
  for (const articulo of articulos) {
    const marca = marcarEn(articulo, consulta);
    if (marca) {
      llevarA(marca);
      return;
    }
  }
  decir(aviso(t('prensa.marcas.no_esta', { q: corta(consulta) })), pedido);
}

/**
 * Another article of the same issue, from its index or with Back: the marks go with the reader if it has the word.
 * If not, the word leaves the address, which would otherwise promise it there. The page stays at that article's
 * headline, as the link says.
 */
function cambiar(): void {
  const articulo = destino()?.closest('.np-articulo');
  if (!articulo || articulo === puesto?.articulo) return;
  const alto = () => articulo.getBoundingClientRect().top;
  const antes = alto();
  encuadrar = () => {};
  puesto?.quitar();
  const consulta = palabraDe(location.search);
  if (consulta && !marcarEn(articulo, consulta)) olvidar();
  // The notice taken from an article above this one moved it.
  scrollBy({ top: alto() - antes, behavior: 'instant' });
}

empezar();
// Back to an address with the word from one without it is no hashchange: more than the anchor differs.
for (const ev of ['hashchange', 'popstate']) addEventListener(ev, cambiar);
