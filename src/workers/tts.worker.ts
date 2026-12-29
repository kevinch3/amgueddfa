// Dedicated Web Worker for local Piper TTS synthesis (espeak-ng WASM + ONNX Runtime Web WASM).
// Runs off the main UI thread, assumes CPU/WASM only (no WebGPU, no COOP/COEP threads).
import * as ort from 'onnxruntime-web/wasm';
import { pcmFloatToWav, phonemesToIds, type PiperConfig } from '../lib/tts-piper';

type WorkerRequest =
  | {
      type: 'init';
      requestId: number;
      onnxBuffer: ArrayBuffer;
      config: PiperConfig;
      wasmBaseUrl: string;
    }
  | {
      type: 'synthesize';
      requestId: number;
      text: string;
      speakerId: number | null;
    };

interface PhonemizerModule {
  callMain(args: string[]): number;
}

let session: ort.InferenceSession | null = null;
let currentConfig: PiperConfig | null = null;
let phonemizer: PhonemizerModule | null = null;
let stdoutBuffer: string[] = [];
/** Its memory is fixed and never freed: it breaks after 62 sentences of 200 letters (119 of 10), so a new one takes over before (#452). */
const FRASES_POR_FONETIZADOR = 40;
let frasesDichas = 0;
/** Fetched once: each new phonemizer starts from the same bytes. */
let piezasFonetizador: Promise<{ crear: (args: Record<string, unknown>) => Promise<PhonemizerModule>; wasmBinary: ArrayBuffer; data: ArrayBuffer }> | null = null;

async function traerFonetizador(base: string) {
  const bytes = async (file: string) => {
    const res = await fetch(`${base}${file}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${file}`);
    return res.arrayBuffer();
  };
  const mod = (await import(/* @vite-ignore */ `${base}piper_phonemize.mjs`)) as { default: (args: Record<string, unknown>) => Promise<PhonemizerModule>; datos: string };
  const [wasmBinary, data] = await Promise.all([bytes('piper_phonemize.wasm'), bytes(mod.datos)]);
  return { crear: mod.default, wasmBinary, data };
}

async function nuevoFonetizador(base?: string): Promise<PhonemizerModule> {
  if (base) piezasFonetizador ??= traerFonetizador(base);
  const { crear, wasmBinary, data } = await piezasFonetizador!.catch((err) => {
    piezasFonetizador = null; // offline just now: the next try asks again
    throw err;
  });
  frasesDichas = 0;
  return crear({
    wasmBinary,
    getPreloadedPackage: () => data.slice(0),
    print: (line: string) => {
      if (line) stdoutBuffer.push(line);
    },
    printErr: () => {
      /* ignore espeak informational stderr */
    },
  });
}

function phonemizeText(mod: PhonemizerModule, espeakVoice: string, text: string): string[] {
  stdoutBuffer = [];
  mod.callMain([
    '-l',
    espeakVoice,
    '--input',
    JSON.stringify([{ text }]),
    '--espeak_data',
    '/espeak-ng-data',
  ]);
  const phonemes: string[] = [];
  for (const line of stdoutBuffer) {
    try {
      const parsed = JSON.parse(line) as { phonemes?: string[] };
      if (Array.isArray(parsed.phonemes)) phonemes.push(...parsed.phonemes);
    } catch {
      /* skip non-JSON line */
    }
  }
  return phonemes;
}

// Serialize worker commands so init and synthesize never race on the single ONNX session.
let queue: Promise<void> = Promise.resolve();

self.addEventListener('message', (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  queue = queue.then(async () => {
    try {
      if (msg.type === 'init') {
        const base = msg.wasmBaseUrl.endsWith('/') ? msg.wasmBaseUrl : `${msg.wasmBaseUrl}/`;
        ort.env.wasm.wasmPaths = base;
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.simd = true;

        phonemizer ??= await nuevoFonetizador(base);

        session = await ort.InferenceSession.create(new Uint8Array(msg.onnxBuffer), {
          executionProviders: ['wasm'],
        });
        currentConfig = msg.config;

        self.postMessage({ type: 'ready', requestId: msg.requestId });
        return;
      }

      if (msg.type === 'synthesize') {
        if (!session || !currentConfig || !phonemizer) {
          throw new Error('TTS session is not initialized');
        }
        const espeakVoice = currentConfig.espeak?.voice ?? 'en';
        if (frasesDichas++ >= FRASES_POR_FONETIZADOR) phonemizer = await nuevoFonetizador();
        const phonemes = phonemizeText(phonemizer, espeakVoice, msg.text);
        const ids = phonemesToIds(phonemes, currentConfig.phoneme_id_map);
        if (ids.length === 0) {
          const emptyWav = pcmFloatToWav(new Float32Array(0), currentConfig.audio.sample_rate);
          self.postMessage(
            { type: 'synthesized', requestId: msg.requestId, wav: emptyWav },
            { transfer: [emptyWav] },
          );
          return;
        }

        const inputTensor = new ort.Tensor(
          'int64',
          BigInt64Array.from(ids, (n) => BigInt(n)),
          [1, ids.length],
        );
        const lengthTensor = new ort.Tensor(
          'int64',
          BigInt64Array.from([BigInt(ids.length)]),
          [1],
        );
        const inf = currentConfig.inference ?? {};
        const scalesTensor = new ort.Tensor(
          'float32',
          Float32Array.from([
            inf.noise_scale ?? 0.667,
            inf.length_scale ?? 1.0,
            inf.noise_w ?? 0.8,
          ]),
          [3],
        );

        const feeds: Record<string, ort.Tensor> = {
          input: inputTensor,
          input_lengths: lengthTensor,
          scales: scalesTensor,
        };
        if (currentConfig.num_speakers > 1 || session.inputNames.includes('sid')) {
          const sid = msg.speakerId ?? 0;
          feeds.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(sid)]), [1]);
        }

        const outputs = await session.run(feeds);
        const outName = session.outputNames[0] ?? 'output';
        const pcmTensor = outputs[outName];
        const pcm = pcmTensor.data as Float32Array;
        const wav = pcmFloatToWav(pcm, currentConfig.audio.sample_rate);

        inputTensor.dispose?.();
        lengthTensor.dispose?.();
        scalesTensor.dispose?.();
        feeds.sid?.dispose?.();
        pcmTensor.dispose?.();

        self.postMessage(
          { type: 'synthesized', requestId: msg.requestId, wav },
          { transfer: [wav] },
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      self.postMessage({ type: 'error', requestId: msg.requestId, error: message });
    }
  });
});
