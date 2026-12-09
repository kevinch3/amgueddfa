import { describe, expect, it } from 'vitest';
import { enviarMensaje, marcarMensaje, paginaDelMensaje, paginaSegura, validateMensaje } from '../src/lib/mensajes';

const ok = { nombre: 'Nain Jones', texto: 'La silla de 1962 la ganó mi tío.', contacto: 'por WhatsApp' };

/** A stand-in client whose rpc/update answer as told and record what they were given. */
function fake(answer: { error?: { message: string } | null; data?: unknown[] | null; throws?: boolean }) {
  const calls: unknown[] = [];
  const client = {
    rpc(name: string, args: unknown) {
      calls.push([name, args]);
      if (answer.throws) throw new Error('network');
      return Promise.resolve({ error: answer.error ?? null });
    },
    from() {
      return { update: (v: unknown) => ({ eq: (_k: string, id: string) => ({ select: () => { calls.push([v, id]); return Promise.resolve({ data: answer.data ?? null, error: answer.error ?? null }); } }) }) };
    },
  };
  return { client: client as never, calls };
}

describe('messages without an account', () => {
  it('accepts a name and a message, trims them, and keeps the contact optional', () => {
    const v = validateMensaje({ nombre: '  Nain Jones ', texto: `  ${ok.texto}  ` });
    expect(v).toEqual({ ok: true, args: { nombre: 'Nain Jones', texto: ok.texto, contacto: '', pagina: '', lang: 'es', coleccion: null, year: null, web: '' } });
  });

  it('says which field is wrong', () => {
    expect(validateMensaje({ ...ok, nombre: 'A' })).toEqual({ ok: false, key: 'mensaje.error.nombre' });
    expect(validateMensaje({ ...ok, nombre: 'x'.repeat(81) })).toEqual({ ok: false, key: 'mensaje.error.nombre' });
    expect(validateMensaje({ ...ok, texto: 'corto' })).toEqual({ ok: false, key: 'mensaje.error.texto' });
    expect(validateMensaje({ ...ok, texto: 'x'.repeat(5001) })).toEqual({ ok: false, key: 'mensaje.error.texto' });
    expect(validateMensaje({ ...ok, contacto: 'x'.repeat(201) })).toEqual({ ok: false, key: 'mensaje.error.contacto' });
    expect(validateMensaje({ nombre: 5, texto: null })).toEqual({ ok: false, key: 'mensaje.error.nombre' });
  });

  it('keeps the edition only as a whole pair, and the language only when it is one', () => {
    const args = (extra: object) => { const v = validateMensaje({ ...ok, ...extra }); return v.ok ? v.args : null; };
    expect(args({ coleccion: 'trevelin', year: '1962', lang: 'cy' })).toMatchObject({ coleccion: 'trevelin', year: 1962, lang: 'cy' });
    expect(args({ coleccion: 'trevelin', year: 1962 })).toMatchObject({ coleccion: 'trevelin', year: 1962 });
    expect(args({ coleccion: 'trevelin' })).toMatchObject({ coleccion: null, year: null });
    expect(args({ year: 1962 })).toMatchObject({ coleccion: null, year: null });
    expect(args({ coleccion: 'trevelin', year: 1700 })).toMatchObject({ coleccion: null, year: null });
    expect(args({ lang: 'es-AR' })).toMatchObject({ lang: 'es' });
    expect(args({ pagina: `/${'a'.repeat(400)}` })?.pagina).toHaveLength(300);
  });

  it('sends the checked message to enviar_mensaje', async () => {
    const f = fake({});
    expect(await enviarMensaje({ ...ok, coleccion: 'chubut', year: 1990, pagina: '/eisteddfod/chubut/1990/', web: '' }, f.client)).toEqual({ ok: true });
    expect(f.calls).toEqual([['enviar_mensaje', { nombre: ok.nombre, texto: ok.texto, contacto: ok.contacto, pagina: '/eisteddfod/chubut/1990/', lang: 'es', coleccion: 'chubut', year: 1990, web: '' }]]);
  });

  it('does not call the database with a message that fails the check', async () => {
    const f = fake({});
    expect(await enviarMensaje({ ...ok, texto: 'corto' }, f.client)).toEqual({ ok: false, key: 'mensaje.error.texto' });
    expect(f.calls).toEqual([]);
  });

  it('maps what the database refuses, and never throws', async () => {
    expect(await enviarMensaje(ok, fake({ error: { message: 'daily_limit' } }).client)).toEqual({ ok: false, key: 'mensaje.error.limite' });
    expect(await enviarMensaje(ok, fake({ error: { message: 'invalid' } }).client)).toEqual({ ok: false, key: 'mensaje.error.texto' });
    expect(await enviarMensaje(ok, fake({ error: { message: 'boom' } }).client)).toEqual({ ok: false, key: 'estado.sin_conexion' });
    expect(await enviarMensaje(ok, fake({ throws: true }).client)).toEqual({ ok: false, key: 'estado.sin_conexion' });
    expect(await enviarMensaje(ok, null)).toEqual({ ok: false, key: 'estado.sin_conexion' });
  });

  it('marking a message reports failure when no row changed', async () => {
    const done = fake({ data: [{ id: 'a' }] });
    expect(await marcarMensaje('a', true, done.client)).toEqual({ ok: true });
    expect(done.calls).toEqual([[{ estado: 'hecho' }, 'a']]);
    expect(await marcarMensaje('a', false, fake({ data: [] }).client)).toEqual({ ok: false, key: 'estado.sin_conexion' });
  });

  it('only a path on this site becomes a link', () => {
    expect(paginaSegura('/eisteddfod/chubut/1990/#aportar')).toBe('/eisteddfod/chubut/1990/#aportar');
    expect(paginaSegura('//evil.example/x')).toBeNull();
    // «Avisar de un error» on an article of a press issue lands on /contacto/ naming the article.
    expect(paginaDelMensaje('/contacto/', '?pagina=%2Fprensa%2Fy-drafod%2F1913-11-28%2F%23a7')).toBe('/prensa/y-drafod/1913-11-28/#a7');
    expect(paginaDelMensaje('/contacto/', '?pagina=%2F%2Fevil.example')).toBe('/contacto/');
    expect(paginaDelMensaje('/eisteddfod/chubut/1990/', '')).toBe('/eisteddfod/chubut/1990/');
    expect(paginaSegura('https://evil.example/')).toBeNull();
    expect(paginaSegura('javascript:alert(1)')).toBeNull();
    expect(paginaSegura('/a"onclick="x')).toBeNull();
    expect(paginaSegura('')).toBeNull();
  });
});
