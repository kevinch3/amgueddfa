// Which voice of the device or the browser (Web Speech API) reads a text. Pure: the list, the answer about
// internet voices and the platform come from outside (scripts/tts-voz-sistema.ts).
//   1. a voice installed on the device; for Spanish, es-AR, then the rest of Latin America, then Spain;
//   2. a voice that uses the internet, only with permission: the text goes to the company that makes it;
//   3. an installed robotic voice, when there is nothing else.
// A text is never read by a voice of another language.
import type { TtsLang } from './tts-voces';

export type VozSistemaInfo = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'voiceURI' | 'localService'>;
export type Permiso = 'preguntar' | 'si' | 'no';

export type Eleccion<V> =
  | { tipo: 'voz'; voz: V }
  | { tipo: 'preguntar'; empresa: string }
  | { tipo: 'rechazada' }
  | { tipo: 'ninguna' };

/** "es_US", "spa-ARG-f00" → "es-us", "es-ar". */
export function etiqueta(lang: string): string {
  return lang.toLowerCase().replace(/_/g, '-').replace(/^spa\b/, 'es').replace(/^cym\b/, 'cy').replace(/^es-arg\b/, 'es-ar').split('-').slice(0, 2).join('-');
}

// eSpeak (and what Firefox lists from speech-dispatcher on Linux, nearly always eSpeak) and Apple's Eloquence, by its names.
const ROBOTICA = /espeak|eloquence|moz-tts:speechd|^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
const MEJOR = /enhanced|premium|natural|neural|mejorad/i;

const esRobotica = (v: VozSistemaInfo): boolean => ROBOTICA.test(v.name) || ROBOTICA.test(v.voiceURI);

/** Lower is better. Region first (an accent close to the reader's), then the better recording. */
function puesto(v: VozSistemaInfo): number {
  const [lang, region] = etiqueta(v.lang).split('-');
  const lejos = lang !== 'es' || region === 'ar' ? 0 : region === 'es' || region === 'esp' || !region ? 2 : 1;
  return lejos * 2 + (MEJOR.test(`${v.name} ${v.voiceURI}`) ? 0 : 1);
}

function mejor<V extends VozSistemaInfo>(voces: V[]): V | undefined {
  return voces.reduce<V | undefined>((a, b) => (a && puesto(a) <= puesto(b) ? a : b), undefined);
}

/** Who receives the text when this voice reads it. */
export function empresaDe(v: VozSistemaInfo): string {
  return ['Google', 'Microsoft', 'Apple', 'Amazon'].find((e) => `${v.name} ${v.voiceURI}`.toLowerCase().includes(e.toLowerCase())) ?? v.name;
}

export function elegirVoz<V extends VozSistemaInfo>(voces: readonly V[], lang: TtsLang, permiso: Permiso, android = false): Eleccion<V> {
  // Some browsers list voices with no name or language, or called "undefined" (Edge 150).
  const suyas = voces.filter((v) => v.name && v.lang && !/undefined/i.test(`${v.name} ${v.lang}`) && etiqueta(v.lang).split('-')[0] === lang);
  const instaladas = suyas.filter((v) => v.localService);
  const buena = mejor(instaladas.filter((v) => !esRobotica(v)));
  if (lang === 'cy') {
    // Welsh has its own voice (Bangor's), so only a good installed one takes its place. Android lists languages
    // even when their voice is missing, and then reads them in English.
    return buena && !android ? { tipo: 'voz', voz: buena } : { tipo: 'ninguna' };
  }
  if (buena) return { tipo: 'voz', voz: buena };
  const remota = mejor(suyas.filter((v) => !v.localService && !esRobotica(v)));
  if (remota && permiso === 'si') return { tipo: 'voz', voz: remota };
  if (remota && permiso === 'preguntar') return { tipo: 'preguntar', empresa: empresaDe(remota) };
  const robotica = mejor(instaladas);
  if (robotica) return { tipo: 'voz', voz: robotica };
  return { tipo: remota ? 'rechazada' : 'ninguna' };
}

/** An app's own browser (Android WebView, Facebook, Instagram…), where a page may have no voices at all. */
export const enApp = (ua: string): boolean => /; wv\)|FBAN|FBAV|Instagram|Line\//.test(ua);
