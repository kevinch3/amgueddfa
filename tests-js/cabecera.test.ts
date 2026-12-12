import { describe, expect, it } from 'vitest';
import { CABECERA_KEY, dibujarCabecera, guardarCabecera, olvidarCabecera } from '../src/lib/cabecera';

/** A localStorage stand-in (getItem/setItem/removeItem, length and key(i), as the browser's). */
function store(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
  };
}

/**
 * A page being parsed: the head script runs before #sesion exists; `parse()` adds it, `close()` puts the parser
 * past it (a node after it), each followed by the mutation callback, as at the end of a parser task.
 */
function page(lang = 'es-AR') {
  const sesion: { innerHTML: string; nextSibling: object | null } = { innerHTML: '<a class="sesion-link" href="/ingresar/">Ingresar</a>', nextSibling: null };
  let present = false;
  let observer: { cb: () => void; on: boolean } | null = null;
  const loaded: (() => void)[] = [];
  const document = {
    documentElement: { lang },
    getElementById: (id: string) => (id === 'sesion' && present ? sesion : null),
    addEventListener: (type: string, f: () => void) => { if (type === 'DOMContentLoaded') loaded.push(f); },
  };
  class MutationObserver {
    constructor(cb: () => void) { observer = { cb, on: false }; }
    observe() { observer!.on = true; }
    disconnect() { observer!.on = false; }
  }
  const tick = () => { if (observer?.on) observer.cb(); };
  return {
    sesion, document, MutationObserver,
    observing: () => Boolean(observer?.on),
    parse() { present = true; tick(); },
    close() { sesion.nextSibling = {}; tick(); },
    domContentLoaded() { for (const f of loaded) f(); },
  };
}

/** Run the inline script the layout writes in <head>, as the browser would, before the first paint. */
function run(storage: unknown, p: ReturnType<typeof page>): void {
  new Function('localStorage', 'document', 'MutationObserver', dibujarCabecera())(storage, p.document, p.MutationObserver);
}

const SIGNED_IN = '<a href="/perfil/?u=Ana" class="sesion-link">Ana <span class="sesion-puntos">12 puntos</span></a> <button type="button" class="sesion-salir">Salir</button>';
const TOKEN = 'sb-abcdefgh-auth-token';

describe('the header of a signed-in visitor is drawn before the first paint (#173)', () => {
  it('keeps what session.ts drew, with the page language, and forgets it', () => {
    const s = store();
    guardarCabecera('es-AR', SIGNED_IN, s);
    expect(JSON.parse(s.getItem(CABECERA_KEY)!)).toEqual({ l: 'es-AR', h: SIGNED_IN });
    olvidarCabecera(s);
    expect(s.getItem(CABECERA_KEY)).toBeNull();
  });

  it('the head script draws the kept header once the parser has closed #sesion, when a session is stored and the language matches', () => {
    const s = store({ [TOKEN]: '{}' });
    guardarCabecera('es-AR', SIGNED_IN, s);
    const p = page('es-AR');
    run(s, p);
    expect(p.observing()).toBe(true);
    p.parse(); // #sesion is there, its signed-out link may still be coming
    expect(p.sesion.innerHTML).not.toBe(SIGNED_IN);
    p.close();
    expect(p.sesion.innerHTML).toBe(SIGNED_IN);
    expect(p.observing()).toBe(false);
  });

  it('draws it at DOMContentLoaded at the latest, and only once', () => {
    const s = store({ [TOKEN]: '{}' });
    guardarCabecera('es-AR', SIGNED_IN, s);
    const p = page('es-AR');
    run(s, p);
    p.parse();
    p.domContentLoaded();
    expect(p.sesion.innerHTML).toBe(SIGNED_IN);
    expect(p.observing()).toBe(false);
    p.sesion.innerHTML = 'redrawn by session.ts';
    p.domContentLoaded();
    expect(p.sesion.innerHTML).toBe('redrawn by session.ts');
  });

  it('leaves the signed-out link when no session is stored (signed out, expired, another browser profile)', () => {
    const s = store({ 'sb-abcdefgh-auth-token-code-verifier': 'x' });
    guardarCabecera('es-AR', SIGNED_IN, s);
    const p = page('es-AR');
    const before = p.sesion.innerHTML;
    run(s, p);
    p.parse();
    p.close();
    p.domContentLoaded();
    expect(p.sesion.innerHTML).toBe(before);
    expect(p.observing()).toBe(false);
  });

  it('leaves the signed-out link when the kept header is in another language', () => {
    const s = store({ [TOKEN]: '{}' });
    guardarCabecera('cy-AR', SIGNED_IN, s);
    const p = page('es-AR');
    const before = p.sesion.innerHTML;
    run(s, p);
    p.parse();
    p.close();
    p.domContentLoaded();
    expect(p.sesion.innerHTML).toBe(before);
    expect(p.observing()).toBe(false);
  });

  it('never breaks the page: nothing kept, a broken value, or storage blocked', () => {
    for (const s of [store({ [TOKEN]: '{}' }), store({ [TOKEN]: '{}', [CABECERA_KEY]: '{not json' }), store({ [TOKEN]: '{}', [CABECERA_KEY]: '{"l":"es-AR","h":3}' })]) {
      const p = page();
      const before = p.sesion.innerHTML;
      expect(() => run(s, p)).not.toThrow();
      p.parse();
      p.close();
      p.domContentLoaded();
      expect(p.sesion.innerHTML).toBe(before);
    }
    const blocked = { get length(): number { throw new Error('SecurityError'); }, getItem() { throw new Error('SecurityError'); } };
    const p = page();
    expect(() => run(blocked, p)).not.toThrow();
    expect(p.observing()).toBe(false);
    expect(() => guardarCabecera('es-AR', SIGNED_IN, blocked as any)).not.toThrow();
    expect(() => olvidarCabecera(blocked as any)).not.toThrow();
  });

  it('does nothing without a browser store (build, tests)', () => {
    expect(() => guardarCabecera('es-AR', SIGNED_IN, null)).not.toThrow();
    expect(() => olvidarCabecera(null)).not.toThrow();
  });
});
