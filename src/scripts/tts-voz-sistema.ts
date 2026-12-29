// The voices of the device or the browser (Web Speech API), one sentence at a time. Its faults, all worked
// around here: the list of voices arrives late, «start» and «end» may never come, a voice may go mute halfway,
// and what is said right after a cancel loses its events (Safari).
import type { TtsLang } from '../lib/tts-voces';
import type { Oyente, Voz } from './tts-motor';

const ESPERA_VOCES = 2000;
const TRAS_CANCELAR = 100;
const TIC = 500;

type Elegida = Pick<SpeechSynthesisVoice, 'name' | 'lang'>;

/** The longest a sentence may take, in ms, generously: figures are read as words. */
export function tope(texto: string, ritmo: number): number {
  const peso = texto.length + 4 * (texto.match(/\d/g)?.length ?? 0);
  return 3000 + (peso * 130) / ritmo;
}

export class VozSistema implements Voz {
  readonly limite = 5000;
  /** Without a name, only a language: the system picks its voice. */
  private voz: Elegida | null = null;
  /** Held: Chrome forgets the events of an utterance nobody keeps. */
  private dicho: SpeechSynthesisUtterance | null = null;
  private reloj: ReturnType<typeof setTimeout> | undefined;
  private tic: ReturnType<typeof setInterval> | undefined;
  private cancelado = -Infinity;
  private lista: Promise<void>;
  /** This voice has been heard: only then is a missing «start» a lost event and not a mute voice. */
  private arranco = false;
  private abierto = false;
  /** The list of voices has arrived, or it is not coming. */
  sabe = false;

  constructor(private synth: SpeechSynthesis, private Dicho: typeof SpeechSynthesisUtterance) {
    // The last page may have left something being said, and asking for the list is what starts loading it.
    if (synth.speaking || synth.pending) synth.cancel();
    this.lista = new Promise((listo) => {
      const ver = () => {
        if (!this.synth.getVoices().length) return;
        this.sabe = true;
        listo();
      };
      ver();
      if (this.sabe) return;
      synth.addEventListener?.('voiceschanged', ver);
      setTimeout(() => {
        ver();
        this.sabe = true;
        listo();
      }, ESPERA_VOCES);
    });
  }

  voces(): SpeechSynthesisVoice[] {
    return this.synth.getVoices();
  }

  /** Inside the click: something is said in it, or iOS will not speak later. */
  desbloquear(): void {
    if (this.abierto) return;
    this.abierto = true;
    this.synth.speak(new this.Dicho(''));
  }

  /** For a click that comes before the list. */
  async esperarVoces(): Promise<void> {
    this.desbloquear();
    await this.lista;
  }

  con(voz: Elegida): this {
    if (this.voz?.name !== voz.name) this.arranco = false;
    this.voz = voz;
    return this;
  }

  decir([texto]: string[], _lang: TtsLang, ritmo: number, oye: Oyente): void {
    this.soltar();
    const hablar = () => {
      const u = new this.Dicho(texto);
      this.dicho = u;
      if (this.voz!.name) u.voice = this.voz as SpeechSynthesisVoice;
      u.lang = this.voz!.lang;
      u.rate = ritmo;
      const desde = Date.now();
      let suena = 0;
      let callada = 0;
      const mia = (hacer: () => void) => () => {
        if (this.dicho === u) hacer();
      };
      const fin = mia(() => {
        this.soltar();
        if (suena || (this.arranco && Date.now() - desde > texto.length * 40)) oye.termina();
        else oye.falla(new Error('speech: it never started'));
      });
      u.onstart = mia(() => {
        suena = Date.now();
        this.arranco = this.abierto = true;
        oye.empieza();
      });
      u.onend = fin;
      u.onerror = (ev) => mia(() => {
        this.soltar();
        oye.falla(new Error(`speech: ${ev.error}`));
      })();
      this.tic = setInterval(mia(() => {
        const ahora = Date.now();
        if (suena && ahora - suena > tope(texto, ritmo)) {
          this.callar();
          return oye.falla(new Error('speech: it never ended'));
        }
        callada = this.synth.speaking || this.synth.pending ? 0 : callada + 1;
        // It stopped and nobody said so.
        if (callada >= 2) fin();
      }), TIC);
      // iOS leaves it paused after the page was in the background.
      if (this.synth.paused) this.synth.resume();
      this.synth.speak(u);
    };
    const falta = this.cancelado + TRAS_CANCELAR - Date.now();
    if (falta > 0) this.reloj = setTimeout(hablar, falta);
    else hablar();
  }

  private soltar(): void {
    this.dicho = null;
    clearTimeout(this.reloj);
    clearInterval(this.tic);
  }

  callar(): void {
    this.soltar();
    if (!this.synth.speaking && !this.synth.pending) return;
    this.synth.cancel();
    this.cancelado = Date.now();
  }

  reiniciar(): void {
    this.callar();
  }
}
