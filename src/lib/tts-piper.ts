// Pure Piper TTS encoding helpers: phoneme-to-ID mapping and 16-bit PCM WAV construction.
// Keeps zero runtime dependencies on ONNX or DOM so it runs in Workers and Node/Vitest.

export interface PiperConfig {
  audio: { sample_rate: number; quality?: string };
  espeak?: { voice: string };
  phoneme_type?: string;
  num_speakers: number;
  speaker_id_map?: Record<string, number>;
  inference?: { noise_scale?: number; length_scale?: number; noise_w?: number };
  phoneme_id_map: Record<string, number[]>;
}

const BOS = '^';
const EOS = '$';
const PAD = '_';

/**
 * Convert an IPA phoneme sequence into Piper input IDs using the model's `phoneme_id_map`,
 * prepending BOS (`^`), interleaving PAD (`_`), and appending EOS (`$`).
 */
export function phonemesToIds(
  phonemes: readonly string[],
  phonemeIdMap: Record<string, number[]>,
): number[] {
  const bos = phonemeIdMap[BOS];
  const eos = phonemeIdMap[EOS];
  const pad = phonemeIdMap[PAD] ?? [];
  const ids: number[] = [];

  if (bos) ids.push(...bos, ...pad);

  for (const p of phonemes) {
    const mapped = phonemeIdMap[p];
    if (mapped) {
      ids.push(...mapped, ...pad);
      continue;
    }
    // Fall back to NFD decomposition when a combined symbol isn't directly mapped.
    for (const ch of p.normalize('NFD')) {
      const sub = phonemeIdMap[ch];
      if (sub) ids.push(...sub, ...pad);
    }
  }

  if (eos) ids.push(...eos);
  return ids;
}

/**
 * Encode mono Float32 PCM samples in [-1, 1] as a standard 16-bit PCM RIFF/WAVE ArrayBuffer.
 */
export function pcmFloatToWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}
