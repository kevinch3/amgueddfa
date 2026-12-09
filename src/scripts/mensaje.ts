// The message box (components/MensajeForm.astro): send without an account.
import { t } from '../lib/i18n';
import { enviarMensaje, paginaDelMensaje } from '../lib/mensajes';

function wire(form: HTMLFormElement): void {
  const ok = form.nextElementSibling as HTMLElement | null;
  const msg = form.querySelector<HTMLElement>('[data-mensaje-msg]')!;
  const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const field = (n: string) => form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement;
  const say = (key: string | null) => {
    msg.hidden = !key;
    msg.textContent = key ? t(key) : '';
  };

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (btn.disabled) return;
    say(null);
    btn.disabled = true;
    btn.textContent = btn.dataset.busy ?? '';
    const r = await enviarMensaje({
      nombre: field('nombre').value,
      texto: field('texto').value,
      contacto: field('contacto').value,
      web: field('web').value,
      coleccion: form.dataset.coleccion,
      year: form.dataset.year,
      pagina: paginaDelMensaje(location.pathname, location.search),
      lang: form.dataset.idioma,
    });
    btn.disabled = false;
    btn.textContent = btn.dataset.idle ?? '';
    if (!r.ok) {
      say(r.key);
      const bad = r.key === 'mensaje.error.nombre' ? 'nombre' : r.key === 'mensaje.error.texto' ? 'texto' : r.key === 'mensaje.error.contacto' ? 'contacto' : null;
      if (bad) field(bad).focus();
      return;
    }
    // The name and the contact stay, for whoever has more to tell.
    field('texto').value = '';
    form.hidden = true;
    if (ok) {
      ok.hidden = false;
      ok.focus();
    }
  });

  ok?.querySelector('[data-mensaje-otro]')?.addEventListener('click', () => {
    ok.hidden = true;
    form.hidden = false;
    field('texto').focus();
  });
}

for (const f of document.querySelectorAll<HTMLFormElement>('form[data-mensaje]')) wire(f);
