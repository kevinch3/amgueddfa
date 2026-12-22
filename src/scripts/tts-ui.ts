// Wires ListenBar.astro on editorial article pages and digitized press issue pages.
import { t } from '../lib/i18n';
import { extraerBloques, type TtsBloque } from '../lib/tts-texto';
import { TTS_SPEED_KEY, esIdiomaTts, tamanoMb, vozParaIdioma, type TtsLang } from '../lib/tts-voces';
import { TtsMotor, type TtsSnapshot } from './tts-motor';

const SPEED_KEY = TTS_SPEED_KEY;

const bar = document.querySelector<HTMLElement>('[data-tts-bar]');
if (bar && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined') {
  const mode = bar.dataset.ttsMode as 'article' | 'press';
  const wasmBase = bar.dataset.ttsWasm || '/tts/';

  const $ = <T extends HTMLElement>(sel: string) => bar.querySelector<T>(sel)!;
  const titleEl = $<HTMLElement>('[data-tts-titulo]');
  const statusEl = $<HTMLElement>('[data-tts-estado]');
  const playBtn = $<HTMLButtonElement>('[data-tts-play]');
  const playLabel = $<HTMLElement>('[data-tts-play-label]');
  const prevBtn = $<HTMLButtonElement>('[data-tts-prev]');
  const nextBtn = $<HTMLButtonElement>('[data-tts-next]');
  const stopBtn = $<HTMLButtonElement>('[data-tts-stop]');
  const speedWrap = $<HTMLElement>('[data-tts-speed-wrap]');
  const speedSel = $<HTMLSelectElement>('[data-tts-speed]');
  const progressWrap = $<HTMLElement>('[data-tts-progress-wrap]');
  const progressEl = $<HTMLProgressElement>('[data-tts-progress]');
  const pctEl = $<HTMLElement>('[data-tts-pct]');
  const clearBtn = $<HTMLButtonElement>('[data-tts-clear]');

  let currentBlocks: TtsBloque[] = [];
  let currentLang: TtsLang | null = null;
  let activeEl: HTMLElement | null = null;
  let activeTrigger: HTMLButtonElement | null = null;

  const reduceMotion = (): boolean =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.getAttribute('data-movimiento') === 'reducido';

  function highlightBlock(index: number): void {
    if (activeEl) {
      activeEl.classList.remove('tts-actual');
      activeEl = null;
    }
    const target = index >= 0 ? currentBlocks[index]?.el : undefined;
    if (!target) return;
    target.classList.add('tts-actual');
    activeEl = target;
    target.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }

  function renderSnapshot(snap: TtsSnapshot): void {
    const voz = currentLang ? vozParaIdioma(currentLang) : null;
    const sizeMb = voz ? tamanoMb(voz.tamanoBytes) : 0;

    const busy = snap.estado === 'downloading' || snap.estado === 'initializing';
    const active = snap.estado === 'playing' || snap.estado === 'paused';

    progressWrap.hidden = snap.estado !== 'downloading';
    if (snap.estado === 'downloading') {
      const pct = Math.round(snap.progresoDescarga * 100);
      progressEl.value = pct;
      pctEl.textContent = `${pct}%`;
    }

    prevBtn.hidden = !active;
    nextBtn.hidden = !active;
    stopBtn.hidden = !(active || busy);
    speedWrap.hidden = !voz;
    clearBtn.hidden = !snap.cached || busy || active;

    prevBtn.disabled = snap.bloqueActual <= 0;
    nextBtn.disabled = snap.bloqueActual >= snap.totalBloques - 1;
    playBtn.disabled = busy;

    if (snap.estado === 'needs-download' && voz) {
      playLabel.textContent = t('tts.descargar_escuchar', { mb: sizeMb });
      statusEl.textContent = t('tts.sin_descargar', { voz: voz.nombre, mb: sizeMb });
    } else if (snap.estado === 'downloading') {
      playLabel.textContent = t('tts.descargando');
      statusEl.textContent = t('tts.descargando_estado', { mb: sizeMb });
    } else if (snap.estado === 'initializing') {
      playLabel.textContent = t('tts.preparando');
      statusEl.textContent = t('tts.preparando_estado');
    } else if (snap.estado === 'playing') {
      playLabel.textContent = t('tts.pausar');
      statusEl.textContent = t('tts.leyendo_bloque', {
        n: Math.max(1, snap.bloqueActual + 1),
        total: Math.max(1, snap.totalBloques),
      });
    } else if (snap.estado === 'paused') {
      playLabel.textContent = t('tts.reanudar');
      statusEl.textContent = t('tts.en_pausa', {
        n: Math.max(1, snap.bloqueActual + 1),
        total: Math.max(1, snap.totalBloques),
      });
    } else if (snap.estado === 'error') {
      playLabel.textContent = t('tts.reintentar');
      statusEl.textContent = `${t('tts.error')} ${snap.error ?? ''}`.trim();
    } else {
      playLabel.textContent = t('tts.escuchar');
      statusEl.textContent = voz ? t('tts.listo', { voz: voz.nombre }) : '';
    }
  }

  const motor = new TtsMotor(wasmBase, {
    onStateChange: renderSnapshot,
    onBlockChange: highlightBlock,
  });

  // Restore saved playback rate.
  try {
    const savedRate = localStorage.getItem(SPEED_KEY);
    if (savedRate && [...speedSel.options].some((o) => o.value === savedRate)) {
      speedSel.value = savedRate;
      motor.setRate(Number(savedRate));
    }
  } catch {
    /* storage blocked */
  }

  speedSel.addEventListener('change', () => {
    const r = Number(speedSel.value) || 1;
    motor.setRate(r);
    try {
      localStorage.setItem(SPEED_KEY, speedSel.value);
    } catch {
      /* ignore */
    }
  });

  playBtn.addEventListener('click', () => {
    const st = motor.snapshot.estado;
    if (st === 'playing') motor.pause();
    else if (st === 'paused') void motor.resume();
    else void motor.prepareAndPlay();
  });

  prevBtn.addEventListener('click', () => void motor.jumpBlock(-1));
  nextBtn.addEventListener('click', () => void motor.jumpBlock(1));
  stopBtn.addEventListener('click', () => motor.stop());
  clearBtn.addEventListener('click', () => void motor.clearCachedVoice());

  window.addEventListener('pagehide', () => motor.destroy());

  async function selectArticle(
    lang: TtsLang,
    targets: HTMLElement[],
    title?: string,
    autoPlay = false,
  ): Promise<void> {
    const voz = vozParaIdioma(lang);
    if (!voz) return;
    const bloques = extraerBloques(targets, lang);
    if (!bloques.length) return;

    currentLang = lang;
    currentBlocks = bloques;
    if (title) {
      titleEl.textContent = title;
      titleEl.hidden = false;
    } else {
      titleEl.hidden = true;
    }
    bar!.hidden = false;
    await motor.setTarget(voz, bloques, title);
    if (autoPlay) void motor.prepareAndPlay();
  }

  if (mode === 'article') {
    const lang = bar.dataset.ttsLang;
    const root = document.querySelector<HTMLElement>('[data-tts-article]');
    if (root && esIdiomaTts(lang)) {
      const targets = [
        root.querySelector<HTMLElement>('h1.cartel'),
        root.querySelector<HTMLElement>('.art-lead'),
        root.querySelector<HTMLElement>('.art-body'),
      ].filter((el): el is HTMLElement => Boolean(el));
      const title = root.querySelector<HTMLElement>('h1.cartel')?.textContent?.trim();
      void selectArticle(lang, targets, title, false);
    }
  } else {
    const triggers = document.querySelectorAll<HTMLButtonElement>('[data-tts-trigger]');
    for (const btn of triggers) {
      btn.hidden = false;
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.ttsTrigger;
        const lang = btn.dataset.ttsLang;
        if (!targetId || !esIdiomaTts(lang)) return;
        const art = document.getElementById(targetId);
        if (!art) return;

        if (activeTrigger && activeTrigger !== btn) {
          activeTrigger.setAttribute('aria-pressed', 'false');
        }
        activeTrigger = btn;
        btn.setAttribute('aria-pressed', 'true');

        const heading = art.querySelector<HTMLElement>('h3')?.textContent?.trim();
        const targets = [
          art.querySelector<HTMLElement>('h3'),
          ...art.querySelectorAll<HTMLElement>(':scope > p:not(.np-meta, .np-pie)'),
        ].filter((el): el is HTMLElement => Boolean(el));

        void selectArticle(lang, targets, heading, true);
        bar.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
      });
    }
  }
}
