// The read-aloud queue (scripts/tts-motor.ts) with a made-up voice, and the device's voices with a made-up speechSynthesis.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TtsBloque } from '../src/lib/tts-texto';
import { Lector, type Elegir, type Oyente, type Voz } from '../src/scripts/tts-motor';
import { VozSistema, tope } from '../src/scripts/tts-voz-sistema';

const bloque = (oraciones: string[], seccion = false, lang: 'es' | 'cy' = 'es'): TtsBloque => ({ lang, seccion, oraciones });
const TEXTO = [bloque(['Título.'], true), bloque(['Uno.', 'Dos.']), bloque(['Otra parte.'], true), bloque(['Tres.'])];

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Records what it is asked to say; the test decides when it starts and ends. */
function vozFalsa(limite = 5000) {
  const dichos: { textos: string[]; oye: Oyente }[] = [];
  const voz: Voz & { callada: number; reinicios: number } = {
    limite, callada: 0, reinicios: 0,
    decir: (textos, _l, _r, oye) => void dichos.push({ textos, oye }),
    callar() { this.callada++; },
    reiniciar() { this.reinicios++; },
  };
  return { voz, dichos, ultimo: () => dichos.at(-1)! };
}

function lectorCon(elegir: Elegir, texto = TEXTO) {
  const estados: string[] = [];
  const lector = new Lector(elegir, () => 1, (s) => { if (estados.at(-1) !== s.estado) estados.push(s.estado); });
  lector.poner(texto);
  estados.length = 0;
  return { lector, estados };
}

describe('Lector', () => {
  it('speaks inside the click, in order, and says «playing» only once it sounds', () => {
    const f = vozFalsa();
    const { lector, estados } = lectorCon(() => f.voz);
    lector.leer();
    expect(f.dichos).toHaveLength(1); // no waiting: iOS
    expect(f.ultimo().textos).toEqual(['Título.', 'Uno.', 'Dos.', 'Otra parte.', 'Tres.']);
    expect(estados).toEqual(['preparing']);
    f.ultimo().oye.empieza();
    expect(estados).toEqual(['preparing', 'playing']);
    for (const t of ['Uno.', 'Dos.', 'Otra parte.', 'Tres.']) {
      f.ultimo().oye.termina();
      expect(f.ultimo().textos[0]).toBe(t);
      f.ultimo().oye.empieza();
    }
    f.ultimo().oye.termina();
    expect(estados.at(-1)).toBe('ready');
    expect(lector.snapshot.bloque).toBe(0);
  });

  it('says it is preparing when the next sentence is late', () => {
    const f = vozFalsa();
    const { lector, estados } = lectorCon(() => f.voz);
    lector.leer();
    f.ultimo().oye.empieza();
    f.ultimo().oye.termina();
    vi.advanceTimersByTime(300);
    expect(estados.at(-1)).toBe('playing');
    vi.advanceTimersByTime(600);
    expect(estados.at(-1)).toBe('preparing');
    f.ultimo().oye.empieza();
    expect(estados.at(-1)).toBe('playing');
  });

  it('pauses by stopping, repeats the sentence on resume, and ignores what the old one says', () => {
    const f = vozFalsa();
    const { lector, estados } = lectorCon(() => f.voz);
    lector.leer();
    f.ultimo().oye.empieza();
    f.ultimo().oye.termina();
    f.ultimo().oye.empieza();
    const viejo = f.ultimo().oye;
    lector.pausar();
    expect(f.voz.callada).toBeGreaterThan(0);
    viejo.termina();
    viejo.falla(new Error('interrupted'));
    vi.advanceTimersByTime(60_000);
    expect(estados.at(-1)).toBe('paused');
    lector.leer();
    expect(f.ultimo().textos[0]).toBe('Uno.');
  });

  it('tries a voice that never starts once more, then says so; and can be tried again', () => {
    const f = vozFalsa();
    const { lector, estados } = lectorCon(() => f.voz);
    lector.leer();
    vi.advanceTimersByTime(5000);
    expect(f.dichos).toHaveLength(2);
    expect(f.voz.reinicios).toBe(1);
    expect(estados.at(-1)).toBe('preparing');
    vi.advanceTimersByTime(5000);
    expect(f.dichos).toHaveLength(2);
    expect(estados.at(-1)).toBe('error');
    lector.leer();
    f.ultimo().oye.empieza();
    expect(estados.at(-1)).toBe('playing');
  });

  it('skips by section, back to the start of this one first, and stays paused if it was', () => {
    const f = vozFalsa();
    const { lector } = lectorCon(() => f.voz);
    expect([lector.snapshot.antes, lector.snapshot.despues]).toEqual([false, true]);
    lector.leer();
    lector.saltar(1);
    expect(f.ultimo().textos[0]).toBe('Otra parte.');
    expect(lector.snapshot.despues).toBe(false);
    f.ultimo().oye.empieza();
    f.ultimo().oye.termina(); // now at «Tres.»
    lector.saltar(-1);
    expect(f.ultimo().textos[0]).toBe('Otra parte.');
    lector.pausar();
    const n = f.dichos.length;
    lector.saltar(-1);
    expect(f.dichos).toHaveLength(n);
    expect(lector.snapshot).toMatchObject({ estado: 'paused', bloque: 0 });
  });

  it('stops at what is missing and goes on from there: a question, a download', async () => {
    const f = vozFalsa();
    let permiso = false;
    const { lector, estados } = lectorCon((lang, descargar, progreso) => {
      if (lang === 'es') return permiso ? f.voz : { estado: 'ask', empresa: 'Google' };
      if (!descargar) return Promise.resolve({ estado: 'needs-download' } as const);
      progreso(0.5);
      return Promise.resolve(f.voz);
    }, [bloque(['Hola.'], true), bloque(['Bore da.'], true, 'cy')]);
    lector.leer();
    expect(lector.snapshot).toMatchObject({ estado: 'ask', empresa: 'Google' });
    expect(f.dichos).toHaveLength(0);
    permiso = true;
    lector.leer();
    f.ultimo().oye.empieza();
    f.ultimo().oye.termina();
    await vi.advanceTimersByTimeAsync(0);
    expect(lector.snapshot).toMatchObject({ estado: 'needs-download', lang: 'cy' });
    lector.leer(true);
    expect(estados.at(-1)).toBe('downloading');
    await vi.advanceTimersByTimeAsync(0);
    expect(f.ultimo().textos).toEqual(['Bore da.']);
  });

  it('forgets a voice that arrives after another text was chosen or the bar was closed', async () => {
    const f = vozFalsa();
    const { lector, estados } = lectorCon(() => Promise.resolve(f.voz));
    lector.leer();
    lector.parar();
    await vi.advanceTimersByTimeAsync(0);
    expect(f.dichos).toHaveLength(0);
    expect(estados.at(-1)).toBe('ready');
  });
});

class Dicho {
  onstart?: () => void;
  onend?: () => void;
  onerror?: (ev: { error: string }) => void;
  voice: unknown; lang = ''; rate = 1;
  constructor(readonly text: string) {}
}

function synthFalso(voces: unknown[] = [{ name: 'Paulina', lang: 'es-MX' }]) {
  let alCambiar = () => {};
  const s = {
    speaking: false, pending: false, dichos: [] as Dicho[], cancelados: 0, voces,
    getVoices: () => s.voces,
    addEventListener: (_: string, f: () => void) => { alCambiar = f; },
    speak: (d: Dicho) => { s.dichos.push(d); s.speaking = true; },
    cancel: () => { s.cancelados++; s.speaking = false; },
    llegan: (v: unknown[]) => { s.voces = v; alCambiar(); },
  };
  const voz = new VozSistema(s as unknown as SpeechSynthesis, Dicho as unknown as typeof SpeechSynthesisUtterance);
  return { s, voz };
}
const oyente = () => ({ empieza: vi.fn(), termina: vi.fn(), interrumpe: vi.fn(), falla: vi.fn() });
const MX = { name: 'Paulina', lang: 'es-MX' };

describe('VozSistema', () => {
  it('speaks at once with the chosen voice and passes on its events', () => {
    const { s, voz } = synthFalso();
    const oye = oyente();
    expect(voz.sabe).toBe(true);
    voz.con(MX).decir(['Hola.'], 'es', 1.25, oye);
    expect(s.dichos[0]).toMatchObject({ text: 'Hola.', voice: MX, lang: 'es-MX', rate: 1.25 });
    s.dichos[0].onstart!();
    s.dichos[0].onend!();
    expect(oye.empieza).toHaveBeenCalledOnce();
    expect(oye.termina).toHaveBeenCalledOnce();
  });

  it('waits a little after a cancel, and is deaf to the cancelled one', () => {
    const { s, voz } = synthFalso();
    const [vieja, nueva] = [oyente(), oyente()];
    voz.con(MX).decir(['Hola.'], 'es', 1, vieja);
    voz.callar();
    expect(s.cancelados).toBe(1);
    voz.decir(['Chau.'], 'es', 1, nueva);
    expect(s.dichos).toHaveLength(1);
    s.dichos[0].onerror!({ error: 'interrupted' });
    s.dichos[0].onend!();
    vi.advanceTimersByTime(100);
    expect(s.dichos[1].text).toBe('Chau.');
    expect(vieja.falla).not.toHaveBeenCalled();
    expect(vieja.termina).not.toHaveBeenCalled();
  });

  it('goes on when the end is never announced, and fails a voice that stayed mute or never stops', () => {
    const { s, voz } = synthFalso();
    const perdida = oyente();
    voz.con(MX).decir(['Una oración que se escuchó.'], 'es', 1, perdida);
    s.dichos[0].onstart!();
    vi.advanceTimersByTime(2000);
    s.speaking = false;
    vi.advanceTimersByTime(1000);
    expect(perdida.termina).toHaveBeenCalledOnce();

    const muda = oyente();
    voz.decir(['Una oración larga que nadie llega a decir en tan poco tiempo.'], 'es', 1, muda);
    s.speaking = false;
    vi.advanceTimersByTime(1000);
    expect(muda.falla).toHaveBeenCalledOnce();

    const eterna = oyente();
    voz.decir(['Hola.'], 'es', 1, eterna);
    s.dichos.at(-1)!.onstart!();
    vi.advanceTimersByTime(tope('Hola.', 1) + 1000);
    expect(eterna.falla).toHaveBeenCalledOnce();
    expect(eterna.termina).not.toHaveBeenCalled();
  });

  it('never takes a short line for heard when the voice has not once spoken', () => {
    const { s, voz } = synthFalso();
    for (const acabar of [() => vi.advanceTimersByTime(1500), () => s.dichos.at(-1)!.onend!()]) {
      const oye = oyente();
      voz.con(MX).decir(['Danza.'], 'es', 1, oye);
      s.speaking = false;
      acabar();
      expect(oye.termina).not.toHaveBeenCalled();
      expect(oye.falla).toHaveBeenCalledOnce();
    }
    // Once it has spoken, a lost «start» is only that.
    voz.decir(['Hola.'], 'es', 1, oyente());
    s.dichos.at(-1)!.onstart!();
    s.dichos.at(-1)!.onend!();
    const perdida = oyente();
    voz.decir(['Danza.'], 'es', 1, perdida);
    vi.advanceTimersByTime(900);
    s.dichos.at(-1)!.onend!();
    expect(perdida.termina).toHaveBeenCalledOnce();
  });

  it('asks for the language alone when it has no voice by name, and wakes a paused engine first', () => {
    const { s, voz } = synthFalso([]);
    const orden: string[] = [];
    Object.assign(s, { paused: true, resume: () => { orden.push('resume'); } });
    const speak = s.speak;
    s.speak = (d) => { orden.push('speak'); speak(d); };
    voz.con({ name: '', lang: 'es-MX' }).decir(['Hola.'], 'es', 1, oyente());
    expect(orden).toEqual(['resume', 'speak']);
    expect(s.dichos[0].lang).toBe('es-MX');
    expect(s.dichos[0].voice).toBeUndefined();
  });

  it('gives a long year time to be read', () => {
    expect(tope('1865', 1)).toBeGreaterThan(tope('mil', 1) + 1500);
  });

  it('waits for a late list, but not for ever', async () => {
    const tarde = synthFalso([]);
    expect(tarde.voz.sabe).toBe(false);
    const lista = vi.fn();
    void tarde.voz.esperarVoces().then(lista);
    expect(tarde.s.dichos).toHaveLength(1); // inside the click: iOS
    await vi.advanceTimersByTimeAsync(500);
    expect(lista).not.toHaveBeenCalled();
    tarde.s.llegan([MX]);
    await vi.advanceTimersByTimeAsync(0);
    expect(lista).toHaveBeenCalledOnce();

    const nunca = synthFalso([]);
    void nunca.voz.esperarVoces().then(lista);
    await vi.advanceTimersByTimeAsync(2000);
    expect(lista).toHaveBeenCalledTimes(2);
    expect(nunca.voz.sabe).toBe(true);
  });
});
