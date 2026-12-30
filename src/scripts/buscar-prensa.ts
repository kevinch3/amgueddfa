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
import { searchYear, yearKey, type NumeroHits, type Passage, type SearchYear, type SearchYearEntry } from '../lib/prensa-search';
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

function more<T>(rest: T[], add: (x: T) => Node, into: HTMLElement): HTMLButtonElement | null {
  if (!rest.length) return null;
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

function issueRow(coleccion: string, r: NumeroHits): HTMLLIElement {
  const page = url(`${coleccion}/${r.numero}/`);
  // An issue is a page built once: its address carries the language as ?l=, before the anchor.
  const at = (n: number) => `${page}#a${n}`;
  const li = el('li', 'pb-numero');
  const head = el('p', 'vb-titulo');
  const fecha = fechaLarga(r.numero, intlLocales());
  const title = el('a', undefined, r.cab ? `${r.cab}, ${fecha}` : fecha);
  title.href = r.hits[0].auto ? `${page}#p${r.hits[0].p}` : at(r.hits[0].n);
  head.append(title, ' ', el('span', 'vb-n muted small', t('prensa.buscar.pasajes', { n: r.total })));
  const list = el('ol', 'vb-momentos');
  const line = (h: Passage) => {
    const item = el('li');
    const a = el('a');
    a.href = h.auto ? `${page}#p${h.p}` : at(h.n);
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
  const rest = more(r.hits.slice(LINES), line, list);
  if (rest) li.append(rest);
  return li;
}

function setup(root: HTMLElement): void {
  const input = root.querySelector<HTMLInputElement>('[data-vb-q]')!;
  const status = root.querySelector<HTMLElement>('[data-vb-estado]')!;
  const out = root.querySelector<HTMLElement>('[data-vb-resultados]')!;
  const note = root.querySelector<HTMLElement>('[data-vb-nota]')!;
  const own = root.dataset.coleccion ?? '';
  const all = !own;

  let wanted: SearchYearEntry[] | null = null;
  const loaded = new Map<string, SearchYear>();
  let failed = 0;
  let loading: Promise<void> | null = null;
  let timer = 0;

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
    })();
    return loading;
  }

  function run(): void {
    const q = input.value.trim();
    if (all) {
      const p = new URLSearchParams(location.search);
      if (p.get('en') === 'prensa' && (p.get('q') ?? '') !== q) {
        if (q) p.set('q', q);
        else p.delete('q');
        history.replaceState(history.state, '', `${location.pathname}?${p}`);
      }
    }
    out.replaceChildren();
    note.hidden = true;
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
      const row = (r: NumeroHits) => issueRow(e.coleccion, r);
      list.append(...found.slice(0, ISSUES).map(row));
      const group = el('section', 'vb-edicion');
      const h = el('h2');
      const a = el('a', undefined, `${t(`festivales.${e.coleccion}`)} ${e.year}`);
      a.href = url(`${e.coleccion}/${e.year}/`);
      h.append(a, ' ', el('span', 'muted small', e.n === found.length ? '' : `${found.length}/${e.n}`));
      group.append(h, list);
      const rest = more(found.slice(ISSUES), row, list);
      if (rest) group.append(rest);
      out.append(group);
    }
    const pending = wanted.length - loaded.size - failed;
    const parts = [
      issues ? t('prensa.buscar.resultados', { n: passages, numeros: issues }) : pending ? '' : t('prensa.buscar.sin_resultados', { q }),
      pending ? t('prensa.buscar.progreso', { n: loaded.size + failed, total: wanted.length }) : '',
      !pending && failed ? t('prensa.buscar.error') : '',
    ];
    status.textContent = parts.filter(Boolean).join(' · ');
    note.hidden = !issues;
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
  const p = new URLSearchParams(location.search);
  if (p.get('q') && (!all || p.get('en') === 'prensa')) input.value = p.get('q')!;
  if (input.value.trim()) {
    void load();
    run();
  }
}

for (const root of document.querySelectorAll<HTMLElement>('[data-pbuscar]')) setup(root);
