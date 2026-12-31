/**
 * «Cartas de la colonia» (/prensa/cartas/): the letters by person or by year, and a long list cut to its
 * first ones. The page is complete without it; the CSS follows data-modo and data-corta.
 * The order chosen and the letter opened go in the address (`?orden=ano#jones-1866-03`), in place, so that Back
 * from a letter finds both. The order also goes in the links to the letters, whose own link back returns it
 * (scripts/cartas-serie.ts).
 */
import { conOrden, esPorAno } from '../lib/palabra';

const raiz = document.querySelector<HTMLElement>('[data-cartas]');
const porAno = raiz?.querySelector<HTMLElement>('[data-por-ano]');

if (raiz && porAno) {
  const botones = [...raiz.querySelectorAll<HTMLButtonElement>('[data-ver]')];
  const cartas = [...raiz.querySelectorAll<HTMLElement>('[data-orden]')];
  const casa = new Map(cartas.map((li) => [li, li.parentElement!]));
  const porFecha = [...cartas].sort((a, b) => Number(a.dataset.orden) - Number(b.dataset.orden));

  const aqui = () => `${location.pathname}${location.search}${location.hash}`;
  const escribir = (href: string) => {
    if (href !== aqui()) history.replaceState(history.state, '', href);
  };
  const ver = (modo: string) => {
    if (raiz.dataset.modo === modo) return;
    raiz.dataset.modo = modo;
    escribir(conOrden(aqui(), modo === 'ano'));
    for (const a of raiz.querySelectorAll('.ct-leer a, .ct-cita a')) a.setAttribute('href', conOrden(a.getAttribute('href')!, modo === 'ano'));
    for (const b of botones) b.setAttribute('aria-pressed', String(b.dataset.ver === modo));
    // The same nodes change place: an address such as #williams-1881-04 works in both lists.
    if (modo === 'ano') porAno.append(...porFecha);
    else for (const li of cartas) casa.get(li)!.append(li);
  };
  /** Make a letter or a person visible before the browser goes to it. */
  const mostrar = (id: string): HTMLElement | null => {
    const el = id ? document.getElementById(id) : null;
    if (!el || !raiz.contains(el)) return null;
    if (el.matches('section')) ver('persona');
    if (el.hasAttribute('data-resto')) casa.get(el)?.closest('section')?.removeAttribute('data-corta');
    return el;
  };
  const alAncla = () => mostrar(location.hash.slice(1))?.scrollIntoView();

  for (const b of botones) b.addEventListener('click', () => ver(b.dataset.ver!));
  for (const mas of raiz.querySelectorAll<HTMLButtonElement>('[data-mas]')) {
    const seccion = mas.closest('section')!;
    seccion.dataset.corta = '';
    mas.addEventListener('click', () => {
      delete seccion.dataset.corta;
      seccion.querySelector<HTMLElement>('[data-resto]')?.focus(); // the button is gone: go on from the first new letter
    });
  }
  raiz.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (a) mostrar(a.getAttribute('href')!.slice(1));
    const carta = (e.target as Element).closest('.ct-leer a')?.closest('[data-orden]');
    if (carta) escribir(`${location.pathname}${location.search}#${carta.id}`);
  });
  addEventListener('hashchange', alAncla);
  raiz.dataset.modo = 'persona'; // as the HTML comes: nothing to move, so the letter in the address keeps its :target mark
  if (esPorAno(location.search)) ver('ano');
  alAncla();
}
