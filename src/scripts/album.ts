/**
 * The album's two menus (/eisteddfod/): which festival, kept in the address (?e=trevelin) so Back and
 * links work, and a jump to a decade. The page is complete without them; this only shows less of it.
 */
type Vista = [href: string, texto: string, imagen: string | null];

const album = document.querySelector<HTMLElement>('[data-album]');
const menus = album?.querySelector<HTMLFormElement>('[data-album-menus]');
const grupo = menus?.querySelector<HTMLSelectElement>('[data-album-grupo]');
const epoca = menus?.querySelector<HTMLSelectElement>('[data-album-epoca]');

/** A year's link, names and image, as the page was built ('') or for one festival. */
const todos = new Map<HTMLElement, Vista>();

function show(li: HTMLElement, [href, texto, imagen]: Vista): void {
  li.querySelector('a')!.href = href;
  li.querySelector('.quien')!.textContent = texto;
  const img = li.querySelector('img');
  if (!img) return;
  img.hidden = !imagen;
  if (imagen && img.getAttribute('src') !== imagen) img.src = imagen;
  li.querySelector<HTMLElement>('.sin')!.hidden = Boolean(imagen);
}

function filter(g: string): void {
  for (const [li, all] of todos) {
    li.hidden = Boolean(g) && !li.dataset.grupos!.split(' ').includes(g);
    if (li.hidden || !li.dataset.vistas) continue;
    show(li, g ? (JSON.parse(li.dataset.vistas) as Record<string, Vista>)[g] : all);
  }
  for (const li of album!.querySelectorAll<HTMLElement>('[data-vacio]')) li.hidden = Boolean(g);
  for (const s of album!.querySelectorAll<HTMLElement>('[data-epoca]')) {
    s.hidden = !s.querySelector('[data-ano]:not([hidden])');
    const o = epoca!.querySelector<HTMLOptionElement>(`option[value="${s.dataset.epoca}"]`);
    if (o) o.hidden = o.disabled = s.hidden;
  }
}

/** The filter named in the address, or all when it names none this page knows. */
function fromAddress(): string {
  const g = new URLSearchParams(location.search).get('e') ?? '';
  return [...grupo!.options].some((o) => o.value === g) ? g : '';
}

if (album && menus && grupo && epoca) {
  for (const li of album.querySelectorAll<HTMLElement>('[data-ano]')) {
    todos.set(li, [li.querySelector('a')!.getAttribute('href')!, li.querySelector('.quien')!.textContent!, li.querySelector('img')?.getAttribute('src') ?? null]);
  }
  const apply = () => {
    grupo.value = fromAddress();
    if (grupo.value || todos.size) filter(grupo.value);
  };
  menus.hidden = false;
  menus.addEventListener('submit', (e) => e.preventDefault());
  grupo.addEventListener('change', () => {
    const to = new URL(location.href);
    if (grupo.value) to.searchParams.set('e', grupo.value);
    else to.searchParams.delete('e');
    to.hash = '';
    history.pushState(null, '', to);
    filter(grupo.value);
  });
  epoca.addEventListener('change', () => {
    const h = document.getElementById(`d${epoca.value}`);
    epoca.value = '';
    h?.scrollIntoView();
    h?.focus({ preventScroll: true });
  });
  addEventListener('popstate', apply);
  apply();
  // The menus pushed the page down after the browser had gone to the #decade it was asked for.
  if (/^#d\d{4}$/.test(location.hash)) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
