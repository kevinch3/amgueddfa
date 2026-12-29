// The languages that can be listened to, and the voices the site brings for the browser (Piper ONNX + WASM):
// only Welsh. Spanish is read by the device's own voice (lib/tts-sistema.ts).
// Pure module: safe to import in Node/Vitest, Astro build, browser scripts, and Web Workers.
import { MEDIA_BASE } from './paths';

export type TtsLang = 'es' | 'cy';

/** Reading speeds of the setting `velocidad` (lib/lectura.ts). */
export const RITMOS = { normal: 1, lenta: 0.8, rapida: 1.25 } as const;
/** The Bangor voice speaks fast: its normal is a little slower, easier to follow. */
export const RITMO_PIPER = 0.85;

export interface VozTts {
  id: string;
  lang: TtsLang;
  nombre: string;
  tamanoBytes: number;
  /** Speaker index for multi-speaker models (e.g. cy_GB-bu_tts); null for single-speaker models. */
  speakerId: number | null;
  modeloArchivo: string;
  configArchivo: string;
  sha256: string;
  licencia: string;
  fuenteUrl: string;
}

export const VOCES_TTS: readonly VozTts[] = [
  {
    id: 'cy_GB-bu_tts',
    lang: 'cy',
    nombre: 'Techiaith Bangor (gogledd)',
    tamanoBytes: 77_061_326,
    // Northern Welsh female ('benyw-gogledd-pro' in cy_GB-bu_tts.onnx.json), matching Patagonian register.
    speakerId: 0,
    modeloArchivo: 'cy_GB-bu_tts/cy_GB-bu_tts.onnx',
    configArchivo: 'cy_GB-bu_tts/cy_GB-bu_tts.onnx.json',
    sha256: '13511d46f195733c36f5e443be34c0c0dcaf3f43c7e0f8ecd9a1808107e44ac9',
    licencia: 'CC0-1.0',
    fuenteUrl: 'https://huggingface.co/techiaith/cy_GB-bu_tts',
  },
];

export const VOZ_CY = VOCES_TTS[0];

export function esIdiomaTts(lang: string | null | undefined): lang is TtsLang {
  return lang === 'es' || lang === 'cy';
}

export function urlModeloTts(
  archivo: string,
  base: string | undefined = import.meta.env?.PUBLIC_TTS_BASE,
): string {
  const b = (base && base.trim() ? base : `${MEDIA_BASE}/tts`).replace(/\/+$/, '');
  return `${b}/${archivo.replace(/^\/+/, '')}`;
}

export function tamanoMb(bytes: number): number {
  return Math.max(1, Math.round(bytes / 1_000_000));
}
