/**
 * The Lugares hub on the client: the filters, the link between the map and the list, and the open card.
 * The map, the list and every card are static HTML; this only adds behaviour on top.
 */

/** Which items a filter shows ('todos', a tipo, or 'destacado'); an unknown filter shows all. */
export function filtrar(items: { tipo: string; destacado: boolean }[], filtro: string): boolean[] {
  return items.map((i) => {
    if (filtro === 'destacado') return i.destacado;
    if (filtro === 'capilla' || filtro === 'cementerio' || filtro === 'sitio') return i.tipo === filtro;
    return true;
  });
}

const datos = (el: HTMLElement) => ({ tipo: el.dataset.tipo ?? '', destacado: el.dataset.destacado === 'true' });

export function montarHub(raiz: HTMLElement): void {
  const marcas = [...raiz.querySelectorAll<HTMLElement>('.lm')];
  const filas = [...raiz.querySelectorAll<HTMLElement>('.lf')];
  const filtros = [...raiz.querySelectorAll<HTMLButtonElement>('[data-filtro]')];
  const marca = (slug: string) => marcas.filter((m) => m.dataset.slug === slug);
  const fila = (slug: string) => filas.find((f) => f.dataset.slug === slug);

  const activar = (slug: string | null) => {
    for (const el of [...marcas, ...filas]) el.classList.toggle('activo', el.dataset.slug === slug);
  };

  const abrir = (slug: string, desplazar: boolean) => {
    for (const f of filas) {
      const abierta = f.dataset.slug === slug;
      f.querySelector<HTMLElement>('.lugar-ficha')!.hidden = !abierta;
      f.querySelector('[data-abrir]')?.setAttribute('aria-expanded', String(abierta));
      f.classList.toggle('abierta', abierta);
    }
    for (const m of marcas) m.classList.toggle('elegido', m.dataset.slug === slug);
    const f = fila(slug);
    if (f && f.hidden) aplicar('todos');
    if (f && desplazar) {
      // On wide screens the list scrolls on its own: move only the list, so the map stays in view.
      const lista = f.parentElement!;
      const suave = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      if (lista.scrollHeight > lista.clientHeight + 1) lista.scrollTo({ top: f.offsetTop - 8, behavior: suave });
      else f.scrollIntoView({ block: 'nearest', behavior: suave });
    }
  };

  const aplicar = (filtro: string) => {
    for (const b of filtros) b.setAttribute('aria-pressed', String(b.dataset.filtro === filtro));
    filtrar(filas.map(datos), filtro).forEach((v, i) => (filas[i].hidden = !v));
    filtrar(marcas.map(datos), filtro).forEach((v, i) => marcas[i].classList.toggle('oculto', !v));
  };

  for (const b of filtros) b.addEventListener('click', () => aplicar(b.dataset.filtro!));
  for (const el of [...marcas, ...filas]) {
    const slug = el.dataset.slug!;
    el.addEventListener('pointerenter', () => activar(slug));
    el.addEventListener('pointerleave', () => activar(null));
    el.addEventListener('focusin', () => activar(slug));
    el.addEventListener('focusout', () => activar(null));
  }
  for (const m of marcas)
    m.addEventListener('click', (e) => {
      e.preventDefault();
      history.replaceState(null, '', `#l-${m.dataset.slug}`);
      abrir(m.dataset.slug!, true);
      fila(m.dataset.slug!)?.querySelector<HTMLElement>('[data-abrir]')?.focus({ preventScroll: true });
    });
  for (const f of filas)
    f.querySelector('[data-abrir]')?.addEventListener('click', () => {
      const ya = f.classList.contains('abierta');
      if (ya) abrir('', false);
      else {
        history.replaceState(null, '', `#l-${f.dataset.slug}`);
        abrir(f.dataset.slug!, false);
      }
    });

  raiz.classList.add('con-js');
  for (const f of filas) f.querySelector<HTMLElement>('.lugar-ficha')!.hidden = true;
  const desdeHash = () => {
    const slug = location.hash.startsWith('#l-') ? decodeURIComponent(location.hash.slice(3)) : '';
    if (slug && fila(slug)) abrir(slug, true);
  };
  window.addEventListener('hashchange', desdeHash);
  desdeHash();
}
