/**
 * Search in the text of the press: type a word, get the issues that print it, each with the
 * passages where it is and a link to the article. On a title's page it searches that title;
 * on /buscar/ (tab «Prensa», ?en=prensa) every open title. The year files arrive a few at a
 * time, oldest first, and results grow as they do.
 * Data: /prensa/datos/texto/ (lib/prensa-search-data.ts). Matching: lib/prensa-search.ts.
 */
import { contentLang, intlLocales, locale, t } from '../lib/i18n';
import { url } from '../lib/paths';
import { fechaLarga } from '../lib/fechas-prensa';
import { enlaceHallazgo, searchYear, yearKey, type NumeroHits, type Passage, type SearchYear, type SearchYearEntry } from '../lib/prensa-search';
import { escribirPalabra, palabraDe } from '../lib/palabra';
import { claveDe } from '../lib/prensa-rotulos';
import { queryTerms } from '../lib/video-search';

/** Passages shown per issue and issues per year before "Ver más". */
const LINES = 3;
const ISSUES = 8;
const PARALLEL = 3;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(url(path));
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Where the reader was in the results, kept with this step of the history when they leave: a link and its height in the window. */
const LUGAR = 'prensaLugar';
type Lugar = { href: string; y: number };

/** `abierto`: one of the rest is where the reader was, so they are shown at once. */
function more<T>(rest: T[], add: (x: T) => Node, into: HTMLElement, abierto: (x: T) => boolean): HTMLButtonElement | null {
  if (!rest.length) return null;
  if (rest.some(abierto)) {
    into.append(...rest.map(add));
    return null;
  }
  const b = el('button', 'btn-link small', t('videos.buscar.mas', { n: rest.length }));
  b.type = 'button';
  b.addEventListener('click', () => {
    const nodes = rest.map(add);
    into.append(...nodes);
    b.remove();
    (nodes[0] as HTMLElement | undefined)?.querySelector<HTMLElement>('a')?.focus();
  });
  return b;
}

function issueRow(coleccion: string, r: NumeroHits, q: string, vuelta: string | undefined): HTMLLIElement {
  const enlace = (h: Passage) => enlaceHallazgo(url(`${coleccion}/${r.numero}/`), q, h);
  const li = el('li', 'pb-numero');
  const head = el('p', 'vb-titulo');
  const fecha = fechaLarga(r.numero, intlLocales());
  const title = el('a', undefined, r.cab ? `${r.cab}, ${fecha}` : fecha);
  title.href = enlace(r.hits[0]);
  head.append(title, ' ', el('span', 'vb-n muted small', t('prensa.buscar.pasajes', { n: r.total })));
  const list = el('ol', 'vb-momentos');
  const line = (h: Passage) => {
    const item = el('li');
    const a = el('a');
    a.href = enlace(h);
    if (h.auto) {
      // Automatic text is searched but not shown: the hit opens the page image.
      a.append(el('span', 'rep-t pb-p', t('prensa.pagina', { n: h.p })), el('span', 'vb-w muted', t('prensa.buscar.en_imagen')));
      item.append(a);
      return item;
    }
    const w = el('span', 'vb-w');
    const lang = contentLang(h.lang);
    if (lang) w.lang = lang;
    let pos = 0;
    for (const [from, to] of h.marks) {
      w.append(h.text.slice(pos, from), el('mark', undefined, h.text.slice(from, to)));
      pos = to;
    }
    w.append(h.text.slice(pos));
    a.append(el('span', 'rep-t pb-p', t('prensa.pagina', { n: h.p })), w);
    item.append(a);
    return item;
  };
  list.append(...r.hits.slice(0, LINES).map(line));
  li.append(head, list);
  const rest = more(r.hits.slice(LINES), line, list, (h) => enlace(h) === vuelta);
  if (rest) li.append(rest);
  return li;
}

function setup(root: HTMLElement): void {
  const input = root.querySelector<HTMLInputElement>('[data-vb-q]')!;
  const status = root.querySelector<HTMLElement>('[data-vb-estado]')!;
  const out = root.querySelector<HTMLElement>('[data-vb-resultados]')!;
  const note = root.querySelector<HTMLElement>('[data-vb-nota]'); // only where automatic text is searched
  const clave = (k: string) => claveDe('recortes' in root.dataset, k);
  const own = root.dataset.coleccion ?? '';
  const all = !own;

  let wanted: SearchYearEntry[] | null = null;
  const loaded = new Map<string, SearchYear>();
  let failed = 0;
  let loading: Promise<void> | null = null;
  let timer = 0;

  /** Whether the word in the address is this box's: on /buscar/ only while its tab is open. */
  const activa = () => !all || new URLSearchParams(location.search).get('en') === 'prensa';

  /** Back or a reload builds the results again, year by year and from the top: the place the reader left is held meanwhile. */
  let vuelta: Lugar | null = null;
  let abierto: HTMLAnchorElement | null = null;
  const soltar = () => {
    if (!vuelta) return;
    vuelta = null;
    history.scrollRestoration = 'auto';
  };
  const enlaces = () => [...out.querySelectorAll<HTMLAnchorElement>('.pb-numero a')];
  function sostener(): void {
    const a = vuelta && enlaces().find((x) => x.getAttribute('href') === vuelta!.href);
    if (a) scrollBy({ top: a.getBoundingClientRect().top - vuelta!.y, behavior: 'instant' });
  }
  addEventListener('pagehide', () => {
    if (!activa()) return;
    // The first link with that address: an issue's title and several passages may share it.
    const href = (abierto?.isConnected ? abierto : enlaces().find((x) => x.getBoundingClientRect().top >= 0))?.getAttribute('href');
    const a = enlaces().find((x) => x.getAttribute('href') === href);
    history.replaceState({ ...history.state, [LUGAR]: href && a ? { href, y: a.getBoundingClientRect().top } : undefined }, '');
  });
  out.addEventListener('click', (ev) => { abierto = (ev.target as Element).closest('a'); });

  function load(): Promise<void> {
    loading ??= (async () => {
      const index = (await getJson<SearchYearEntry[]>('prensa/datos/texto/indice.json')) ?? [];
      wanted = index.filter((e) => all || e.coleccion === own);
      const queue = [...wanted];
      const worker = async () => {
        for (let e = queue.shift(); e; e = queue.shift()) {
          const data = await getJson<SearchYear>(`prensa/datos/texto/${yearKey(e.coleccion, e.year)}.json`);
          if (data && Array.isArray(data.numeros)) loaded.set(yearKey(e.coleccion, e.year), data);
          else failed++;
          run();
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      run();
      soltar();
    })();
    return loading;
  }

  function run(): void {
    const q = input.value.trim();
    // The word goes in the address, so that Back, a reload and a shared link bring it with its results.
    if (activa()) escribirPalabra(q);
    out.replaceChildren();
    if (note) note.hidden = true;
    if (!queryTerms(q).length) {
      status.textContent = '';
      return;
    }
    if (!wanted) {
      status.textContent = t('prensa.buscar.cargando');
      return;
    }
    let passages = 0;
    let issues = 0;
    for (const e of wanted) {
      const data = loaded.get(yearKey(e.coleccion, e.year));
      const found = data ? searchYear(data, q, undefined, locale()) : [];
      if (!found.length) continue;
      issues += found.length;
      passages += found.reduce((n, r) => n + r.total, 0);
      const list = el('ul', 'vb-videos');
      const row = (r: NumeroHits) => issueRow(e.coleccion, r, q, vuelta?.href);
      list.append(...found.slice(0, ISSUES).map(row));
      const group = el('section', 'vb-edicion');
      const h = el('h2');
      const a = el('a', undefined, `${t(`festivales.${e.coleccion}`)} ${e.year}`);
      a.href = url(`${e.coleccion}/${e.year}/`);
      h.append(a, ' ', el('span', 'muted small', e.n === found.length ? '' : `${found.length}/${e.n}`));
      group.append(h, list);
      const rest = more(found.slice(ISSUES), row, list, (r) => r.hits.some((h) => enlaceHallazgo(url(`${e.coleccion}/${r.numero}/`), q, h) === vuelta?.href));
      if (rest) group.append(rest);
      out.append(group);
    }
    const pending = wanted.length - loaded.size - failed;
    const parts = [
      issues ? t(clave('buscar.resultados'), { n: passages, numeros: issues }) : pending ? '' : t(clave('buscar.sin_resultados'), { q }),
      pending ? t('prensa.buscar.progreso', { n: loaded.size + failed, total: wanted.length }) : '',
      !pending && failed ? t('prensa.buscar.error') : '',
    ];
    status.textContent = parts.filter(Boolean).join(' · ');
    if (note) note.hidden = !issues;
    sostener();
    // Every year read: «Documentos» can say how many there are (pages/buscar.astro).
    if (!pending && !failed) {
      Object.assign(root.dataset, { q, n: passages });
      root.dispatchEvent(new Event('prensa:total'));
    }
  }

  input.addEventListener('focus', () => void load(), { once: true });
  input.addEventListener('input', () => {
    void load();
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 200);
  });
  root.querySelector('[data-vb-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    window.clearTimeout(timer);
    run();
  });

  root.hidden = false;
  // /buscar/?q=cadair&en=prensa arrives with its query; so does a title's page (/prensa/y-drafod/?q=cadair).
  const palabra = palabraDe(location.search);
  if (palabra && activa()) input.value = palabra;
  if (input.value.trim()) {
    const lugar = (history.state as Record<string, unknown> | null)?.[LUGAR] as Lugar | undefined;
    if (palabra && activa() && lugar) {
      vuelta = lugar;
      history.scrollRestoration = 'manual';
      for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, soltar, { once: true, passive: true, capture: true });
    }
    void load();
    run();
  }
}

for (const root of document.querySelectorAll<HTMLElement>('[data-pbuscar]')) setup(root);
