// The voice the site brings (Bangor's, for Welsh): downloaded once, kept in the browser, and run in a worker.
// It gets sentences ready in the order they are read, a few ahead, one at a time: the one that is waited for is
// never behind another. Played on one <audio>, which the first click unlocks (iOS).
import { estadoModelo, obtenerModelo } from '../lib/tts-cache';
import { RITMO_PIPER, VOZ_CY, type TtsLang } from '../lib/tts-voces';
import type { Oyente, Voz } from './tts-motor';

/** Sound kept ready ahead, in bytes: about a minute and a half. */
const TOPE_LISTO = 4_000_000;
/** A WAV with nothing after its header, also what unlocks the player. */
const CABECERA = 44;
const SILENCIO = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YQIAAAAAAA==';

type Respuesta = { requestId: number; wav?: ArrayBuffer; error?: string };

export class VozPiper implements Voz {
  /** A slow phone may need long for the first sentence; the bar says it is preparing. */
  readonly limite = 60_000;
  private worker: Worker | null = null;
  private pedidos = new Map<number, { listo: (r: Respuesta) => void; falla: (e: Error) => void }>();
  private n = 0;
  private carga: Promise<void> | null = null;
  /** Whoever waits for the voice now: another text or section may have taken over the download. */
  private avisa: (p: number) => void = () => {};
  private bajo = 0;
  /** The element has played inside a click; a refused try does not count. */
  private abierto = false;
  private bajada: AbortController | null = null;
  private audio = new Audio();
  private url: string | null = null;
  private listos = new Map<string, ArrayBuffer>();
  private quiere: string[] = [];
  private haciendo = false;
  /** The sentence being waited for or heard. */
  private actual: { texto: string; ritmo: number; oye: Oyente; suena: boolean } | null = null;
  /** The voice is in the worker, ready to speak. */
  lista = false;

  constructor(private base: string) {
    this.audio.preservesPitch = true;
    this.audio.onplaying = () => this.actual?.suena && this.actual.oye.empieza();
    this.audio.onended = () => this.audio.ended && this.terminar();
    this.audio.onpause = () => {
      if (this.actual?.suena && this.audio.paused && !this.audio.ended) this.actual.oye.interrumpe();
    };
    this.audio.onerror = () => {
      if (this.actual?.suena) this.actual.oye.falla(new Error('audio playback failed'));
    };
  }

  /** Inside the click: what plays later, after the download, needs the element to have played now. */
  desbloquear(): void {
    if (this.abierto || this.actual?.suena) return;
    this.audio.src = SILENCIO;
    this.audio.play().then(() => { this.abierto = true; }, () => {});
  }

  bajado(): Promise<boolean> {
    return estadoModelo(VOZ_CY).then((e) => e.cached);
  }

  get cargando(): boolean {
    return this.carga !== null && !this.lista;
  }

  /** Brings the voice (from this browser, or downloading it) and starts it; joins the one under way. */
  cargar(progreso: (p: number) => void): Promise<void> {
    this.avisa = progreso;
    if (this.carga) {
      if (this.bajada && this.bajo) progreso(this.bajo);
      return this.carga;
    }
    this.bajo = 0;
    const bajada = (this.bajada = new AbortController());
    const carga = (async () => {
      const { onnx, config } = await obtenerModelo(VOZ_CY, {
        signal: bajada.signal,
        onProgress: (van, total) => {
          if (bajada.signal.aborted) return;
          this.bajo = Math.min(0.99, van / total);
          this.avisa(this.bajo);
        },
      });
      bajada.signal.throwIfAborted();
      this.bajada = null;
      this.avisa(1);
      await this.pedir({ type: 'init', onnxBuffer: onnx, config, wasmBaseUrl: this.base }, [onnx]);
      this.lista = true;
    })();
    this.carga = carga;
    carga.catch(() => {
      if (this.carga === carga) this.carga = this.bajada = null;
    });
    return carga;
  }

  private pedir(orden: Record<string, unknown>, transfer: Transferable[] = []): Promise<Respuesta> {
    if (!this.worker) {
      const w = new Worker(new URL('../workers/tts.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (ev: MessageEvent<Respuesta>) => {
        const p = this.pedidos.get(ev.data.requestId);
        this.pedidos.delete(ev.data.requestId);
        if (ev.data.error) p?.falla(new Error(ev.data.error));
        else p?.listo(ev.data);
      };
      w.onerror = (ev) => this.apagar(new Error(ev.message || 'the voice worker failed'));
      this.worker = w;
    }
    const requestId = ++this.n;
    return new Promise((listo, falla) => {
      this.pedidos.set(requestId, { listo, falla });
      this.worker!.postMessage({ ...orden, requestId }, transfer);
    });
  }

  decir(textos: string[], _lang: TtsLang, ritmo: number, oye: Oyente): void {
    this.quiere = textos;
    for (const t of this.listos.keys()) if (!textos.includes(t)) this.listos.delete(t);
    this.actual = { texto: textos[0], ritmo, oye, suena: false };
    this.sonar();
    void this.preparar();
  }

  private async preparar(): Promise<void> {
    if (this.haciendo) return;
    this.haciendo = true;
    let texto: string | undefined;
    try {
      for (;;) {
        texto = this.quiere.find((t) => !this.listos.has(t));
        const bytes = [...this.listos.values()].reduce((n, w) => n + w.byteLength, 0);
        if (texto === undefined || (bytes > TOPE_LISTO && texto !== this.actual?.texto)) return;
        const { wav } = await this.pedir({ type: 'synthesize', text: texto, speakerId: VOZ_CY.speakerId });
        if (this.quiere.includes(texto)) this.listos.set(texto, wav!);
        this.sonar();
      }
    } catch (err) {
      // One that is only getting ready is asked for again when its turn comes.
      if (this.actual?.texto === texto) this.actual?.oye.falla(err as Error);
    } finally {
      this.haciendo = false;
    }
  }

  /** Plays the sentence that is waited for, once it is ready. */
  private sonar(): void {
    const a = this.actual;
    const wav = a && this.listos.get(a.texto);
    if (!a || !wav || a.suena) return;
    a.suena = true;
    if (wav.byteLength <= CABECERA) return void queueMicrotask(() => this.actual === a && this.terminar());
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
    this.audio.src = this.url;
    this.audio.playbackRate = this.audio.defaultPlaybackRate = a.ritmo * RITMO_PIPER;
    this.audio.play().catch((err) => {
      if (this.actual === a) a.oye.falla(err);
    });
  }

  private terminar(): void {
    const a = this.actual;
    if (!a?.suena) return;
    this.actual = null;
    a.oye.termina();
  }

  /** Silence. What is ready stays, for a resume. */
  callar(): void {
    this.actual = null;
    this.audio.pause();
  }

  /** Stops a download: the bar was closed, or another text chosen. */
  dejarDeBajar(): void {
    if (!this.bajada) return;
    this.bajada.abort();
    this.carga = this.bajada = null;
  }

  private apagar(err: Error): void {
    this.worker?.terminate();
    this.worker = null;
    this.carga = null;
    this.lista = false;
    for (const p of this.pedidos.values()) p.falla(err);
    this.pedidos.clear();
    this.listos.clear();
  }

  reiniciar(): void {
    this.callar();
    this.quiere = [];
    this.apagar(new Error('restarted'));
  }
}
