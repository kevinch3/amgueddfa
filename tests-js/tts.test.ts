import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { borrarModelo, estadoModelo, obtenerModelo, sha256Hex } from '../src/lib/tts-cache';
import { pcmFloatToWav, phonemesToIds, type PiperConfig } from '../src/lib/tts-piper';
import { dividirEnOraciones, normalizarParaTts } from '../src/lib/tts-texto';
import { VOCES_TTS, esIdiomaTts, tamanoMb, urlModeloTts, vozParaIdioma, type VozTts } from '../src/lib/tts-voces';
import { TtsMotor, type TtsEstado } from '../src/scripts/tts-motor';

function fakeIdb(): IDBFactory {
  const stores = new Map<string, Map<string, unknown>>();
  const ensure = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name)!;
  };
  const makeReq = <T>(run: () => T) => {
    const req: Record<string, unknown> = {};
    queueMicrotask(() => {
      try {
        req.result = run();
        (req.onsuccess as (() => void) | undefined)?.();
      } catch (err) {
        req.error = err;
        (req.onerror as (() => void) | undefined)?.();
      }
    });
    return req as unknown as IDBRequest<T>;
  };

  return {
    open(name: string) {
      const req: Record<string, unknown> = {};
      queueMicrotask(() => {
        const db = {
          objectStoreNames: { contains: (s: string) => stores.has(`${name}:${s}`) },
          createObjectStore: (s: string) => ensure(`${name}:${s}`),
          close: () => undefined,
          transaction(storeName: string) {
            const map = ensure(`${name}:${storeName}`);
            const tx: Record<string, unknown> = {
              objectStore: () => ({
                get: (k: string) => makeReq(() => map.get(k)),
                put: (v: { id: string }) => {
                  const r = makeReq(() => {
                    map.set(v.id, v);
                    return v.id;
                  });
                  queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
                  return r;
                },
                delete: (k: string) => {
                  const r = makeReq(() => map.delete(k));
                  queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
                  return r;
                },
                clear: () => {
                  const r = makeReq(() => map.clear());
                  queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
                  return r;
                },
              }),
            };
            return tx as unknown as IDBTransaction;
          },
        };
        req.result = db;
        (req.onupgradeneeded as (() => void) | undefined)?.();
        (req.onsuccess as (() => void) | undefined)?.();
      });
      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;
}

describe('tts-voces', () => {
  it('supports Spanish and Welsh with ONNX artifacts only (no .ckpt checkpoints)', () => {
    expect(esIdiomaTts('es')).toBe(true);
    expect(esIdiomaTts('cy')).toBe(true);
    expect(esIdiomaTts('en')).toBe(false);
    expect(vozParaIdioma('es')?.id).toBe('es_AR-daniela-high');
    expect(vozParaIdioma('cy')?.id).toBe('cy_GB-bu_tts');
    expect(vozParaIdioma('cy')?.speakerId).toBe(0);
    expect(vozParaIdioma('fr')).toBeNull();

    for (const v of VOCES_TTS) {
      expect(v.modeloArchivo).toMatch(/\.onnx$/);
      expect(v.configArchivo).toMatch(/\.onnx\.json$/);
      expect(v.modeloArchivo).not.toMatch(/\.ckpt/);
      expect(v.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('builds R2 or custom override URLs cleanly', () => {
    expect(urlModeloTts('cy_GB-bu_tts/cy_GB-bu_tts.onnx', '')).toBe(
      'https://media.amgueddfa.org/tts/cy_GB-bu_tts/cy_GB-bu_tts.onnx',
    );
    expect(urlModeloTts('/es_AR-daniela-high/es_AR-daniela-high.onnx', 'http://localhost:8787/tts/')).toBe(
      'http://localhost:8787/tts/es_AR-daniela-high/es_AR-daniela-high.onnx',
    );
    expect(tamanoMb(77_061_326)).toBe(77);
  });
});

describe('tts-texto', () => {
  it('normalizes historical punctuation and abbreviations for Spanish and Welsh', () => {
    expect(normalizarParaTts('«Trelew» —págs. 65 & 66—\n\nSr. Hughes', 'es')).toBe(
      '"Trelew", página 65 y 66, Señor Hughes',
    );
    expect(normalizarParaTts('‘Y Drafod’ — Br. Jones & Parch. Davies', 'cy')).toBe(
      "'Y Drafod', Brawd Jones a Parchedig Davies",
    );
  });

  it('splits paragraphs into sentence chunks within maxChars', () => {
    const longText =
      'A las 11 de la mañana, la gente reunida en la estación esperaba a los pobladores del valle. ' +
      'Desde ahí partieron en procesión hasta el Gorsedd con banda de música, banderas y coros de las capillas del valle inferior del río Chubut.';
    const chunks = dividirEnOraciones(longText, 100);
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(100);
  });
});

describe('tts-piper', () => {
  it('maps IPA phonemes to Piper IDs with BOS, PAD, and EOS and NFD fallback', () => {
    const map: Record<string, number[]> = {
      '^': [1],
      $: [2],
      _: [0],
      a: [10],
      'ˈ': [20],
      b: [30],
    };
    expect(phonemesToIds(['b', 'ˈ', 'a'], map)).toEqual([1, 0, 30, 0, 20, 0, 10, 0, 2]);
  });

  it('encodes clamped 16-bit mono PCM WAV with valid RIFF header', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 2.0, -2.0]);
    const wav = pcmFloatToWav(samples, 22050);
    expect(wav.byteLength).toBe(44 + samples.length * 2);
    const view = new DataView(wav);
    expect(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))).toBe('RIFF');
    expect(String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11))).toBe('WAVE');
    expect(view.getUint32(24, true)).toBe(22050);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(44 + 6, true)).toBe(32767);
    expect(view.getInt16(44 + 8, true)).toBe(-32768);
  });
});

describe('tts-cache', () => {
  const bytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer;
  const expectedHash = createHash('sha256').update(Buffer.from(bytes)).digest('hex');
  const testVoice: VozTts = {
    id: 'test-voice',
    lang: 'cy',
    nombre: 'Test',
    calidad: 'medium',
    tamanoBytes: 8,
    speakerId: 0,
    modeloArchivo: 'test.onnx',
    configArchivo: 'test.onnx.json',
    sha256: expectedHash,
    licencia: 'CC0-1.0',
    fuenteUrl: 'https://example.org',
  };
  const cfg: PiperConfig = {
    audio: { sample_rate: 22050 },
    espeak: { voice: 'cy' },
    num_speakers: 1,
    phoneme_id_map: { '^': [1], $: [2], _: [0] },
  };
  const digest = async (_algo: string, data: BufferSource) => {
    const view = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const h = createHash('sha256').update(view).digest();
    return h.buffer.slice(h.byteOffset, h.byteOffset + h.byteLength);
  };

  it('downloads once, verifies SHA-256, caches in IndexedDB, and supports clearing', async () => {
    const idb = fakeIdb();
    let fetches = 0;
    const progress: number[] = [];
    const fetchMock = (async (url: string) => {
      fetches++;
      if (url.endsWith('.json')) {
        return new Response(JSON.stringify(cfg), { status: 200 });
      }
      return new Response(bytes, { status: 200, headers: { 'content-length': '8' } });
    }) as typeof fetch;

    const first = await obtenerModelo(testVoice, {
      baseUrl: 'http://localhost/tts',
      onProgress: (loaded) => progress.push(loaded),
      deps: { idb, fetch: fetchMock, digest },
    });
    expect(first.fromCache).toBe(false);
    expect(fetches).toBe(2);
    expect(progress.at(-1)).toBe(8);
    expect(await sha256Hex(first.onnx, digest)).toBe(expectedHash);

    const status = await estadoModelo(testVoice, { idb });
    expect(status).toEqual({ cached: true, bytes: 8 });

    const second = await obtenerModelo(testVoice, {
      baseUrl: 'http://localhost/tts',
      deps: { idb, fetch: fetchMock, digest },
    });
    expect(second.fromCache).toBe(true);
    expect(fetches).toBe(2);

    await borrarModelo(testVoice.id, { idb });
    expect(await estadoModelo(testVoice, { idb })).toEqual({ cached: false, bytes: 0 });
  });

  it('rejects and refuses to cache a model with mismatched SHA-256', async () => {
    const idb = fakeIdb();
    const badVoice: VozTts = { ...testVoice, sha256: '0'.repeat(64) };
    const fetchMock = (async (url: string) => {
      if (url.endsWith('.json')) return new Response(JSON.stringify(cfg), { status: 200 });
      return new Response(bytes, { status: 200 });
    }) as typeof fetch;

    await expect(
      obtenerModelo(badVoice, { baseUrl: 'http://localhost/tts', deps: { idb, fetch: fetchMock, digest } }),
    ).rejects.toThrow(/SHA-256 mismatch/);
    expect(await estadoModelo(badVoice, { idb })).toEqual({ cached: false, bytes: 0 });
  });
});

describe('tts-motor', () => {
  // Node has no IndexedDB, so no voice is ever cached here.
  const bloques = [{ oraciones: ['Un.'] }] as unknown as Parameters<TtsMotor['setTarget']>[1];
  const visto = () => {
    const estados: TtsEstado[] = [];
    const motor = new TtsMotor('/tts/', { onStateChange: (s) => estados.push(s.estado), onBlockChange: () => {} });
    return { estados, motor };
  };

  it('never says ready while it checks whether the first voice is downloaded', async () => {
    const { estados, motor } = visto();
    await motor.setTarget(vozParaIdioma('es')!, bloques);
    expect(estados).toEqual(['idle', 'needs-download']);
  });

  it('does not carry a downloaded voice over to the next language', async () => {
    const { estados, motor } = visto();
    await motor.setTarget(vozParaIdioma('es')!, bloques);
    (motor as unknown as { snap: { cached: boolean } }).snap.cached = true;
    estados.length = 0;
    await motor.setTarget(vozParaIdioma('cy')!, bloques);
    expect(estados).toEqual(['idle', 'needs-download']);
  });
});
