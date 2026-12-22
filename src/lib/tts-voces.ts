// Voice registry and URL helpers for local browser TTS (Piper ONNX + WASM).
// Pure module: safe to import in Node/Vitest, Astro build, browser scripts, and Web Workers.
import { MEDIA_BASE } from './paths';

export type TtsLang = 'es' | 'cy';

/** The one reading speed: a little slower than the voices' own, easier to follow. */
export const VELOCIDAD_TTS = 0.85;

export interface VozTts {
  id: string;
  lang: TtsLang;
  nombre: string;
  calidad: 'medium' | 'high';
  tamanoBytes: number;
  /** Speaker index for multi-speaker models (e.g. cy_GB-bu_tts); null for single-speaker models. */
  speakerId: number | null;
  modeloArchivo: string;
  configArchivo: string;
  sha256: string;
  licencia: string;
  fuenteUrl: string;
}

export const TTS_LANGS: readonly TtsLang[] = ['es', 'cy'];

export const VOCES_TTS: readonly VozTts[] = [
  {
    id: 'es_AR-daniela-high',
    lang: 'es',
    nombre: 'Daniela (es-AR)',
    calidad: 'high',
    tamanoBytes: 114_199_011,
    speakerId: null,
    modeloArchivo: 'es_AR-daniela-high/es_AR-daniela-high.onnx',
    configArchivo: 'es_AR-daniela-high/es_AR-daniela-high.onnx.json',
    sha256: '7ceb1fc0dab349418c5b54a639ae9ee595212d7c9ea422220d8419163d5cc985',
    licencia: 'CC BY-SA 4.0',
    fuenteUrl: 'https://huggingface.co/rhasspy/piper-voices',
  },
  {
    id: 'cy_GB-bu_tts',
    lang: 'cy',
    nombre: 'Techiaith Bangor (gogledd)',
    calidad: 'medium',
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

export function esIdiomaTts(lang: string | null | undefined): lang is TtsLang {
  return lang === 'es' || lang === 'cy';
}

export function vozParaIdioma(lang: string | null | undefined): VozTts | null {
  if (!esIdiomaTts(lang)) return null;
  return VOCES_TTS.find((v) => v.lang === lang) ?? null;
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
