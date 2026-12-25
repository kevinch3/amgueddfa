/** The Mimosa's passengers: the search box. Without it the page shows every family. */
import { coincide } from '../lib/barcos/pasajeros-buscar';

const caja = document.querySelector<HTMLFormElement>('[data-buscar]');
if (caja) {
  const campo = caja.querySelector('input')!, cuenta = caja.querySelector<HTMLElement>('[data-cuenta]')!, nada = document.querySelector<HTMLElement>('[data-nada]')!;
  const familias = [...document.querySelectorAll<HTMLElement>('[data-familia]')].map((el) => ({ el, titulo: el.dataset.familia!, personas: [...el.querySelectorAll<HTMLElement>('[data-persona]')] }));
  const filtrar = () => {
    const q = campo.value.trim();
    let n = 0;
    for (const f of familias) {
      let hay = false;
      for (const p of f.personas) {
        const si = q !== '' && coincide(`${p.dataset.persona} ${f.titulo}`, q);
        p.toggleAttribute('data-hallada', si);
        if (si) { n++; hay = true; }
      }
      f.el.hidden = q !== '' && !hay;
    }
    nada.hidden = q === '' || n > 0;
    cuenta.textContent = q === '' ? '' : n === 1 ? '1 persona' : `${n} personas`;
  };
  caja.hidden = false;
  caja.addEventListener('submit', (e) => { e.preventDefault(); filtrar(); });
  campo.addEventListener('input', filtrar);
  filtrar();
}
