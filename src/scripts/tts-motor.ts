// The read-aloud player, without sound or page: a queue of sentences, each said by the voice of its language
// (tts-voz-sistema.ts, tts-voz-piper.ts). It says «playing» only while there is sound, never waits in silence
// for ever (one retry, then an error), and a pause repeats the sentence: Android's voices cannot stop halfway.
import type { TtsBloque } from '../lib/tts-texto';
import type { TtsLang } from '../lib/tts-voces';

/** What stands between the reader and the first word, when there is something: the bar says it and offers a way out. */
export type Falta =
  | { estado: 'needs-download' }
  | { estado: 'ask'; empresa: string }
  | { estado: 'no-voice' }
  /** There is only an internet voice, and the visitor said no to it. */
  | { estado: 'refused' };

export type TtsEstado = 'idle' | 'ready' | 'preparing' | 'downloading' | 'playing' | 'paused' | 'error' | Falta['estado'];

export interface TtsSnapshot {
  estado: TtsEstado;
  /** Language of the sentence it is at. */
  lang: TtsLang;
  bloque: number;
  total: number;
  /** Download, 0..1. */
  progreso: number;
  /** Who would receive the text, when it asks. */
  empresa?: string;
  /** Whether something was already heard: a wait in the middle is not announced over the voice. */
  empezo: boolean;
  antes: boolean;
  despues: boolean;
}

export interface Oyente {
  empieza(): void;
  termina(): void;
  /** Stopped from outside (a phone call). */
  interrumpe(): void;
  falla(err: Error): void;
}

export interface Voz {
  /** How long the first sound may take, in ms. */
  readonly limite: number;
  /** Says the first text; the others come after it, for a voice that can get them ready. Called inside the click: it must not wait to speak. */
  decir(textos: string[], lang: TtsLang, ritmo: number, oye: Oyente): void;
  callar(): void;
  /** Starts afresh after a failure. */
  reiniciar(): void;
}

/** The voice for a language, what is missing, or a promise when it is not known yet. `descargar`: the visitor asked for the download. */
export type Elegir = (lang: TtsLang, descargar: boolean, progreso: (p: number) => void) => Voz | Falta | Promise<Voz | Falta>;

/** A silence longer than this between two sentences is said on the bar. */
const HUECO = 700;
/** Sentences a voice may get ready ahead. */
const ADELANTE = 8;

export class Lector {
  private bloques: TtsBloque[] = [];
  private frases: { bloque: number; texto: string }[] = [];
  private i = 0;
  /** Goes up with every order: what an older sentence reports later is ignored. */
  private turno = 0;
  private reintentada = false;
  private voz: Voz | null = null;
  private relojes: ReturnType<typeof setTimeout>[] = [];
  private estado: TtsEstado = 'idle';
  private progreso = 0;
  private empresa?: string;
  private empezo = false;

  constructor(
    private elegir: Elegir,
    private ritmo: () => number,
    private avisar: (snap: TtsSnapshot) => void,
  ) {}

  get snapshot(): TtsSnapshot {
    const bloque = this.frases[this.i]?.bloque ?? 0;
    return {
      estado: this.estado, bloque, total: this.bloques.length, lang: this.bloques[bloque]?.lang ?? 'es',
      progreso: this.progreso, empresa: this.empresa, empezo: this.empezo,
      antes: this.destino(-1) !== null, despues: this.destino(1) !== null,
    };
  }

  private pasar(estado: TtsEstado): void {
    this.estado = estado;
    this.avisar(this.snapshot);
  }

  /** Another text, from its start; silent until `leer`. */
  poner(bloques: TtsBloque[]): void {
    this.callar();
    this.bloques = bloques;
    this.frases = bloques.flatMap((b, bloque) => b.oraciones.map((texto) => ({ bloque, texto })));
    this.i = 0;
    this.empezo = false;
    this.pasar('ready');
  }

  private callar(): void {
    this.turno++;
    this.reintentada = false;
    this.pararRelojes();
    this.voz?.callar();
    this.voz = null;
  }

  private pararRelojes(): void {
    for (const r of this.relojes) clearTimeout(r);
    this.relojes = [];
  }

  /** Reads on from the sentence it is at. To be called straight from the click (iOS). */
  leer(descargar = false): void {
    if (!this.frases.length) return;
    this.callar();
    this.pasar('preparing');
    this.seguir(descargar);
  }

  private seguir(descargar = false): void {
    const turno = ++this.turno;
    const vale = () => turno === this.turno;
    const { bloque } = this.frases[this.i];
    const usar = (v: Voz | Falta) => {
      if (!vale()) return;
      if ('estado' in v) {
        this.callar();
        this.empresa = v.estado === 'ask' ? v.empresa : undefined;
        this.pasar(v.estado);
      } else {
        this.decir(v);
      }
    };
    const falla = (err: unknown) => {
      if (vale()) this.fallar(err);
    };
    try {
      const v = this.elegir(this.bloques[bloque].lang, descargar, (p) => {
        if (!vale()) return;
        this.progreso = p;
        this.pasar(p < 1 ? 'downloading' : 'preparing');
      });
      if (v instanceof Promise) v.then(usar).catch(falla);
      else usar(v);
    } catch (err) {
      falla(err);
    }
  }

  private decir(voz: Voz): void {
    if (this.voz !== voz) this.voz?.callar();
    this.voz = voz;
    const turno = ++this.turno;
    const { lang } = this.bloques[this.frases[this.i].bloque];
    const textos: string[] = [];
    for (let k = this.i; k <= this.i + ADELANTE && k < this.frases.length && this.bloques[this.frases[k].bloque].lang === lang; k++) textos.push(this.frases[k].texto);
    const si = (hacer: () => void) => () => {
      if (turno === this.turno) hacer();
    };
    const falla = (err: Error) => si(() => {
      if (this.reintentada) return this.fallar(err);
      this.reintentada = true;
      this.turno++;
      this.pararRelojes();
      voz.reiniciar();
      this.pasar('preparing');
      this.seguir();
    })();
    this.pararRelojes();
    if (this.estado === 'playing') this.relojes.push(setTimeout(si(() => this.pasar('preparing')), HUECO));
    this.relojes.push(setTimeout(() => falla(new Error(`no sound after ${voz.limite} ms`)), voz.limite));
    voz.decir(textos, lang, this.ritmo(), {
      empieza: si(() => {
        this.pararRelojes();
        this.empezo = true;
        this.pasar('playing');
      }),
      termina: si(() => {
        this.reintentada = false;
        if (this.i + 1 >= this.frases.length) return this.parar();
        this.i++;
        this.seguir();
      }),
      interrumpe: si(() => this.pausar()),
      falla,
    });
  }

  private fallar(err: unknown): void {
    console.error('tts:', err);
    this.callar();
    this.pasar('error');
  }

  pausar(): void {
    this.callar();
    this.pasar('paused');
  }

  /** Silence, and back to the start. */
  parar(): void {
    this.callar();
    this.i = 0;
    this.empezo = false;
    this.pasar('ready');
  }

  /** First sentence of the next section; back, of this one or, at its start, of the one before. Null when there is none. */
  private destino(paso: 1 | -1): number | null {
    const aqui = this.frases[this.i]?.bloque ?? 0;
    const inicios = this.bloques.flatMap((b, k) => (b.seccion ? [k] : []));
    const bloque = paso > 0 ? inicios.find((k) => k > aqui) : inicios.filter((k) => k < aqui).at(-1);
    return bloque === undefined ? null : this.frases.findIndex((f) => f.bloque === bloque);
  }

  saltar(paso: 1 | -1): void {
    const k = this.destino(paso);
    if (k === null) return;
    this.i = k;
    if (this.estado === 'paused' || this.estado === 'ready') this.pasar('paused');
    else this.leer();
  }
}
