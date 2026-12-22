// "Copiar enlace" (lib/copiar-enlace.ts): copies the page's address with the section's anchor.
// Without `?l=`: whoever opens the link reads the site in their own language.
import { t } from '../lib/i18n';

const btns = document.querySelectorAll<HTMLButtonElement>('[data-copiar-enlace]');
if (btns.length) {
  const live = document.createElement('p');
  live.className = 'sr-only';
  live.setAttribute('role', 'status');
  document.body.append(live);
  let timer = 0;
  let restore = (): void => {};

  for (const btn of btns) {
    btn.hidden = false;
    btn.addEventListener('click', async () => {
      const id = btn.dataset.copiarEnlace;
      const href = `${location.origin}${location.pathname}${id ? `#${id}` : ''}`;
      const label = btn.querySelector('span')!;
      clearTimeout(timer);
      restore();
      let said = t('enlace.copiado');
      let estado = 'copiado';
      try {
        await navigator.clipboard.writeText(href);
      } catch {
        said = href; // no clipboard (http, old browser): shown, to copy by hand
        estado = 'a-mano';
      }
      live.textContent = said;
      label.textContent = said;
      btn.classList.add(estado);
      restore = () => {
        label.textContent = t('enlace.copiar');
        btn.classList.remove(estado);
        live.textContent = '';
        restore = () => {};
      };
      if (estado === 'copiado') timer = window.setTimeout(() => restore(), 2500);
    });
  }
}
