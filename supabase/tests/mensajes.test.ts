// Migration 20261130000001_mensajes.sql: messages from people without an account.
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type TestDb, type Who } from './harness';

let t: TestDb;
beforeEach(async () => {
  t = await makeDb();
});

const TEXTO = 'La silla de 1962 la ganó mi tío.';
const send = (who: Who, a: Record<string, unknown> = {}) =>
  t.q(who, 'select public.enviar_mensaje(nombre => $1, texto => $2, contacto => $3, pagina => $4, lang => $5, coleccion => $6, year => $7, web => $8)', [
    a.nombre ?? 'Nain Jones', a.texto ?? TEXTO, a.contacto ?? '', a.pagina ?? '', a.lang ?? 'es', a.coleccion ?? null, a.year ?? null, a.web ?? '',
  ]);
const all = () => t.q<Record<string, unknown>>('postgres', 'select * from public.mensajes order by created_at');

describe('mensajes', () => {
  it('anyone can send one, signed in or not, and it is stored trimmed as new', async () => {
    await send('anon', { nombre: '  Nain Jones ', contacto: ' 2945 ', coleccion: 'trevelin', year: 1962, pagina: '/eisteddfod/trevelin/1962/', lang: 'cy' });
    await send(await t.createUser());
    const rows = await all();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ nombre: 'Nain Jones', contacto: '2945', texto: TEXTO, coleccion: 'trevelin', year: 1962, pagina: '/eisteddfod/trevelin/1962/', lang: 'cy', estado: 'nuevo' });
  });

  it('nobody but an admin can read them, and nobody can write the table directly', async () => {
    await send('anon');
    const user = await t.createUser();
    const admin = await t.createAdmin();
    await expect(t.q('anon', 'select * from public.mensajes')).rejects.toThrow();
    expect(await t.q(user, 'select * from public.mensajes')).toEqual([]);
    expect(await t.q(admin, 'select nombre from public.mensajes')).toEqual([{ nombre: 'Nain Jones' }]);
    const insert = `insert into public.mensajes (nombre, texto) values ('Robot', 'un mensaje directo')`;
    await expect(t.q('anon', insert)).rejects.toThrow();
    await expect(t.q(user, insert)).rejects.toThrow();
    await expect(t.q(admin, insert)).rejects.toThrow();
    await expect(t.q(admin, 'delete from public.mensajes')).rejects.toThrow();
  });

  it('an admin marks one as done; other people change nothing; the text cannot be edited', async () => {
    await send('anon');
    const user = await t.createUser();
    const admin = await t.createAdmin();
    expect(await t.q(user, `update public.mensajes set estado = 'hecho' returning id`)).toEqual([]);
    expect(await t.q(admin, `update public.mensajes set estado = 'hecho' returning estado`)).toEqual([{ estado: 'hecho' }]);
    await expect(t.q(admin, `update public.mensajes set texto = 'otra cosa distinta'`)).rejects.toThrow();
    await expect(t.q(admin, `update public.mensajes set estado = 'borrado'`)).rejects.toThrow();
  });

  it('refuses a name or a message of the wrong length', async () => {
    await expect(send('anon', { nombre: 'A' })).rejects.toThrow(/invalid/);
    await expect(send('anon', { nombre: 'x'.repeat(81) })).rejects.toThrow(/invalid/);
    await expect(send('anon', { texto: 'corto' })).rejects.toThrow(/invalid/);
    await expect(send('anon', { texto: 'x'.repeat(5001) })).rejects.toThrow(/invalid/);
    await expect(send('anon', { texto: '          ' })).rejects.toThrow(/invalid/);
    await expect(send('anon', { contacto: 'x'.repeat(201) })).rejects.toThrow(/invalid/);
    expect(await all()).toEqual([]);
  });

  it('a filled hidden field answers ok and keeps nothing', async () => {
    await send('anon', { web: 'https://spam.example' });
    expect(await all()).toEqual([]);
  });

  it('drops an edition that is not a known collection and a year, and a language that is not one', async () => {
    await send('anon', { coleccion: 'inventada', year: 1990 });
    await send('anon', { coleccion: 'chubut' });
    await send('anon', { coleccion: 'chubut', year: 1500, lang: 'es-AR' });
    expect((await all()).map((r) => [r.coleccion, r.year, r.lang])).toEqual([[null, null, 'es'], [null, null, 'es'], [null, null, 'es']]);
  });

  it('keeps an edition from 1850 on, the same floor as contributions (#257)', async () => {
    await send('anon', { coleccion: 'chubut', year: 1850 });
    await send('anon', { coleccion: 'chubut', year: 1849 });
    expect((await all()).map((r) => r.year).sort()).toEqual([1850, null]);
  });

  it('stops at 200 messages in a day, and takes more once a day has passed', async () => {
    await t.q('postgres', `insert into public.mensajes (nombre, texto) select 'Nain Jones', 'un mensaje de prueba' from generate_series(1, 200)`);
    await expect(send('anon')).rejects.toThrow(/daily_limit/);
    await t.q('postgres', `update public.mensajes set created_at = now() - interval '25 hours'`);
    await send('anon');
    expect(await all()).toHaveLength(201);
  });
});
