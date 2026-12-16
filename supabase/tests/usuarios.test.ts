// Migration 20261216000002_usuarios.sql: deactivating accounts (design 2026-12-16-admin-usuarios).
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type TestDb, type Who } from './harness';

let t: TestDb;
beforeEach(async () => {
  t = await makeDb();
});

const ban = (id: string, until = "now() + interval '100 years'") =>
  t.q('postgres', `update auth.users set banned_until = ${until} where id = $1`, [id]);
const memory = (who: Who, uid: string) =>
  t.q(who, `insert into public.contributions (user_id, type, coleccion, year, payload, status)
            values ($1, 'memory', 'chubut', 2024, '{"text":"Me acuerdo bien"}', 'pending')`, [uid]);
const send = (who: Who) =>
  t.q(who, 'select public.enviar_mensaje(nombre => $1, texto => $2, contacto => $3, pagina => $4, lang => $5, coleccion => $6, year => $7, web => $8)', [
    'Nain Jones', 'La silla de 1962 la ganó mi tío.', '', '', 'es', null, null, '',
  ]);
const active = async (who: Who) => (await t.q<{ a: boolean }>(who, 'select public.is_active() a'))[0].a;

describe('is_active and write checks', () => {
  it('is true for a fresh account, false while banned, true once the ban has passed', async () => {
    const u = await t.createUser();
    expect(await active(u)).toBe(true);
    await ban(u);
    expect(await active(u)).toBe(false);
    await ban(u, "now() - interval '1 minute'");
    expect(await active(u)).toBe(true);
  });

  it('a banned user cannot contribute, rename, set a place or upload', async () => {
    const u = await t.createUser();
    await ban(u);
    await expect(memory(u, u)).rejects.toThrow();
    await expect(t.q(u, `select public.set_display_name('Iolo')`)).rejects.toThrow(/inactive/);
    await expect(t.q(u, `select public.set_profile_place('AR', 'America/Argentina/Buenos_Aires')`)).rejects.toThrow(/inactive/);
    await expect(t.q(u, 'insert into storage.objects (bucket_id, name) values ($1, $2)', ['uploads', `${u}/scan.jpg`])).rejects.toThrow();
  });

  it('the same writes work for an active user', async () => {
    const u = await t.createUser();
    await memory(u, u);
    await t.q(u, `select public.set_display_name('Iolo')`);
    await t.q(u, 'insert into storage.objects (bucket_id, name) values ($1, $2)', ['uploads', `${u}/scan.jpg`]);
  });

  it('a banned admin is no admin', async () => {
    const a = await t.createAdmin();
    await ban(a);
    expect((await t.q<{ x: boolean }>(a, 'select public.is_admin() x'))[0].x).toBe(false);
    await expect(t.q(a, `select public.release_item('abc123abc123')`)).rejects.toThrow(/not_admin/);
  });

  it('the contact form stays open to visitors but not to a banned account', async () => {
    await send('anon');
    const u = await t.createUser();
    await send(u);
    await ban(u);
    await expect(send(u)).rejects.toThrow(/inactive/);
  });
});
