// Wires the read-aloud player (ListenBar.astro) to its ListenButton triggers: one text, or the whole page.
// Spanish is read by a voice of the device, Welsh by the one the site brings, unless the device has a good one.
import { t } from '../lib/i18n';
import { RITMOS, VOCES_TTS, VOZ_CY, esIdiomaTts, tamanoMb, type TtsLang } from '../lib/tts-voces';
import { limpiarVocesViejas } from '../lib/tts-cache';
import { elegirVoz, enApp } from '../lib/tts-sistema';
import { enOrden, extraerBloques, piezasDePagina, type Pieza, type TtsBloque } from '../lib/tts-texto';
import { getAjustes, setAjustes } from './lectura';
import { Lector, type Elegir, type TtsEstado, type TtsSnapshot } from './tts-motor';
import { SonidoApple, esAppleTactil, silencio } from './tts-apple';
import { VozPiper } from './tts-voz-piper';
import { VozSistema } from './tts-voz-sistema';

const bar = document.querySelector<HTMLElement>('[data-tts-bar]');
if (bar) {
  const $ = <T extends HTMLElement>(sel: string) => bar.querySelector<T>(sel)!;
  const titleEl = $('[data-tts-titulo]');
  const statusEl = $('[data-tts-estado]');
  const liveEl = $('[data-tts-aviso]');
  const playBtn = $<HTMLButtonElement>('[data-tts-play]');
  const playLabel = $('[data-tts-play] span');
  const progressEl = $<HTMLProgressElement>('[data-tts-progress]');
  const antesBtn = $<HTMLButtonElement>('[data-tts-antes]');
  const despuesBtn = $<HTMLButtonElement>('[data-tts-despues]');
  const preguntaEl = $('[data-tts-pregunta]');
  const ayudaEl = $('[data-tts-ayuda]');
  const mudoEl = $('[data-tts-mudo]');
  const menuBtn = document.querySelector<HTMLButtonElement>('[data-tts-menu]');

  const sistema = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? new VozSistema(speechSynthesis, SpeechSynthesisUtterance) : null;
  const piper = typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' ? new VozPiper(bar.dataset.ttsWasm || '/tts/') : null;
  const android = /Android/.test(navigator.userAgent);
  const apple = esAppleTactil(navigator.userAgent, navigator.maxTouchPoints)
    ? new SonidoApple((navigator as { audioSession?: { type: string } }).audioSession, () => new Audio(URL.createObjectURL(silencio())))
    : null;
  const mb = tamanoMb(VOZ_CY.tamanoBytes);

  let blocks: TtsBloque[] = [];
  let activeEl: HTMLElement | undefined;
  let trigger: HTMLButtonElement | null = null;
  let announced = '';

  /** Answers at once whenever it can: iOS only lets a page speak inside the click. */
  const elegir: Elegir = (lang, descargar, progreso) => {
    const delAparato = () => (sistema ? elegirVoz(sistema.voces(), lang, getAjustes().internet, android) : ({ tipo: 'ninguna' } as const));
    // Every iPhone reads Spanish, also before its list of voices arrives, or without one.
    const porIdioma = () => {
      apple!.despertar();
      return sistema!.con({ name: '', lang: 'es-MX' });
    };
    const usar = () => {
      const e = delAparato();
      if (e.tipo === 'voz') {
        apple?.despertar();
        return sistema!.con(e.voz);
      }
      if (apple && sistema && lang === 'es') return porIdioma();
      if (e.tipo === 'preguntar') return { estado: 'ask', empresa: e.empresa } as const;
      if (e.tipo === 'rechazada') return { estado: 'refused' } as const;
      if (lang !== 'cy' || !piper) return { estado: 'no-voice' } as const;
      if (piper.lista) return piper;
      return (async () => {
        if (!descargar && !piper.cargando && !(await piper.bajado())) return { estado: 'needs-download' } as const;
        await piper.cargar(progreso);
        return piper;
      })();
    };
    if (!sistema || sistema.sabe || (apple && lang === 'es')) return usar();
    // The saved Welsh voice starts loading while the list of the device's voices arrives.
    if (lang === 'cy') void piper?.bajado().then((si) => si && piper.cargar(progreso)).catch(() => {});
    return sistema.esperarVoces().then(usar);
  };

  const lector = new Lector(elegir, () => RITMOS[getAjustes().velocidad], render);

  /** On every press: phones only let play later what has played, or spoken, inside one. A page may need both voices. */
  function desbloquear(): void {
    if (blocks.some((b) => b.lang === 'cy')) piper?.desbloquear();
    // A Spanish text that starts now speaks in this same press by itself.
    if (blocks[lector.snapshot.bloque]?.lang === 'cy' && blocks.some((b) => b.lang === 'es')) sistema?.desbloquear();
  }

  const reduceMotion = (): boolean =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.getAttribute('data-movimiento') === 'reducido';

  function highlight(el: HTMLElement | undefined): void {
    if (el === activeEl) return;
    activeEl?.classList.remove('tts-actual');
    activeEl = el;
    if (!el) return;
    // What is folded, or on another step of a map, comes into view while it is read.
    if (!el.closest('summary')) for (let d = el.closest('details'); d; d = d.parentElement!.closest('details')) d.open = true;
    el.dispatchEvent(new CustomEvent('tts:lee', { bubbles: true }));
    el.classList.add('tts-actual');
    el.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }

  function announce(text: string): void {
    if (text === announced) return;
    announced = text;
    liveEl.textContent = text;
  }

  function render(snap: TtsSnapshot): void {
    const { estado } = snap;
    const pct = Math.round(snap.progreso * 100);
    const at = { n: snap.bloque + 1, total: Math.max(1, snap.total) };
    const [label, status] = ({
      idle: [t('tts.escuchar'), ''],
      ready: [t('tts.escuchar'), ''],
      ask: [t('tts.escuchar'), t('tts.pregunta', { empresa: snap.empresa ?? '' })],
      'no-voice': [t('tts.reintentar'), t(sistema ? 'tts.sin_voz' : 'tts.sin_lectura')],
      refused: [t('tts.cambiar'), t('tts.rechazada')],
      'needs-download': [t('tts.descargar', { mb }), t('tts.falta_voz', { mb })],
      downloading: [t('tts.descargando'), `${t('tts.descargando')} ${pct}%`],
      preparing: [t('tts.pausar'), t('tts.preparando')],
      playing: [t('tts.pausar'), t('tts.leyendo_bloque', at)],
      paused: [t('tts.reanudar'), t('tts.en_pausa', at)],
      error: [t('tts.reintentar'), t(snap.lang === 'cy' ? 'tts.error_cy' : 'tts.error')],
    } satisfies Record<TtsEstado, [string, string]>)[estado];

    bar!.dataset.estado = estado;
    playLabel.textContent = label;
    // Not `disabled`: that would drop the keyboard focus when a download starts, or on the last section.
    playBtn.setAttribute('aria-disabled', String(estado === 'downloading'));
    statusEl.textContent = status;
    const lee = estado === 'playing' || estado === 'preparing';
    if (!lee) apple?.dormir();
    mudoEl.hidden = !(apple && lee && snap.lang === 'es');
    preguntaEl.hidden = estado !== 'ask';
    // To the question, never to an answer: a second press would give it unread.
    if (estado === 'ask' && document.activeElement === playBtn) statusEl.focus({ preventScroll: true });
    playBtn.hidden = estado === 'ask';
    ayudaEl.hidden = !(['no-voice', 'refused'].includes(estado) || (estado === 'error' && snap.lang === 'es'));
    antesBtn.hidden = despuesBtn.hidden = estado === 'ask' || blocks.filter((b) => b.seccion).length < 2;
    antesBtn.setAttribute('aria-disabled', String(!snap.antes));
    despuesBtn.setAttribute('aria-disabled', String(!snap.despues));
    progressEl.value = estado === 'downloading' ? pct : estado === 'ready' || estado === 'idle' ? 0 : (100 * at.n) / at.total;
    // The page moves to what is read once there is a voice, not before.
    highlight(snap.empezo || estado === 'paused' ? blocks[snap.bloque]?.el : undefined);
    if (navigator.mediaSession) navigator.mediaSession.playbackState = estado === 'playing' ? 'playing' : estado === 'paused' ? 'paused' : 'none';

    // The live region says why there is no voice; while there is one, it stays quiet.
    if (estado === 'downloading') announce(`${t('tts.descargando')} ${Math.floor(pct / 25) * 25}%`);
    else if (['ask', 'no-voice', 'refused', 'needs-download', 'error'].includes(estado) || (estado === 'preparing' && !snap.empezo)) announce(status);
    else announce('');
  }

  /** The headings and paragraphs to read: a press article's own in one language, a ship's page, or an editorial article's title, lead and body. */
  function textOf(root: HTMLElement, lang: TtsLang): HTMLElement[] {
    // A press article with no headline is called by its kind, in the page's language: that is not read.
    if (root.matches('.np-articulo')) {
      return [...root.querySelectorAll<HTMLElement>('h3 > [lang], p[lang]')].filter((el) => el.lang === lang || el.matches('.np-uno, h3 > :only-child'));
    }
    return root.matches('[data-tts-todo]') ? [root] : [...root.querySelectorAll<HTMLElement>('#articulo-titulo, .art-lead, .art-body')];
  }

  const puede = (lang: string | undefined): lang is TtsLang => esIdiomaTts(lang) && Boolean(lang === 'cy' ? piper : sistema || enApp(navigator.userAgent));
  const triggers = [...document.querySelectorAll<HTMLButtonElement>('[data-tts-trigger]')];
  const deUno = (b: HTMLButtonElement) => !('ttsPagina' in b.dataset);
  const idioma = document.documentElement.dataset.idioma ?? 'es';
  const pieza = (b: HTMLButtonElement): Pieza[] => {
    const langs = (b.dataset.ttsLang ?? '').split(' ').filter(puede);
    return langs.length ? [{ id: b.dataset.ttsTrigger!, langs: enOrden(langs, idioma) }] : [];
  };
  /** What a button reads: its text, each of its languages whole, or, for the page's button with no text of its own, every piece that has a button, in one language. */
  const piezas = (b: HTMLButtonElement): Pieza[] => (b.dataset.ttsTrigger ? pieza(b) : piezasDePagina(triggers.filter(deUno).flatMap(pieza), idioma));

  function open(btn: HTMLButtonElement): void {
    if (btn !== trigger) {
      const found = piezas(btn).flatMap(({ id, langs }) => {
        const root = document.getElementById(id);
        return root ? langs.flatMap((lang) => extraerBloques(textOf(root, lang), lang)) : [];
      });
      if (!found.length) return;
      trigger?.removeAttribute('aria-current');
      trigger = btn;
      btn.setAttribute('aria-current', 'true');
      blocks = found;
      const head = document.getElementById(btn.getAttribute('aria-describedby') ?? '');
      const suyo = head?.querySelector<HTMLElement>(`:scope > [lang="${found[0].lang}"]:not(:only-child)`) ?? head;
      titleEl.textContent = suyo?.textContent?.trim() ?? '';
      titleEl.lang = suyo?.closest<HTMLElement>('[lang]')?.lang ?? '';
      bar!.hidden = false;
      piper?.dejarDeBajar();
      lector.poner(found);
      if (navigator.mediaSession && typeof MediaMetadata !== 'undefined') navigator.mediaSession.metadata = new MediaMetadata({ title: titleEl.textContent, artist: 'Amgueddfa' });
    }
    desbloquear();
    playBtn.focus({ preventScroll: true });
    const { estado } = lector.snapshot;
    if (estado !== 'playing' && estado !== 'preparing' && estado !== 'downloading') lector.leer();
  }

  function close(): void {
    const back = trigger;
    trigger = null;
    lector.parar();
    piper?.dejarDeBajar();
    if (navigator.mediaSession) navigator.mediaSession.metadata = null;
    back?.removeAttribute('aria-current');
    bar!.hidden = true;
    back?.focus({ preventScroll: true });
  }

  const suena = () => ['playing', 'preparing'].includes(lector.snapshot.estado);
  const alternar = () => {
    const { estado } = lector.snapshot;
    if (estado === 'downloading') return;
    if (suena()) return lector.pausar();
    if (estado === 'refused') setAjustes({ internet: 'preguntar' });
    lector.leer(estado === 'needs-download');
  };
  bar.addEventListener('click', desbloquear, true);
  playBtn.addEventListener('click', alternar);
  antesBtn.addEventListener('click', () => lector.saltar(-1));
  despuesBtn.addEventListener('click', () => lector.saltar(1));
  for (const b of preguntaEl.querySelectorAll<HTMLButtonElement>('button')) {
    b.addEventListener('click', () => {
      setAjustes({ internet: b.value });
      lector.leer();
      playBtn.focus({ preventScroll: true }); // the button that had the focus goes away
    });
  }
  $('[data-tts-close]').addEventListener('click', close);
  bar.addEventListener('keydown', (ev) => {
    // A key held since the button that opened the bar must not press what is under the focus now.
    if (ev.repeat && ev.key === 'Enter') ev.preventDefault();
    if (ev.key === 'Escape') close();
  });
  for (const [accion, hacer] of [['play', () => suena() || lector.leer()], ['pause', () => suena() && lector.pausar()], ['stop', close], ['previoustrack', () => lector.saltar(-1)], ['nexttrack', () => lector.saltar(1)]] as const) {
    try {
      navigator.mediaSession?.setActionHandler(accion, () => {
        if (trigger) hacer(); // with the bar closed there would be a voice and no way to stop it
      });
    } catch {
      /* some browsers do not know every action */
    }
  }
  // The page keeps that much room at its foot (global.css): the bar grows with large text.
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--tts-alto', `${bar.offsetHeight}px`);
  }).observe(bar);
  window.addEventListener('pagehide', () => {
    if (trigger) close();
    piper?.reiniciar();
  });

  for (const btn of triggers) {
    if (!piezas(btn).length) continue;
    btn.hidden = false;
    btn.addEventListener('click', () => open(btn));
    if (deUno(btn) || !menuBtn) continue;
    menuBtn.hidden = false;
    menuBtn.addEventListener('click', () => {
      menuBtn.closest('details')!.open = false;
      open(btn);
    });
  }
  // Out of the way of the page's own loading.
  setTimeout(() => void limpiarVocesViejas(VOCES_TTS), 3000);
}
