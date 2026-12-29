// The trimmed read-aloud data says exactly what the whole package says (scripts/tts_datos.mjs).
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DICCIONARIOS, DE_LAS_VOCES, VOCES_ESPEAK, alcance, fonemas, lista, original, recortar, todasLasLetras } from '../scripts/tts_datos.mjs';
import { VOCES_TTS } from '../src/lib/tts-voces';

const entero = original();
const corto = recortar(entero.js, entero.data);
const sum = (b: Buffer) => createHash('sha256').update(b).digest('hex');

describe('read-aloud data', () => {
  it('keeps the dictionary of every language that has a voice', () => {
    expect([...DE_LAS_VOCES].sort()).toEqual([...new Set(VOCES_TTS.map((v) => v.lang))].sort());
  });

  it('drops dictionaries only, keeps the rest byte for byte, and repeats exactly', () => {
    const bytes = (p: typeof entero) => new Map(lista(p.js).map((f) => [f.filename, sum(p.data.subarray(f.start, f.end))]));
    const antes = bytes(entero);
    const despues = bytes(corto);
    for (const [k, v] of despues) expect(antes.get(k)).toBe(v);
    const fuera = [...antes.keys()].filter((k) => !despues.has(k));
    expect(fuera.length).toBeGreaterThan(80);
    for (const k of fuera) expect(k).toMatch(/_dict$/);
    for (const l of DICCIONARIOS) expect(despues.has(`/espeak-ng-data/${l}_dict`)).toBe(true);
    expect(lista(corto.js).at(-1)!.end).toBe(corto.data.length);
    expect(corto.data.length).toBeLessThan(3_000_000);
    const otra = recortar(entero.js, entero.data);
    expect(otra.js).toBe(corto.js);
    expect(sum(otra.data)).toBe(sum(corto.data));
  });

  it('ties the loader to its own data, for a browser that stored an older copy', () => {
    expect(corto.js).toContain(`piper_phonemize.data?v=${sum(corto.data).slice(0, 10)}"`);
  });

  it('refuses a package it does not know', () => {
    expect(() => recortar('nothing', entero.data)).toThrow(/file list/);
    expect(() => recortar(entero.js, entero.data.subarray(1))).toThrow(/do not match/);
    expect(() => recortar(entero.js, entero.data, ['cy', 'xx'])).toThrow(/xx/);
  });

  it('says the same as the whole package, foreign letters and symbols included', async () => {
    const textos = [
      'La suelta de decenas de palomas, símbolo de la paz, en 1982. Trevelin y Llanuwchllyn.',
      "Yr oedd yn argyhoeddedig y byddai i'r holl Ysbaenwyr, 1919. Pŵer y tŷ.",
      'Un weekend con el «Mimosa»: £5, 10 % y 3½ libras, Å ł ő ß œ.',
      'Привет мир', 'Ελλάδα', '中文 日本語', 'שלום', 'مرحبا', 'हिन्दी', 'বাংলা', 'ਪੰਜਾਬੀ', 'ગુજરાતી', 'தமிழ்', 'తెలుగు', 'ಕನ್ನಡ',
      'മലയാളം', 'සිංහල', 'ไทย', 'አማርኛ', '한국어', 'ქართული', 'Հայերեն', '🙂 № ² €',
    ];
    for (const voz of VOCES_ESPEAK) {
      const a = await fonemas(entero, voz, textos);
      const b = await fonemas(corto, voz, textos);
      expect(a.lineas.filter((l: string) => l.startsWith('{')).length).toBeGreaterThanOrEqual(textos.length);
      expect(b.lineas).toEqual(a.lineas);
    }
  });

  it('no character of any script asks for a dictionary left out', async () => {
    for (const voz of DE_LAS_VOCES) {
      const pedidos = await alcance(entero, voz, todasLasLetras());
      expect(pedidos, voz).toEqual(expect.arrayContaining([voz, 'en']));
      expect(pedidos.filter((l) => !DICCIONARIOS.includes(l)), voz).toEqual([]);
    }
  }, 120_000);
});
