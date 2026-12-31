// A small button that takes a long page back to its top (lib/volver-arriba.ts says when it shows).
// Made here, not in the HTML: without scripts it could not hide, and the page does not need it.
import { t } from '../lib/i18n';
import { inicio, paso } from '../lib/volver-arriba';

const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'volver-arriba';
btn.setAttribute('aria-label', t('nav.arriba'));
btn.title = t('nav.arriba');
btn.toggleAttribute('data-oculto', true);
btn.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19.5V5M5.5 11 12 4.5l6.5 6.5"/></svg>';
document.body.append(btn);

let marcha = inicio(scrollY);
addEventListener('scroll', () => {
  marcha = paso(marcha, scrollY, innerHeight);
  btn.toggleAttribute('data-oculto', !marcha.visible);
}, { passive: true });

btn.addEventListener('click', () => {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.movimiento === 'reducido';
  // A page can be a hundred screens long: jump, and only glide over the last one.
  if (scrollY > innerHeight) scrollTo({ top: innerHeight, behavior: 'instant' });
  scrollTo({ top: 0, behavior: quieto ? 'instant' : 'smooth' });
  // The keyboard and the screen reader go up too, not only the view.
  document.getElementById('contenido')?.focus({ preventScroll: true });
});
