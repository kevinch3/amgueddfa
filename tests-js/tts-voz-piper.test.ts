// The Welsh voice's player and its download (scripts/tts-voz-piper.ts), with a made-up <audio>, worker and model.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pedidas: { progreso: (van: number, total: number) => void; signal: AbortSignal; listo: () => void }[] = [];
vi.mock('../src/lib/tts-cache', () => ({
  estadoModelo: async () => ({ cached: false, bytes: 0 }),
  obtenerModelo: (_voz: unknown, o: { onProgress: (a: number, b: number) => void; signal: AbortSignal }) =>
    new Promise((listo, falla) => {
      pedidas.push({ progreso: o.onProgress, signal: o.signal, listo: () => listo({ onnx: new ArrayBuffer(8), config: {} }) });
      o.signal.addEventListener('abort', () => falla(new Error('aborted')));
    }),
}));

let enClic = false;
let tocados = 0;
class AudioFalso {
  src = '';
  paused = true;
  ended = false;
  play() {
    tocados++;
    return enClic ? Promise.resolve() : Promise.reject(new Error('NotAllowedError'));
  }
  pause() {}
}
class WorkerFalso {
  onmessage?: (ev: unknown) => void;
  postMessage({ requestId }: { requestId: number }) { queueMicrotask(() => this.onmessage?.({ data: { requestId } })); }
  terminate() {}
}

beforeEach(() => {
  pedidas.length = tocados = 0;
  vi.stubGlobal('Audio', AudioFalso);
  vi.stubGlobal('Worker', WorkerFalso);
});
afterEach(() => vi.unstubAllGlobals());
const nueva = async () => new (await import('../src/scripts/tts-voz-piper')).VozPiper('/tts/');
const pasa = () => new Promise((r) => setTimeout(r));

describe('VozPiper', () => {
  it('unlocks the player on the first press that is allowed, not on the first try', async () => {
    const voz = await nueva();
    enClic = false;
    voz.desbloquear();
    await pasa();
    enClic = true;
    voz.desbloquear();
    await pasa();
    expect(tocados).toBe(2);
    voz.desbloquear();
    expect(tocados).toBe(2);
  });

  it('lets a later section join the download under way, with its progress', async () => {
    const voz = await nueva();
    const [uno, dos] = [vi.fn(), vi.fn()];
    void voz.cargar(uno);
    expect(voz.cargando).toBe(true);
    pedidas[0].progreso(30, 100);
    const lista = voz.cargar(dos);
    expect(pedidas).toHaveLength(1);
    expect(dos).toHaveBeenLastCalledWith(0.3);
    pedidas[0].progreso(60, 100);
    expect(dos).toHaveBeenLastCalledWith(0.6);
    expect(uno).toHaveBeenCalledOnce();
    pedidas[0].listo();
    await lista;
    expect([voz.lista, voz.cargando]).toEqual([true, false]);
  });

  it('starts a new download after one that was stopped', async () => {
    const voz = await nueva();
    const parada = voz.cargar(() => {}).catch((e: Error) => e.message);
    voz.dejarDeBajar();
    expect(voz.cargando).toBe(false);
    const otra = voz.cargar(() => {});
    expect(await parada).toBe('aborted');
    expect(voz.cargando).toBe(true);
    pedidas[1].listo();
    await otra;
    expect(voz.lista).toBe(true);
  });
});
