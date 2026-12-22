// Dedicated Web Worker for local Piper TTS synthesis (espeak-ng WASM + ONNX Runtime Web WASM).
// Runs entirely off the main UI thread, assumes CPU/WASM only (no WebGPU, no COOP/COEP threads).
import * as ort from 'onnxruntime-web/wasm';
import { pcmFloatToWav, phonemesToIds, type PiperConfig } from '../lib/tts-piper';

type WorkerRequest =
  | {
      type: 'init';
      requestId: number;
      voiceId: string;
      onnxBuffer: ArrayBuffer;
      config: PiperConfig;
      wasmBaseUrl: string;
    }
  | {
      type: 'synthesize';
      requestId: number;
      text: string;
      speakerId: number | null;
      lengthScale?: number;
    }
  | { type: 'dispose'; requestId: number };

interface PhonemizerModule {
  callMain(args: string[]): number;
}

let session: ort.InferenceSession | null = null;
let currentVoiceId: string | null = null;
let currentConfig: PiperConfig | null = null;
let phonemizer: PhonemizerModule | null = null;
let phonemizerBase: string | null = null;
let stdoutBuffer: string[] = [];

async function ensurePhonemizer(wasmBaseUrl: string): Promise<PhonemizerModule> {
  if (phonemizer && phonemizerBase === wasmBaseUrl) return phonemizer;
  const mod = (await import(/* @vite-ignore */ `${wasmBaseUrl}piper_phonemize.mjs`)) as {
    default: (args: Record<string, unknown>) => Promise<PhonemizerModule>;
  };
  phonemizer = await mod.default({
    locateFile: (file: string) => `${wasmBaseUrl}${file}`,
    print: (line: string) => {
      if (line) stdoutBuffer.push(line);
    },
    printErr: () => {
      /* ignore espeak informational stderr */
    },
  });
  phonemizerBase = wasmBaseUrl;
  return phonemizer;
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

async function releaseSession(): Promise<void> {
  if (session) {
    try {
      await session.release();
    } catch {
      /* ignore release errors */
    }
    session = null;
  }
  currentVoiceId = null;
  currentConfig = null;
}

// Serialize worker commands so init/synthesize/dispose never race on the single ONNX session.
let queue: Promise<void> = Promise.resolve();

self.addEventListener('message', (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  queue = queue.then(async () => {
    try {
      if (msg.type === 'dispose') {
        await releaseSession();
        self.postMessage({ type: 'disposed', requestId: msg.requestId });
        return;
      }

      if (msg.type === 'init') {
        const base = msg.wasmBaseUrl.endsWith('/') ? msg.wasmBaseUrl : `${msg.wasmBaseUrl}/`;
        ort.env.wasm.wasmPaths = base;
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.simd = true;

        await releaseSession();
        await ensurePhonemizer(base);

        session = await ort.InferenceSession.create(new Uint8Array(msg.onnxBuffer), {
          executionProviders: ['wasm'],
        });
        currentVoiceId = msg.voiceId;
        currentConfig = msg.config;

        self.postMessage({ type: 'ready', requestId: msg.requestId, voiceId: currentVoiceId });
        return;
      }

      if (msg.type === 'synthesize') {
        if (!session || !currentConfig || !phonemizer) {
          throw new Error('TTS session is not initialized');
        }
        const espeakVoice = currentConfig.espeak?.voice ?? 'en';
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
            msg.lengthScale ?? inf.length_scale ?? 1.0,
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
