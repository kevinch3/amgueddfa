// Wires the read-aloud player (ListenBar.astro) to its ListenButton triggers, on articles and press issues.
import { t } from '../lib/i18n';
import { extraerBloques, type TtsBloque } from '../lib/tts-texto';
import { esIdiomaTts, tamanoMb, vozParaIdioma, type TtsLang } from '../lib/tts-voces';
import { TtsMotor, type TtsEstado, type TtsSnapshot } from './tts-motor';

const bar = document.querySelector<HTMLElement>('[data-tts-bar]');
if (bar && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined') {
  const $ = <T extends HTMLElement>(sel: string) => bar.querySelector<T>(sel)!;
  const titleEl = $('[data-tts-titulo]');
  const statusEl = $('[data-tts-estado]');
  const liveEl = $('[data-tts-aviso]');
  const playBtn = $<HTMLButtonElement>('[data-tts-play]');
  const progressEl = $<HTMLProgressElement>('[data-tts-progress]');

  let blocks: TtsBloque[] = [];
  let lang: TtsLang = 'es';
  let activeEl: HTMLElement | undefined;
  let trigger: HTMLButtonElement | null = null;
  let announced = '';

  const isBusy = (e: TtsEstado): boolean => e === 'idle' || e === 'downloading' || e === 'initializing';
  const reduceMotion = (): boolean =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.getAttribute('data-movimiento') === 'reducido';

  function highlight(index: number): void {
    activeEl?.classList.remove('tts-actual');
    activeEl = blocks[index]?.el;
    if (!activeEl) return;
    activeEl.classList.add('tts-actual');
    activeEl.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }

  function announce(text: string): void {
    if (text === announced) return;
    announced = text;
    liveEl.textContent = text;
  }

  function render(snap: TtsSnapshot): void {
    const { estado } = snap;
    const mb = tamanoMb(vozParaIdioma(lang)!.tamanoBytes);
    const pct = Math.round(snap.progresoDescarga * 100);
    const at = { n: Math.max(1, snap.bloqueActual + 1), total: Math.max(1, snap.totalBloques) };

    const [label, status] = {
      idle: [t('tts.escuchar'), ''],
      ready: [t('tts.escuchar'), ''],
      'needs-download': [t('tts.descargar_escuchar', { mb }), t('tts.descargar_escuchar', { mb })],
      downloading: [t('tts.descargando'), `${t('tts.descargando')} ${pct}%`],
      initializing: [t('tts.preparando'), t('tts.preparando')],
      playing: [t('tts.pausar'), t('tts.leyendo_bloque', at)],
      paused: [t('tts.reanudar'), t('tts.en_pausa', at)],
      error: [t('tts.reintentar'), t('tts.error')],
    }[estado];

    bar!.dataset.estado = estado;
    playBtn.setAttribute('aria-label', label);
    // Not `disabled`: that would drop the keyboard focus when a download starts.
    playBtn.setAttribute('aria-disabled', String(isBusy(estado)));
    statusEl.textContent = status;
    progressEl.value =
      estado === 'downloading' ? pct : estado === 'playing' || estado === 'paused' ? (100 * at.n) / at.total : 0;

    if (estado === 'downloading') announce(`${t('tts.descargando')} ${Math.floor(pct / 25) * 25}%`);
    else if (estado === 'initializing' || estado === 'error') announce(status);
    else announce('');
    if (estado === 'error') console.error('tts:', snap.error);
  }

  const motor = new TtsMotor(bar.dataset.ttsWasm || '/tts/', { onStateChange: render, onBlockChange: highlight });

  /** The headings and paragraphs to read: a press article's own, or an editorial article's title, lead and body. */
  function textOf(root: HTMLElement): HTMLElement[] {
    const sel = root.matches('.np-articulo')
      ? ':scope > h3, :scope > p:not(.np-meta, .np-pie)'
      : 'h1.cartel, .art-lead, .art-body';
    return [...root.querySelectorAll<HTMLElement>(sel)];
  }

  async function open(btn: HTMLButtonElement): Promise<void> {
    const root = document.getElementById(btn.dataset.ttsTrigger ?? '');
    const l = btn.dataset.ttsLang;
    if (!root || !esIdiomaTts(l)) return;
    if (btn !== trigger) {
      const found = extraerBloques(textOf(root), l);
      if (!found.length) return;
      trigger?.removeAttribute('aria-current');
      trigger = btn;
      btn.setAttribute('aria-current', 'true');
      highlight(-1);
      blocks = found;
      lang = l;
      const title = root.querySelector('h1, h3')?.textContent?.trim() ?? '';
      titleEl.textContent = title;
      titleEl.lang = l;
      bar!.hidden = false;
      playBtn.focus({ preventScroll: true });
      await motor.setTarget(vozParaIdioma(l)!, found, title);
      if (trigger !== btn) return; // closed, or another text chosen, meanwhile
    } else {
      playBtn.focus({ preventScroll: true });
    }
    // A voice that is not here yet waits for a second press: it is a big download.
    const { estado } = motor.snapshot;
    if (estado === 'ready' || estado === 'paused') void motor.prepareAndPlay();
  }

  function close(): void {
    const back = trigger;
    trigger = null;
    motor.stop();
    back?.removeAttribute('aria-current');
    bar!.hidden = true;
    back?.focus({ preventScroll: true });
  }

  playBtn.addEventListener('click', () => {
    const { estado } = motor.snapshot;
    if (isBusy(estado)) return;
    if (estado === 'playing') motor.pause();
    else void motor.prepareAndPlay();
  });
  $('[data-tts-close]').addEventListener('click', close);
  bar.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') close();
  });
  // The page keeps that much room at its foot (global.css): the bar grows with large text.
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--tts-alto', `${bar.offsetHeight}px`);
  }).observe(bar);
  window.addEventListener('pagehide', () => motor.destroy());

  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-tts-trigger]')) {
    btn.hidden = false;
    btn.addEventListener('click', () => void open(btn));
  }
}
