// iPhone and iPad. The system's voice obeys the silent switch: with it on, the page believes it is reading and
// nothing is heard. A page that plays sound of its own as «playback» is heard anyway, as a video is, so while the
// voice reads, a silent sound plays with it.
type Sesion = { type: string };

/** An iPad calls itself a Mac, and no Mac has a touch screen. */
export const esAppleTactil = (ua: string, toques: number): boolean => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1);

/** One second of silence, as a WAV of 8-bit samples. */
export function silencio(): Blob {
  const n = 8000;
  const b = new DataView(new ArrayBuffer(44 + n));
  const letras = (en: number, s: string) => [...s].forEach((c, i) => b.setUint8(en + i, c.charCodeAt(0)));
  letras(0, 'RIFF');
  b.setUint32(4, 36 + n, true);
  letras(8, 'WAVEfmt ');
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); // PCM
  b.setUint16(22, 1, true); // mono
  b.setUint32(24, n, true);
  b.setUint32(28, n, true);
  b.setUint16(32, 1, true);
  b.setUint16(34, 8, true);
  letras(36, 'data');
  b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return new Blob([b], { type: 'audio/wav' });
}

export class SonidoApple {
  private audio: HTMLAudioElement | null = null;

  constructor(private sesion: Sesion | undefined, private crear: () => HTMLAudioElement) {}

  /** Before the voice speaks, the first time inside the click. */
  despertar(): void {
    if (this.audio && !this.audio.paused) return;
    this.tipo('playback');
    if (!this.audio) {
      this.audio = this.crear();
      this.audio.loop = true;
    }
    // Refused, there is still the voice, with the switch off.
    this.audio.play()?.catch(() => {});
  }

  /** Lets go of the sound: other apps' music may come back. */
  dormir(): void {
    if (!this.audio || this.audio.paused) return;
    this.audio.pause();
    this.tipo('auto');
  }

  private tipo(type: string): void {
    try {
      if (this.sesion) this.sesion.type = type;
    } catch {
      /* before iOS 16.4 there is no such thing */
    }
  }
}
