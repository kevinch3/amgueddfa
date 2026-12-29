// Which device voice reads a text (lib/tts-sistema.ts), against lists like those browsers give.
import { describe, expect, it } from 'vitest';
import { elegirVoz, empresaDe, enApp, etiqueta, type VozSistemaInfo } from '../src/lib/tts-sistema';

const v = (name: string, lang: string, localService = true, voiceURI = name): VozSistemaInfo => ({ name, lang, localService, voiceURI });
const elegida = (...a: Parameters<typeof elegirVoz>) => {
  const e = elegirVoz(...a);
  return e.tipo === 'voz' ? e.voz.name : e.tipo;
};

const GOOGLE = [v('Google español', 'es-ES', false), v('Google español de Estados Unidos', 'es-US', false), v('Google UK English Female', 'en-GB', false)];
const IOS = [v('Mónica', 'es-ES', true, 'com.apple.voice.compact.es-ES.Monica'), v('Paulina', 'es-MX', true, 'com.apple.voice.compact.es-MX.Paulina'), v('Eddy (Spanish (Mexico))', 'es-MX', true, 'com.apple.eloquence.es-MX.Eddy'), v('Daniel', 'en-GB')];
const EDGE = [v('Microsoft Helena - Spanish (Spain)', 'es-ES'), v('Microsoft Elena Online (Natural) - Spanish (Argentina)', 'es-AR', false), v('Microsoft Nia Online (Natural) - Welsh (United Kingdom)', 'cy-GB', false)];
const ANDROID = [v('español España', 'es_ES'), v('español Estados Unidos', 'es_US'), v('galés Reino Unido', 'cy_GB'), v('inglés Reino Unido', 'en_GB')];
const ESPEAK = [v('Spanish (Latin America)', 'es-419', true, 'Spanish (Latin America) espeak-ng'), v('Welsh', 'cy', true, 'Welsh espeak-ng')];

describe('the voice for Spanish', () => {
  it('takes an installed one, closest accent first, never a robotic one while there is another', () => {
    expect(elegida(IOS, 'es', 'preguntar')).toBe('Paulina');
    expect(elegida([...IOS, v('Isabela', 'es-AR')], 'es', 'preguntar')).toBe('Isabela');
    expect(elegida(ANDROID, 'es', 'preguntar', true)).toBe('español Estados Unidos');
    expect(elegida([v('Mónica', 'es-ES'), v('Mónica (Enhanced)', 'es-ES')], 'es', 'no')).toBe('Mónica (Enhanced)');
  });

  it('prefers an installed voice to a better one from the internet, even with permission', () => {
    expect(elegida(EDGE, 'es', 'si')).toBe('Microsoft Helena - Spanish (Spain)');
  });

  it('never uses an internet voice without permission, and says whose it is', () => {
    expect(elegirVoz(GOOGLE, 'es', 'preguntar')).toEqual({ tipo: 'preguntar', empresa: 'Google' });
    expect(elegida(GOOGLE, 'es', 'si')).toBe('Google español de Estados Unidos');
    expect(elegida(GOOGLE, 'es', 'no')).toBe('rechazada'); // the bar can offer the question again
    expect(elegirVoz([...ESPEAK, ...GOOGLE], 'es', 'preguntar').tipo).toBe('preguntar');
  });

  it('leaves the robotic one for when there is nothing else', () => {
    expect(elegida(ESPEAK, 'es', 'preguntar')).toBe('Spanish (Latin America)');
    expect(elegida([...ESPEAK, ...GOOGLE], 'es', 'no')).toBe('Spanish (Latin America)');
    expect(elegida([v('Spanish', 'es', true, 'urn:moz-tts:speechd:Spanish?es'), v('Mónica', 'es-ES')], 'es', 'no')).toBe('Mónica');
  });

  it('never reads it with a voice of another language, or with a nameless one', () => {
    expect(elegida([v('Daniel', 'en-GB'), v('Luciana', 'pt-BR'), v('Estonian', 'est')], 'es', 'si')).toBe('ninguna');
    expect(elegida([v('undefined', 'es-MX'), v('', 'es-MX')], 'es', 'si')).toBe('ninguna');
    expect(elegida([], 'es', 'si')).toBe('ninguna');
  });
});

describe('the voice for Welsh', () => {
  it('is the site\'s own unless a good one is installed', () => {
    for (const lista of [EDGE, ESPEAK, IOS, []]) expect(elegida(lista, 'cy', 'si')).toBe('ninguna');
    expect(elegida([v('Gwyneth', 'cy-GB')], 'cy', 'no')).toBe('Gwyneth');
  });

  it('does not trust Android\'s list', () => {
    expect(elegida(ANDROID, 'cy', 'si', true)).toBe('ninguna');
  });
});

it('reads language tags as browsers write them', () => {
  expect(['es_US', 'spa-ESP-f00', 'spa-ARG', 'es-419', 'cym'].map(etiqueta)).toEqual(['es-us', 'es-esp', 'es-ar', 'es-419', 'cy']);
  expect(empresaDe(v('Acapela Ana', 'es-ES', false))).toBe('Acapela Ana');
});

it('knows an app\'s own browser', () => {
  expect(enApp('Mozilla/5.0 (Linux; Android 14; SM-A145M; wv) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36')).toBe(true);
  expect(enApp('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36')).toBe(false);
});
