// The silent switch of an iPhone (scripts/tts-apple.ts), with a made-up player.
import { describe, expect, it, vi } from 'vitest';
import { SonidoApple, esAppleTactil, silencio } from '../src/scripts/tts-apple';

describe('esAppleTactil', () => {
  it('knows an iPhone, and an iPad that says it is a Mac, from a Mac and an Android', () => {
    expect(esAppleTactil('Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X)', 5)).toBe(true);
    expect(esAppleTactil('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(esAppleTactil('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(esAppleTactil('Mozilla/5.0 (Linux; Android 16; Pixel 9)', 5)).toBe(false);
  });
});

describe('SonidoApple', () => {
  const armar = (sesion?: { type: string }) => {
    const audio = { paused: true, loop: false, play: vi.fn(async () => { audio.paused = false; }), pause: vi.fn(() => { audio.paused = true; }) };
    const crear = vi.fn(() => audio as unknown as HTMLAudioElement);
    return { audio, crear, sonido: new SonidoApple(sesion, crear) };
  };

  it('plays silence as «playback» while the voice reads, once, and lets go after', () => {
    const sesion = { type: 'auto' };
    const { audio, crear, sonido } = armar(sesion);
    sonido.despertar();
    sonido.despertar();
    expect(sesion.type).toBe('playback');
    expect(audio).toMatchObject({ loop: true, paused: false });
    expect(audio.play).toHaveBeenCalledOnce();
    sonido.dormir();
    sonido.dormir();
    expect(audio.pause).toHaveBeenCalledOnce();
    expect(sesion.type).toBe('auto');
    sonido.despertar();
    expect(crear).toHaveBeenCalledOnce();
  });

  it('does without the audio session, and without permission to play', async () => {
    const { audio, sonido } = armar();
    audio.play.mockRejectedValueOnce(new Error('NotAllowedError'));
    expect(() => sonido.despertar()).not.toThrow();
    await Promise.resolve();
  });

  it('makes a WAV that says its own length', async () => {
    const b = new DataView(await silencio().arrayBuffer());
    expect(b.byteLength).toBe(44 + b.getUint32(40, true));
    expect(b.getUint32(4, true)).toBe(b.byteLength - 8);
    expect(b.getUint8(44)).toBe(128);
  });
});
