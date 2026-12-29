/** The names of a ship: the search box. Without it the page has every family. */
import { coincide } from '../lib/barcos/pasajeros-buscar';

const caja = document.querySelector<HTMLFormElement>('[data-buscar]');
if (caja) {
  const campo = caja.querySelector('input')!, cuenta = caja.querySelector<HTMLElement>('[data-cuenta]')!, nada = document.querySelector<HTMLElement>('[data-nada]')!;
  const familias = [...document.querySelectorAll<HTMLElement>('[data-familia]')].map((el) => ({ el, titulo: el.dataset.familia!, personas: [...el.querySelectorAll<HTMLElement>('[data-persona]')] }));
  // on a ship's page the names are folded: a search opens the ones it finds, and an empty box leaves them as they were
  const lista = document.querySelector<HTMLDetailsElement>('details[data-nombres]');
  const pliegues = [...familias.map((f) => f.el), lista].filter((el): el is HTMLDetailsElement => el instanceof HTMLDetailsElement);
  let abiertos: Set<HTMLDetailsElement> | null = null;
  const filtrar = () => {
    const q = campo.value.trim();
    if (q !== '') abiertos ??= new Set(pliegues.filter((d) => d.open));
    let n = 0;
    for (const f of familias) {
      let hay = false;
      for (const p of f.personas) {
        const si = q !== '' && coincide(`${p.dataset.persona} ${f.titulo}`, q);
        p.toggleAttribute('data-hallada', si);
        if (si) { n++; hay = true; }
      }
      f.el.hidden = q !== '' && !hay;
      if (f.el instanceof HTMLDetailsElement && q !== '') f.el.open = hay;
    }
    if (lista && q !== '') lista.open = n > 0;
    if (q === '' && abiertos) { for (const d of pliegues) d.open = abiertos.has(d); abiertos = null; }
    nada.hidden = q === '' || n > 0;
    cuenta.textContent = q === '' ? '' : n === 1 ? '1 persona' : `${n} personas`;
  };
  caja.addEventListener('submit', (e) => { e.preventDefault(); filtrar(); });
  campo.addEventListener('input', filtrar);
  filtrar();
}
