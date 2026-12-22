// Main-thread TTS playback controller: manages model download/cache, Web Worker
// synthesis with 1-chunk lookahead, progressive WAV playback via HTMLAudioElement
// (preserving pitch across speed changes), and clean resource revocation.
import { borrarModelo, estadoModelo, obtenerModelo } from '../lib/tts-cache';
import type { TtsBloque } from '../lib/tts-texto';
import type { VozTts } from '../lib/tts-voces';

export type TtsEstado =
  | 'idle'
  | 'needs-download'
  | 'downloading'
  | 'initializing'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'error';

export interface TtsSnapshot {
  estado: TtsEstado;
  bloqueActual: number;
  totalBloques: number;
  progresoDescarga: number; // 0..1
  cached: boolean;
  error?: string;
}

export interface TtsControllerCallbacks {
  onStateChange(snap: TtsSnapshot): void;
  onBlockChange(index: number): void;
}

interface ChunkRef {
  blockIndex: number;
  sentenceIndex: number;
  text: string;
}

type WorkerResponse =
  | { type: 'ready'; requestId: number; voiceId: string }
  | { type: 'synthesized'; requestId: number; wav: ArrayBuffer }
  | { type: 'disposed'; requestId: number }
  | { type: 'error'; requestId: number; error: string };

export class TtsMotor {
  private worker: Worker | null = null;
  private nextReqId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

  private activeVoice: VozTts | null = null;
  private initializedVoiceId: string | null = null;
  private bloques: TtsBloque[] = [];
  private chunks: ChunkRef[] = [];
  private chunkCursor = 0;
  private playbackRate = 1;
  private runToken = 0;

  private audio: HTMLAudioElement | null = null;
  private activeBlobUrl: string | null = null;
  private prefetched = new Map<number, Promise<ArrayBuffer>>();
  private downloadAbort: AbortController | null = null;
  private pauseRequested = false;
  private resumeWaiter: (() => void) | null = null;

  private snap: TtsSnapshot = {
    estado: 'idle',
    bloqueActual: -1,
    totalBloques: 0,
    progresoDescarga: 0,
    cached: false,
  };

  constructor(
    private wasmBaseUrl: string,
    private cb: TtsControllerCallbacks,
    private mediaTitle = 'Amgueddfa',
  ) {}

  get snapshot(): TtsSnapshot {
    return { ...this.snap };
  }

  private emit(patch: Partial<TtsSnapshot>): void {
    this.snap = { ...this.snap, ...patch };
    this.cb.onStateChange(this.snapshot);
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(new URL('../workers/tts.worker.ts', import.meta.url), { type: 'module' });
    w.addEventListener('message', (ev: MessageEvent<WorkerResponse>) => {
      const msg = ev.data;
      const entry = this.pending.get(msg.requestId);
      if (!entry) return;
      this.pending.delete(msg.requestId);
      if (msg.type === 'error') entry.reject(new Error(msg.error));
      else entry.resolve(msg);
    });
    w.addEventListener('error', (ev) => {
      for (const [, p] of this.pending) p.reject(new Error(ev.message || 'TTS Worker failed'));
      this.pending.clear();
    });
    this.worker = w;
    return w;
  }

  private callWorker<T extends WorkerResponse>(
    payload: Record<string, unknown>,
    transfer: Transferable[] = [],
  ): Promise<T> {
    const w = this.ensureWorker();
    const requestId = this.nextReqId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      w.postMessage({ ...payload, requestId }, transfer);
    });
  }

  async setTarget(voz: VozTts, bloques: TtsBloque[], title?: string): Promise<void> {
    this.stop();
    this.activeVoice = voz;
    this.bloques = bloques;
    if (title) this.mediaTitle = title;
    this.chunks = [];
    bloques.forEach((b, bi) => {
      b.oraciones.forEach((text, si) => {
        this.chunks.push({ blockIndex: bi, sentenceIndex: si, text });
      });
    });
    this.chunkCursor = 0;

    const st = await estadoModelo(voz);
    const ready = st.cached || this.initializedVoiceId === voz.id;
    this.emit({
      estado: ready ? 'ready' : 'needs-download',
      bloqueActual: -1,
      totalBloques: bloques.length,
      progresoDescarga: st.cached ? 1 : 0,
      cached: st.cached,
      error: undefined,
    });
  }

  setRate(rate: number): void {
    this.playbackRate = Math.max(0.5, Math.min(2.0, rate));
    if (this.audio) this.audio.playbackRate = this.playbackRate;
  }

  async prepareAndPlay(): Promise<void> {
    if (!this.activeVoice || this.chunks.length === 0) return;

    if (this.snap.estado === 'paused' && this.audio) {
      await this.resume();
      return;
    }

    const token = ++this.runToken;
    const voz = this.activeVoice;

    try {
      if (this.initializedVoiceId !== voz.id) {
        this.downloadAbort?.abort();
        this.downloadAbort = new AbortController();

        const st = await estadoModelo(voz);
        this.emit({
          estado: st.cached ? 'initializing' : 'downloading',
          progresoDescarga: st.cached ? 1 : 0,
          error: undefined,
        });

        const { onnx, config } = await obtenerModelo(voz, {
          signal: this.downloadAbort.signal,
          onProgress: (loaded, total) => {
            if (token !== this.runToken) return;
            this.emit({
              estado: 'downloading',
              progresoDescarga: total > 0 ? Math.min(1, loaded / total) : 0,
            });
          },
        });
        if (token !== this.runToken) return;

        this.emit({ estado: 'initializing', cached: true, progresoDescarga: 1 });
        await this.callWorker(
          {
            type: 'init',
            voiceId: voz.id,
            onnxBuffer: onnx,
            config,
            wasmBaseUrl: this.wasmBaseUrl,
          },
          [onnx],
        );
        if (token !== this.runToken) return;
        this.initializedVoiceId = voz.id;
      }

      await this.playFromCursor(token);
    } catch (err) {
      if (token !== this.runToken) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        const st = await estadoModelo(voz);
        this.emit({ estado: st.cached ? 'ready' : 'needs-download', progresoDescarga: 0 });
        return;
      }
      this.emit({
        estado: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  pause(): void {
    if (this.snap.estado !== 'playing') return;
    if (this.audio) {
      this.audio.pause();
    } else {
      this.pauseRequested = true;
    }
    this.emit({ estado: 'paused' });
    this.updateMediaSession('paused');
  }

  async resume(): Promise<void> {
    if (this.snap.estado !== 'paused') return;
    this.pauseRequested = false;
    if (this.resumeWaiter) {
      const wake = this.resumeWaiter;
      this.resumeWaiter = null;
      this.emit({ estado: 'playing' });
      this.updateMediaSession('playing');
      wake();
      return;
    }
    if (!this.audio) return;
    try {
      await this.audio.play();
      this.emit({ estado: 'playing' });
      this.updateMediaSession('playing');
    } catch (err) {
      this.emit({ estado: 'error', error: err instanceof Error ? err.message : String(err) });
    }
  }

  stop(): void {
    this.runToken++;
    this.pauseRequested = false;
    if (this.resumeWaiter) {
      const wake = this.resumeWaiter;
      this.resumeWaiter = null;
      wake();
    }
    this.downloadAbort?.abort();
    this.downloadAbort = null;
    this.prefetched.clear();
    this.cleanupAudio();
    this.chunkCursor = 0;
    this.cb.onBlockChange(-1);
    const hasVoice = Boolean(this.activeVoice);
    const ready = this.snap.cached || (hasVoice && this.initializedVoiceId === this.activeVoice!.id);
    this.emit({
      estado: hasVoice ? (ready ? 'ready' : 'needs-download') : 'idle',
      bloqueActual: -1,
      error: undefined,
    });
    this.updateMediaSession('none');
  }

  async jumpBlock(delta: number): Promise<void> {
    if (!this.bloques.length) return;
    const curBlock = this.snap.bloqueActual >= 0 ? this.snap.bloqueActual : 0;
    const targetBlock = Math.max(0, Math.min(this.bloques.length - 1, curBlock + delta));
    const idx = this.chunks.findIndex((c) => c.blockIndex === targetBlock);
    if (idx < 0) return;

    const wasPlayingOrPaused = this.snap.estado === 'playing' || this.snap.estado === 'paused';
    this.runToken++;
    this.cleanupAudio();
    this.prefetched.clear();
    this.chunkCursor = idx;
    this.cb.onBlockChange(targetBlock);
    this.emit({ bloqueActual: targetBlock });

    if (wasPlayingOrPaused) {
      const token = this.runToken;
      await this.playFromCursor(token);
    }
  }

  async clearCachedVoice(): Promise<void> {
    if (!this.activeVoice) return;
    const id = this.activeVoice.id;
    this.stop();
    if (this.initializedVoiceId === id) {
      await this.callWorker({ type: 'dispose' }).catch(() => {});
      this.initializedVoiceId = null;
    }
    await borrarModelo(id);
    this.emit({ estado: 'needs-download', cached: false, progresoDescarga: 0 });
  }

  destroy(): void {
    this.stop();
    this.worker?.terminate();
    this.worker = null;
    this.pending.clear();
  }

  private synthChunk(index: number): Promise<ArrayBuffer> {
    const existing = this.prefetched.get(index);
    if (existing) return existing;
    const chunk = this.chunks[index];
    const speakerId = this.activeVoice?.speakerId ?? null;
    const p = this.callWorker<Extract<WorkerResponse, { type: 'synthesized' }>>({
      type: 'synthesize',
      text: chunk.text,
      speakerId,
    }).then((res) => res.wav);
    this.prefetched.set(index, p);
    return p;
  }

  private async playFromCursor(token: number): Promise<void> {
    this.registerMediaSession();

    while (token === this.runToken && this.chunkCursor < this.chunks.length) {
      const idx = this.chunkCursor;
      const chunk = this.chunks[idx];
      this.cb.onBlockChange(chunk.blockIndex);
      this.emit({ estado: 'playing', bloqueActual: chunk.blockIndex });
      this.updateMediaSession('playing');

      // Start synthesizing the next sentence in parallel while this one is generated/played.
      if (idx + 1 < this.chunks.length) void this.synthChunk(idx + 1);

      const wav = await this.synthChunk(idx);
      this.prefetched.delete(idx);
      if (token !== this.runToken) return;

      if (this.pauseRequested) {
        await new Promise<void>((resolve) => {
          this.resumeWaiter = resolve;
        });
        if (token !== this.runToken) return;
      }

      await this.playWavBuffer(wav, token);
      if (token !== this.runToken) return;
      this.chunkCursor = idx + 1;
    }

    if (token === this.runToken) {
      this.stop();
    }
  }

  private playWavBuffer(wav: ArrayBuffer, token: number): Promise<void> {
    return new Promise((resolve, reject) => {
      if (token !== this.runToken) {
        resolve();
        return;
      }
      this.cleanupAudio();
      const blob = new Blob([wav], { type: 'audio/wav' });
      const blobUrl = URL.createObjectURL(blob);
      this.activeBlobUrl = blobUrl;

      const audio = new Audio(blobUrl);
      audio.preservesPitch = true;
      audio.playbackRate = this.playbackRate;
      this.audio = audio;

      const done = () => {
        if (this.audio === audio) this.cleanupAudio();
        resolve();
      };
      audio.addEventListener('ended', done, { once: true });
      audio.addEventListener(
        'error',
        () => {
          this.cleanupAudio();
          reject(new Error('Audio playback failed'));
        },
        { once: true },
      );

      void audio.play().catch((err) => {
        if (token !== this.runToken) {
          resolve();
          return;
        }
        this.cleanupAudio();
        reject(err instanceof Error ? err : new Error(String(err)));
      });
    });
  }

  private cleanupAudio(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio = null;
    }
    if (this.activeBlobUrl) {
      URL.revokeObjectURL(this.activeBlobUrl);
      this.activeBlobUrl = null;
    }
  }

  private registerMediaSession(): void {
    const ms = navigator.mediaSession;
    if (!ms) return;
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: this.mediaTitle,
        artist: this.activeVoice?.nombre ?? 'Amgueddfa',
      });
    }
    try {
      ms.setActionHandler('play', () => void this.prepareAndPlay());
      ms.setActionHandler('pause', () => this.pause());
      ms.setActionHandler('stop', () => this.stop());
      ms.setActionHandler('previoustrack', () => void this.jumpBlock(-1));
      ms.setActionHandler('nexttrack', () => void this.jumpBlock(1));
    } catch {
      /* some browsers disallow certain action handlers */
    }
  }

  private updateMediaSession(state: MediaSessionPlaybackState): void {
    if (navigator.mediaSession) {
      navigator.mediaSession.playbackState = state;
    }
  }
}
