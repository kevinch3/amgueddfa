/** /plebiscito-1902/: one step of the map at a time. Without it the page shows the award and every step in a list. */
const raiz = document.querySelector<HTMLElement>('[data-pasos]');
const todos = <T extends Element>(sel: string) => [...raiz!.querySelectorAll<T>(sel)];

if (raiz) {
  const pasos = todos<HTMLElement>('[data-paso]'), botones = todos<HTMLButtonElement>('[data-ir]'), capas = todos('[data-en]');
  const antes = raiz.querySelector<HTMLButtonElement>('[data-antes]')!, sigue = raiz.querySelector<HTMLButtonElement>('[data-sigue]')!, cuenta = raiz.querySelector<HTMLElement>('[data-cuenta]')!;
  let n = 0;
  const mover = (k: number) => {
    n = Math.max(0, Math.min(pasos.length - 1, k));
    pasos.forEach((p, i) => { p.hidden = i !== n; });
    botones.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    // SVG elements have no `hidden` property, only the attribute
    for (const c of capas) c.toggleAttribute('hidden', !c.getAttribute('data-en')!.split(' ').includes(pasos[n].dataset.paso!));
    cuenta.textContent = `${n + 1} de ${pasos.length}`;
    // a button that is about to go dead hands over the focus first
    const foco = document.activeElement;
    antes.disabled = n === 0; sigue.disabled = n === pasos.length - 1;
    if (foco === antes && antes.disabled) sigue.focus();
    if (foco === sigue && sigue.disabled) antes.focus();
  };
  botones.forEach((b, i) => b.addEventListener('click', () => mover(i)));
  antes.addEventListener('click', () => mover(n - 1)); sigue.addEventListener('click', () => mover(n + 1));
  // Read aloud (tts-ui.ts): the map keeps up with the voice, and the list does not speak over it.
  const lista = raiz.querySelector('ol')!;
  raiz.addEventListener('tts:lee', (ev) => {
    const k = pasos.findIndex((p) => p.contains(ev.target as Node));
    if (k < 0 || k === n) return;
    lista.setAttribute('aria-live', 'off');
    mover(k);
  });
  raiz.addEventListener('click', () => lista.setAttribute('aria-live', 'polite'), true);
  mover(0);
}
