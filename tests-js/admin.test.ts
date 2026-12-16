import { describe, expect, it } from 'vitest';
import {
  adminAddFacts,
  approve,
  creditOptions,
  demoteAdmin,
  mapRpcError,
  setActive,
  adminMe,
  userActions,
  enterSubmits,
  groupState,
  approveAll,
  approveUpload,
  editionKeys,
  fillsGap,
  gapChoice,
  gapOverride,
  groupQueue,
  recordApprovedUpload,
  reject,
  rejectAll,
  releaseItem,
  restrictedPreview,
  reportAction,
  reviewFlags,
  saidLine,
  searchUsers,
  type Pending,
  type UserRow,
} from '../src/lib/admin';
import { DEFAULT_LOCALE, LOCALES, setLocale, t } from '../src/lib/i18n';

const catalog = editionKeys([
  { coleccion: 'chubut', year: 1990, tipo: 'programa' },
  { coleccion: 'chubut', year: 1991, tipo: 'resultados' },
  { coleccion: 'chubut', year: null, tipo: 'programa' },
]);

function fakeClient(opts: { rpcError?: unknown; uploadError?: unknown; downloadError?: unknown; status?: string } = {}) {
  const log: string[] = [];
  const removed: { bucket: string; paths: string[] }[] = [];
  const uploads: { bucket: string; path: string; body: unknown; o: any }[] = [];
  const rpcs: { fn: string; args: any }[] = [];
  const client: any = {
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: async (path: string, ttl: number) => {
          log.push(`sign:${bucket}/${path}`);
          return { data: { signedUrl: `https://x.test/${bucket}/${path}?ttl=${ttl}` }, error: null };
        },
        download: async (path: string) => {
          log.push(`download:${bucket}/${path}`);
          if (opts.downloadError) return { data: null, error: opts.downloadError };
          return { data: new Blob([path], { type: 'image/webp' }), error: null };
        },
        upload: async (path: string, body: unknown, o: unknown) => {
          log.push(`upload:${bucket}/${path}`);
          uploads.push({ bucket, path, body, o });
          return opts.uploadError ? { data: null, error: opts.uploadError } : { data: { path }, error: null };
        },
        remove: async (paths: string[]) => {
          log.push(`remove:${bucket}`);
          removed.push({ bucket, paths });
          return { data: [], error: null };
        },
      }),
    },
    from: (table: string) => ({
      select: (_cols: string) => ({
        eq: (_col: string, id: string) => ({
          maybeSingle: async () => {
            log.push(`status:${table}/${id}`);
            return { data: { status: opts.status ?? 'pending' }, error: null };
          },
        }),
      }),
    }),
    rpc: async (fn: string, args: unknown) => {
      log.push(`rpc:${fn}`);
      rpcs.push({ fn, args });
      return { data: 20, error: opts.rpcError ?? null };
    },
  };
  return { client, log, uploads, rpcs, removed };
}

const upload: Pending = {
  id: 'c1',
  user_id: 'u1',
  type: 'upload',
  coleccion: 'chubut',
  year: 1992,
  item_id: null,
  payload: { tipo: 'programa', storage_path: 'u1/abc.pdf' },
  created_at: '2026-11-13T10:00:00Z',
};

describe('fillsGap', () => {
  it('fillsGap true for empty tipo, false when static has item, false when live approved upload exists', () => {
    expect(fillsGap('chubut', 1992, 'programa', { catalog, approved: [] })).toBe(true);
    expect(fillsGap('chubut', 1991, 'programa', { catalog, approved: [] })).toBe(true);
    expect(fillsGap('chubut', 1990, 'programa', { catalog, approved: [] })).toBe(false);
    const live = [{ type: 'upload', coleccion: 'chubut', year: 1992, payload: { tipo: 'programa', complete: true } }];
    expect(fillsGap('chubut', 1992, 'programa', { catalog, approved: live })).toBe(false);
    expect(fillsGap('chubut', 1992, 'bases', { catalog, approved: live })).toBe(true);
    // a fact for the edition is not an upload in that category
    const fact = [{ type: 'fact', coleccion: 'chubut', year: 1992, payload: { tipo: 'programa' } }];
    expect(fillsGap('chubut', 1992, 'programa', { catalog, approved: fact })).toBe(true);
  });

  it('a programa gap stays open until a confirmed-complete programa is approved', () => {
    const tapa = [{ type: 'upload', coleccion: 'chubut', year: 1992, payload: { tipo: 'programa', tapa: true, complete: false } }];
    expect(fillsGap('chubut', 1992, 'programa', { catalog, approved: tapa })).toBe(true);
    const ctx = { catalog, approved: [] as any[] };
    const pending = (payload: any): Pending => ({ ...upload, year: 1992, payload: { storage_path: 'u1/x.jpg', tipo: 'programa', ...payload } });
    recordApprovedUpload(pending({ alcance: 'tapa' }), ctx, [], { complete: false, tapa: true });
    expect(fillsGap('chubut', 1992, 'programa', ctx)).toBe(true);
    recordApprovedUpload(pending({ alcance: 'completo' }), ctx, [], { complete: true, tapa: false });
    expect(fillsGap('chubut', 1992, 'programa', ctx)).toBe(false);
  });

  it('no edition (year null) never fills a gap', () => {
    expect(fillsGap('mimosa', null, 'programa', { catalog, approved: [] })).toBe(false);
  });
});

describe('reviewFlags', () => {
  const p = (payload: any): Pending => ({ ...upload, payload: { storage_path: 'u1/x.jpg', ...payload } });
  it('defaults from what the contributor said', () => {
    expect(reviewFlags(p({ tipo: 'programa', alcance: 'completo' }))).toEqual({ complete: true, tapa: false });
    expect(reviewFlags(p({ tipo: 'programa', alcance: 'tapa' }))).toEqual({ complete: false, tapa: true });
    expect(reviewFlags(p({ tipo: 'programa', alcance: 'parcial' }))).toEqual({ complete: false, tapa: false });
    expect(reviewFlags(p({ tipo: 'programa' }))).toEqual({ complete: false, tapa: false });
    expect(reviewFlags(p({ tipo: 'bases' }))).toBeNull();
  });
});

describe('enterSubmits (#13)', () => {
  const press = (key: string, tagName: string, type: string, isComposing = false) => ({ key, isComposing, target: { tagName, type } });
  it('Enter in a field would publish the form on its own (implicit submission)', () => {
    expect(enterSubmits(press('Enter', 'INPUT', 'text'))).toBe(true);
    expect(enterSubmits(press('Enter', 'INPUT', 'number'))).toBe(true);
    expect(enterSubmits(press('Enter', 'INPUT', 'radio'))).toBe(true);
  });
  it('a new line in a textarea, a press on a button or a menu, other keys and IME input do not', () => {
    expect(enterSubmits(press('Enter', 'TEXTAREA', 'textarea'))).toBe(false);
    expect(enterSubmits(press('Enter', 'BUTTON', 'submit'))).toBe(false);
    expect(enterSubmits(press('Enter', 'INPUT', 'submit'))).toBe(false);
    expect(enterSubmits(press('Enter', 'INPUT', 'button'))).toBe(false);
    expect(enterSubmits(press('Enter', 'SELECT', 'select-one'))).toBe(false);
    expect(enterSubmits(press('a', 'INPUT', 'text'))).toBe(false);
    expect(enterSubmits(press('Enter', 'INPUT', 'text', true))).toBe(false);
    expect(enterSubmits({ key: 'Enter', target: null })).toBe(false);
  });
});

describe('saidLine (#6)', () => {
  const p = (alcance: unknown): Pending => ({ ...upload, payload: { storage_path: 'u1/x.jpg', tipo: 'programa', alcance } });
  it('says in words what the contributor chose', () => {
    expect(saidLine(p('tapa'))).toBe('Según quien lo subió: Solo la tapa');
  });
  it('says nothing for a value the form never sends, never a raw key', () => {
    expect(saidLine(p('todo'))).toBeNull();
    expect(saidLine(p(''))).toBeNull();
    expect(saidLine(p(undefined))).toBeNull();
  });
});

describe('approveUpload', () => {
  it('approveUpload calls storage then rpc with media payload', async () => {
    const { client, log, uploads, rpcs } = fakeClient();
    const fetched: string[] = [];
    const fetchFn = async (u: string) => {
      fetched.push(u);
      log.push('fetch');
      return { ok: true, blob: async () => new Blob(['%PDF'], { type: 'application/pdf' }) } as any;
    };
    const make = async (_f: Blob, mime: string) => {
      log.push(`make:${mime}`);
      return { pages: [new Blob(['p1']), new Blob(['p2'])], thumb: new Blob(['t']) };
    };
    const r = await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] } });
    expect(r).toEqual({ ok: true });
    expect(fetched[0]).toContain('uploads/u1/abc.pdf');
    expect(log).toEqual([
      'status:contributions/c1',
      'sign:uploads/u1/abc.pdf',
      'fetch',
      'make:application/pdf',
      'upload:media/uploads/c1/thumb.webp',
      'upload:media/uploads/c1/p01.webp',
      'upload:media/uploads/c1/p02.webp',
      'rpc:approve_contribution',
    ]);
    expect(uploads.every((u) => u.o.contentType === 'image/webp' && u.o.upsert === true)).toBe(true);
    expect(rpcs[0].args).toEqual({
      cid: 'c1',
      fills_gap: true,
      payload_override: { media: { thumb: 'uploads/c1/thumb.webp', pages: ['uploads/c1/p01.webp', 'uploads/c1/p02.webp'] } },
    });
  });

  it('approveUpload merges the admin flags into the payload', async () => {
    const { client, rpcs } = fakeClient();
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => ({ pages: [new Blob(['p1']), new Blob(['p2'])], thumb: new Blob(['t']) });
    await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] }, flags: { complete: true, tapa: false } });
    expect(rpcs[0].args.payload_override).toEqual({
      media: { thumb: 'uploads/c1/thumb.webp', pages: ['uploads/c1/p01.webp', 'uploads/c1/p02.webp'] },
      complete: true,
      tapa: false,
    });
  });

  it('an explicit gap choice wins over the computed one', async () => {
    const { client, rpcs } = fakeClient();
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => ({ pages: [new Blob(['p'])], thumb: new Blob(['t']) });
    await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] }, fillsGap: false });
    expect(rpcs[0].args.fills_gap).toBe(false);
  });

  it('a second upload for the same gap is recomputed after the first is approved', async () => {
    const { client, rpcs } = fakeClient();
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => ({ pages: [new Blob(['p'])], thumb: new Blob(['t']) });
    const gap = { catalog, approved: [] as any[] };
    const second: Pending = { ...upload, id: 'c2', user_id: 'u2', payload: { tipo: 'programa', storage_path: 'u2/x.jpg' } };
    const other: Pending = { ...upload, id: 'c3', payload: { tipo: 'bases', storage_path: 'u1/b.jpg' } };
    const a = gapChoice(upload, gap);
    const b = gapChoice(second, gap);
    const o = gapChoice(other, gap);
    expect([a.checked, b.checked, o.checked]).toEqual([true, true, true]);

    const confirmed = { complete: true, tapa: false };
    await approveUpload(upload, { client, fetchFn, make, gap, fillsGap: gapOverride(a), flags: confirmed });
    recordApprovedUpload(upload, gap, [b, o], confirmed);
    expect(b.checked).toBe(false);
    expect(o.checked).toBe(true);
    await approveUpload(second, { client, fetchFn, make, gap, fillsGap: gapOverride(b) });
    expect(rpcs.map((r) => r.args.fills_gap)).toEqual([true, false]);
  });

  it('an untouched choice is no override; a touched one survives recomputation', () => {
    const gap = { catalog, approved: [] as any[] };
    const b = gapChoice(upload, gap);
    expect(gapOverride(b)).toBeUndefined();
    b.touched = true;
    recordApprovedUpload(upload, gap, [b]);
    expect(b.checked).toBe(true);
    expect(gapOverride(b)).toBe(true);
  });

  it('a failed media upload never calls the rpc', async () => {
    const { client, rpcs } = fakeClient({ uploadError: { message: 'boom' } });
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => ({ pages: [new Blob(['p'])], thumb: new Blob(['t']) });
    const r = await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] } });
    expect(r.ok).toBe(false);
    expect(rpcs).toEqual([]);
  });

  it('a derivative failure is reported, nothing uploaded', async () => {
    const { client, uploads, rpcs } = fakeClient();
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => {
      throw new Error('webp_unsupported');
    };
    const r = await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] } });
    expect(r).toEqual({ ok: false, key: 'admin.error.derivados' });
    expect(uploads).toEqual([]);
    expect(rpcs).toEqual([]);
  });

  it('approving an already reviewed row maps not_pending and removes the public derivatives', async () => {
    const { client, removed } = fakeClient({ rpcError: { message: 'not_pending' } });
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => ({ pages: [new Blob(['p'])], thumb: new Blob(['t']) });
    const r = await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] } });
    expect(r).toEqual({ ok: false, key: 'admin.error.ya_revisado' });
    expect(removed).toEqual([{ bucket: 'media', paths: ['uploads/c1/thumb.webp', 'uploads/c1/p01.webp'] }]);
  });

  it('a row another admin already reviewed is never derived or published', async () => {
    const { client, uploads, rpcs, log } = fakeClient({ status: 'rejected' });
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => ({ pages: [new Blob(['p'])], thumb: new Blob(['t']) });
    const r = await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] } });
    expect(r).toEqual({ ok: false, key: 'admin.error.ya_revisado' });
    expect(uploads).toEqual([]);
    expect(rpcs).toEqual([]);
    expect(log).toEqual(['status:contributions/c1']);
  });

  it('a media upload failing midway removes what was already published', async () => {
    let n = 0;
    const { client, removed } = fakeClient();
    const up = client.storage.from;
    client.storage.from = (b: string) => {
      const o = up(b);
      return { ...o, upload: async (p: string, body: unknown, x: unknown) => (++n === 2 ? { data: null, error: { message: 'boom' } } : o.upload(p, body, x)) };
    };
    const fetchFn = async () => ({ ok: true, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) }) as any;
    const make = async () => ({ pages: [new Blob(['p'])], thumb: new Blob(['t']) });
    const r = await approveUpload(upload, { client, fetchFn, make, gap: { catalog, approved: [] } });
    expect(r.ok).toBe(false);
    expect(removed).toEqual([{ bucket: 'media', paths: ['uploads/c1/thumb.webp', 'uploads/c1/p01.webp'] }]);
  });
});

describe('approve / reject', () => {
  const fact: Pending = { ...upload, id: 'c2', type: 'fact', payload: { field: 'venue', value: 'Salón' } };

  it('approve sends fills_gap false and the validated override', async () => {
    const { client, rpcs } = fakeClient();
    expect(await approve(fact, { field: 'venue', value: ' Salón San David ' }, client)).toEqual({ ok: true });
    expect(rpcs[0]).toEqual({
      fn: 'approve_contribution',
      args: { cid: 'c2', fills_gap: false, payload_override: { field: 'venue', value: 'Salón San David', fuente: null } },
    });
  });

  it('approve rejects an invalid edited payload without calling the rpc', async () => {
    const { client, rpcs } = fakeClient();
    const r = await approve(fact, { field: 'email', value: 'x' }, client);
    expect(r).toEqual({ ok: false, key: 'contrib.error.campo' });
    expect(rpcs).toEqual([]);
  });

  it('non-admin approve maps not_admin', async () => {
    const { client } = fakeClient({ rpcError: { message: 'not_admin' } });
    expect(await approve(fact, null, client)).toEqual({ ok: false, key: 'admin.error.no_admin' });
  });

  it('reject needs a reason', async () => {
    const { client, rpcs } = fakeClient();
    expect(await reject(fact, '   ', client)).toEqual({ ok: false, key: 'admin.error.motivo' });
    expect(rpcs).toEqual([]);
    expect(await reject(fact, ' Duplicado ', client)).toEqual({ ok: true });
    expect(rpcs[0]).toEqual({ fn: 'reject_contribution', args: { cid: 'c2', note: 'Duplicado' } });
  });

  it('rejecting an upload deletes its original; a failed reject keeps it', async () => {
    const ok = fakeClient();
    expect(await reject(upload, 'Datos personales', ok.client)).toEqual({ ok: true });
    expect(ok.removed).toEqual([{ bucket: 'uploads', paths: ['u1/abc.pdf'] }]);
    const bad = fakeClient({ rpcError: { message: 'not_pending' } });
    expect(await reject(upload, 'Datos personales', bad.client)).toEqual({ ok: false, key: 'admin.error.ya_revisado' });
    expect(bad.removed).toEqual([]);
  });
});

describe('releaseItem', () => {
  it('copies restricted/<id>/* to media/released/<id>/* then calls release_item', async () => {
    const { client, log, rpcs } = fakeClient();
    const r = await releaseItem({ id: 'abc123def456', thumb: 'abc123def456/thumb.webp', page_paths: ['abc123def456/p01.webp', 'abc123def456/p02.webp'] }, client);
    expect(r).toEqual({ ok: true });
    expect(log).toEqual([
      'download:restricted/abc123def456/thumb.webp',
      'upload:media/released/abc123def456/thumb.webp',
      'download:restricted/abc123def456/p01.webp',
      'upload:media/released/abc123def456/p01.webp',
      'download:restricted/abc123def456/p02.webp',
      'upload:media/released/abc123def456/p02.webp',
      'rpc:release_item',
    ]);
    expect(rpcs[0].args).toEqual({ item_id: 'abc123def456' });
  });

  it('a missing restricted file stops before release_item', async () => {
    const { client, rpcs } = fakeClient({ downloadError: { message: 'Object not found' } });
    const r = await releaseItem({ id: 'abc123def456', thumb: 'abc123def456/thumb.webp', page_paths: ['abc123def456/p01.webp'] }, client);
    expect(r).toEqual({ ok: false, key: 'admin.error.sin_archivos' });
    expect(rpcs).toEqual([]);
  });
});

describe('releaseItem (text-only items)', () => {
  const doc = { id: 'abc123def456', thumb: null, page_paths: [] as string[] };

  it('copies restricted/<id>/text.txt to media/released/<id>/text.txt then calls release_item', async () => {
    const { client, log, rpcs, uploads } = fakeClient();
    expect(await releaseItem(doc, client)).toEqual({ ok: true });
    expect(log).toEqual(['download:restricted/abc123def456/text.txt', 'upload:media/released/abc123def456/text.txt', 'rpc:release_item']);
    expect(uploads[0].o).toEqual({ contentType: 'text/plain; charset=utf-8', upsert: true });
    expect(rpcs[0].args).toEqual({ item_id: 'abc123def456' });
  });

  it('copying again (an item already released without its text) re-uploads text.txt with upsert', async () => {
    const { client, log, uploads } = fakeClient();
    expect(await releaseItem(doc, client)).toEqual({ ok: true });
    expect(await releaseItem(doc, client)).toEqual({ ok: true });
    expect(log.filter((l) => l.startsWith('upload:'))).toEqual([
      'upload:media/released/abc123def456/text.txt',
      'upload:media/released/abc123def456/text.txt',
    ]);
    expect(uploads.every((u) => u.o.upsert === true)).toBe(true);
  });

  it('image items still upload as webp', async () => {
    const { client, uploads } = fakeClient();
    await releaseItem({ id: 'abc123def456', thumb: 'abc123def456/thumb.webp', page_paths: ['abc123def456/p01.webp'] }, client);
    expect(uploads.map((u) => [u.path, u.o.contentType])).toEqual([
      ['released/abc123def456/thumb.webp', 'image/webp'],
      ['released/abc123def456/p01.webp', 'image/webp'],
    ]);
  });

  it('neither images nor text: sin_archivos, nothing released', async () => {
    const { client, rpcs, uploads } = fakeClient({ downloadError: { message: 'Object not found' } });
    expect(await releaseItem(doc, client)).toEqual({ ok: false, key: 'admin.error.sin_archivos' });
    expect(uploads).toEqual([]);
    expect(rpcs).toEqual([]);
  });

  it('preview reads text.txt (no signed images) for an item without pages', async () => {
    const { client, log } = fakeClient();
    expect(await restrictedPreview(doc, client)).toEqual({ thumb: null, pages: [], text: 'abc123def456/text.txt' });
    expect(log).toEqual(['download:restricted/abc123def456/text.txt']);
    const missing = fakeClient({ downloadError: { message: 'Object not found' } });
    expect(await restrictedPreview(doc, missing.client)).toBeNull();
  });
});

describe('restrictedPreview', () => {
  it('signs restricted/<id>/thumb and every page for 10 minutes', async () => {
    const { client, log } = fakeClient();
    const r = await restrictedPreview({ id: 'abc123abc123', thumb: 'abc123abc123/thumb.webp', page_paths: ['abc123abc123/p01.webp', 'abc123abc123/p02.webp'] }, client);
    expect(log).toEqual([
      'sign:restricted/abc123abc123/thumb.webp',
      'sign:restricted/abc123abc123/p01.webp',
      'sign:restricted/abc123abc123/p02.webp',
    ]);
    expect(r).toEqual({
      thumb: 'https://x.test/restricted/abc123abc123/thumb.webp?ttl=600',
      pages: ['https://x.test/restricted/abc123abc123/p01.webp?ttl=600', 'https://x.test/restricted/abc123abc123/p02.webp?ttl=600'],
      text: null,
    });
  });

  it('null offline or when nothing could be signed', async () => {
    expect(await restrictedPreview({ id: 'a', thumb: null, page_paths: [] }, null)).toBeNull();
    const client: any = { storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: { message: 'Object not found' } }) }) } };
    expect(await restrictedPreview({ id: 'a', thumb: 'a/thumb.webp', page_paths: ['a/p01.webp'] }, client)).toBeNull();
  });
});

describe('searchUsers', () => {
  function usersClient(error: unknown = null) {
    const rpcs: { fn: string; args: any }[] = [];
    const client: any = {
      rpc: async (fn: string, args: unknown) => (rpcs.push({ fn, args }), { data: [{ id: 'a', display_name: null, role: 'user', points: 0, active: true }], error }),
    };
    return { rpcs, client };
  }

  it('asks admin_users, which lists everyone on an empty search', async () => {
    const { rpcs, client } = usersClient();
    const r = await searchUsers('', client);
    expect(r.data).toHaveLength(1);
    expect(rpcs).toEqual([{ fn: 'admin_users', args: { q: '' } }]);
  });

  it('sends the trimmed term; the database escapes LIKE wildcards', async () => {
    const { rpcs, client } = usersClient();
    await searchUsers('  meir_ ', client);
    expect(rpcs[0].args).toEqual({ q: 'meir_' });
  });

  it('an error gives an empty list, offline', async () => {
    const { client } = usersClient({ message: 'not_admin' });
    expect(await searchUsers('', client)).toEqual({ data: [], offline: true });
  });
});

describe('demote and deactivate', () => {
  it('maps the new refusals to their messages', () => {
    expect(mapRpcError({ message: 'self' })).toEqual({ ok: false, key: 'admin.error.propia' });
    expect(mapRpcError({ message: 'last_admin' })).toEqual({ ok: false, key: 'admin.error.ultimo_admin' });
    expect(mapRpcError({ message: 'owner' })).toEqual({ ok: false, key: 'admin.error.propietario' });
    expect(mapRpcError({ message: 'not_owner' })).toEqual({ ok: false, key: 'admin.error.no_propietario' });
    expect(mapRpcError({ message: 'inactive' })).toEqual({ ok: false, key: 'admin.error.desactivada' });
  });

  it('demoteAdmin sets the role to user', async () => {
    const { client, rpcs } = fakeClient();
    expect(await demoteAdmin('u1', client)).toEqual({ ok: true });
    expect(rpcs).toEqual([{ fn: 'set_role', args: { uid: 'u1', role: 'user' } }]);
  });

  it('setActive sends the trimmed reason, empty as null', async () => {
    const { client, rpcs } = fakeClient();
    await setActive('u1', false, '  correo expuesto ', client);
    await setActive('u1', true, '   ', client);
    expect(rpcs).toEqual([
      { fn: 'set_active', args: { uid: 'u1', active: false, reason: 'correo expuesto' } },
      { fn: 'set_active', args: { uid: 'u1', active: true, reason: null } },
    ]);
  });

  it('setActive maps a refusal', async () => {
    const { client } = fakeClient({ rpcError: { message: 'not_owner' } });
    expect(await setActive('u1', false, null, client)).toEqual({ ok: false, key: 'admin.error.no_propietario' });
  });

  it('a reason over 500 characters is refused before any call', async () => {
    const { client, rpcs } = fakeClient();
    expect(await setActive('u1', false, 'x'.repeat(501), client)).toEqual({ ok: false, key: 'admin.error.motivo_largo' });
    expect(rpcs).toEqual([]);
  });
});

describe('fact groups in the queue', () => {
  const fact = (id: string, lote?: string): Pending => ({
    id, user_id: 'u1', type: 'fact', coleccion: 'chubut', year: 1937, item_id: null, created_at: '',
    payload: { field: 'venue', value: id, ...(lote ? { lote } : {}) },
  } as Pending);

  it('groupQueue keeps queue order and groups facts sent together', () => {
    const [a, b, c, d] = [fact('a', 'L'), fact('b'), fact('c', 'L'), fact('d', 'M')];
    expect(groupQueue([a, b, c, d])).toEqual([
      { lote: 'L', items: [a, c] },
      { lote: null, items: [b] },
      { lote: null, items: [d] },
    ]);
  });

  it('never groups transcript corrections: each gets its own card with its ticks, even sharing a lote', () => {
    const vt = (id: string, lote: string): Pending => ({
      id, user_id: 'u1', type: 'video_text', coleccion: 'chubut', year: 2014, item_id: null, created_at: '',
      payload: { lote, video: { id: 'abcdef12' }, cambios: [{ t: 1, antes: 'a', texto: 'b' }] },
    } as Pending);
    const [a, b, c, d] = [vt('a', 'L'), vt('b', 'L'), fact('c', 'L'), fact('d', 'L')];
    expect(groupQueue([a, b, c, d])).toEqual([
      { lote: null, items: [a] },
      { lote: null, items: [b] },
      { lote: 'L', items: [c, d] },
    ]);
    // One fact left beside them is a card of its own too.
    expect(groupQueue([a, c])).toEqual([{ lote: null, items: [a] }, { lote: null, items: [c] }]);
  });

  it('approving a transcript correction without its card sends only the changes the admin can read, never the raw payload', async () => {
    const calls: any[] = [];
    const client: any = { rpc: async (fn: string, args: any) => (calls.push([fn, args]), { data: 2, error: null }) };
    const good = { t: 665, antes: 'x', texto: 'visible' };
    const crafted = {
      id: 'v1', user_id: 'u1', type: 'video_text', coleccion: 'chubut', year: 2014, item_id: null, created_at: '',
      payload: { lote: 'L1', video: { id: 'abcdef12' }, cambios: [good, null, { t: -3, texto: 'HIDDEN negative add' }, { t: 30, texto: 5 }] },
    } as Pending;
    const unreadableOnly = { ...crafted, id: 'v2', payload: { ...crafted.payload, cambios: [null, { t: -1, texto: 'x' }] } } as Pending;
    const r = await approveAll([crafted, unreadableOnly, fact('f', 'L1')], client);
    expect(r.done).toEqual(['v1', 'f']);
    expect(r.failed).toEqual([{ id: 'v2', key: 'admin.error.sin_cambios' }]);
    expect(calls).toEqual([
      ['approve_contribution', { cid: 'v1', fills_gap: false, payload_override: { cambios: [good] } }],
      ['approve_contribution', { cid: 'f', fills_gap: false, payload_override: null }],
    ]);
    calls.length = 0;
    expect(await approve(crafted, null, client)).toEqual({ ok: true });
    expect(calls[0][1].payload_override).toEqual({ cambios: [good] });
  });

  it('approveAll approves each and keeps going after a failure', async () => {
    let n = 0;
    const calls: any[] = [];
    const client: any = { rpc: async (fn: string, args: any) => (calls.push([fn, args.cid]), ++n === 2 ? { data: null, error: { message: 'invalid_value' } } : { data: 10, error: null }) };
    const r = await approveAll([fact('a', 'L'), fact('b', 'L'), fact('c', 'L')], client);
    expect(r.done).toEqual(['a', 'c']);
    expect(r.failed).toEqual([{ id: 'b', key: expect.stringMatching(/^admin\.error\./) }]);
    expect(calls.map((c) => c[1])).toEqual(['a', 'b', 'c']);
  });

  it('rejectAll needs a reason before calling anything', async () => {
    const calls: any[] = [];
    const client: any = { rpc: async (...a: any[]) => (calls.push(a), { data: null, error: null }) };
    const r = await rejectAll([fact('a', 'L'), fact('b', 'L')], '  ', client);
    expect(r.done).toEqual([]);
    expect(r.failed.map((f) => f.key)).toEqual(['admin.error.motivo', 'admin.error.motivo']);
    expect(calls).toHaveLength(0);
    expect((await rejectAll([fact('a', 'L')], 'Duplicado', client)).done).toEqual(['a']);
  });
});

describe('adminAddFacts', () => {
  const rpcClient = (error: unknown = null) => {
    const calls: any[] = [];
    return { calls, client: { rpc: async (fn: string, args: any) => (calls.push({ fn, args }), { data: 20, error }) } as any };
  };
  const U = 'aea0d3f8-855c-41dc-82bf-b43f84696f82';

  it('sends validated facts with a shared lote and fuente, credited to the target', async () => {
    const { calls, client } = rpcClient();
    const r = await adminAddFacts(U, 'chubut', 1937, [{ field: 'venue', value: 'Salón San David' }, { field: 'ganador_silla', value: 'E. M. Roberts' }], 'Libro', client);
    expect(r).toEqual({ ok: true, points: 20 });
    expect(calls).toHaveLength(1);
    expect(calls[0].fn).toBe('admin_add_facts');
    const a = calls[0].args;
    expect([a.target, a.p_coleccion, a.p_year]).toEqual([U, 'chubut', 1937]);
    expect(a.facts).toHaveLength(2);
    expect(a.facts[0].lote).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.facts[1].lote).toBe(a.facts[0].lote);
    expect(a.facts.every((f: any) => f.fuente === 'Libro')).toBe(true);
  });

  it('reports the failing fact, refuses 0 or more than 50, and maps rpc errors', async () => {
    const { calls, client } = rpcClient();
    expect(await adminAddFacts(U, 'chubut', 1937, [{ field: 'venue', value: 'X' }, { field: 'start_date', value: '1937-02-30' }], '', client))
      .toEqual({ ok: false, key: 'contrib.error.fecha', index: 1 });
    expect(await adminAddFacts(U, 'chubut', 1937, [], '', client)).toEqual({ ok: false, key: 'contrib.error.campo' });
    expect(await adminAddFacts(U, 'chubut', 1937, Array(51).fill({ field: 'venue', value: 'X' }), '', client))
      .toEqual({ ok: false, key: 'contrib.error.demasiados', vars: { max: 50 } });
    expect(calls).toHaveLength(0);
    expect(await adminAddFacts(U, 'chubut', 1937, [{ field: 'venue', value: 'X' }], '', rpcClient({ message: 'not_admin' }).client))
      .toEqual({ ok: false, key: 'admin.error.no_admin' });
    expect(await adminAddFacts('', 'chubut', 1937, [{ field: 'venue', value: 'X' }], '', client)).toEqual({ ok: false, key: 'admin.error.acreditar' });
  });

  it('the limit message names the admin limit, 50, in every language (#7)', async () => {
    const r = await adminAddFacts(U, 'chubut', 1937, Array(51).fill({ field: 'venue', value: 'X' }), '', rpcClient().client);
    if (r.ok) throw new Error('51 facts were accepted');
    try {
      for (const l of LOCALES) {
        setLocale(l);
        expect(t(r.key, r.vars), l).toContain('50');
        expect(t(r.key, r.vars), l).not.toContain('15');
      }
    } finally {
      setLocale(DEFAULT_LOCALE);
    }
  });

  it('crediting a profile that does not exist says so, not «sin conexión» (#10)', async () => {
    const one = [{ field: 'venue', value: 'X' }];
    // PostgREST's error for a foreign-key violation inside the rpc.
    const fk = {
      code: '23503',
      message: 'insert or update on table "contributions" violates foreign key constraint "contributions_user_id_fkey"',
      details: 'Key (user_id)=(aea0d3f8-855c-41dc-82bf-b43f84696f82) is not present in table "profiles".',
    };
    const r = await adminAddFacts(U, 'chubut', 1937, one, '', rpcClient(fk).client);
    expect(r).toEqual({ ok: false, key: 'admin.error.no_existe' });
    expect(await adminAddFacts(U, 'chubut', 1937, one, '', rpcClient({ code: '23503', message: '' }).client)).toEqual(r);
    expect(await adminAddFacts(U, 'chubut', 1937, one, '', rpcClient({ message: fk.message }).client)).toEqual(r);
    expect(t('admin.error.no_existe')).not.toBe(t('estado.sin_conexion'));
  });
});

describe('review fixes', () => {
  const fact = (id: string, payload: any = {}): Pending => ({
    id, user_id: 'u1', type: 'fact', coleccion: 'chubut', year: 1937, item_id: null, created_at: '',
    payload: { field: 'venue', value: id, lote: 'L', ...payload },
  } as Pending);

  it('groupState only offers rows not yet approved or rejected', () => {
    const g = groupState([fact('a'), fact('b'), fact('c')]);
    expect(g.pending().map((c) => c.id)).toEqual(['a', 'b', 'c']);
    g.settle('a');
    g.settle('c');
    expect(g.pending().map((c) => c.id)).toEqual(['b']);
    expect(g.finished()).toBe(false);
    g.settle('b');
    expect(g.finished()).toBe(true);
  });

  it('creditOptions starts empty unless the admin is in the list', () => {
    const users = [{ id: 'a', display_name: 'Aaron', role: 'user', points: 0 }, { id: 'k', display_name: 'Kevin', role: 'admin', points: 0 }] as any;
    expect(creditOptions(users, 'k')).toEqual([{ value: 'a', label: 'Aaron', selected: false }, { value: 'k', label: 'Kevin', selected: true }]);
    const none = creditOptions(users, null);
    expect(none[0]).toEqual({ value: '', label: expect.any(String), selected: true });
    expect(none.slice(1).every((o) => !o.selected)).toBe(true);
    expect(creditOptions(users, 'zz')[0].value).toBe('');
  });

  it('creditOptions leaves out deactivated accounts', () => {
    const users = [{ id: 'a', display_name: 'Aaron', role: 'user', points: 0, active: false }, { id: 'k', display_name: 'Kevin', role: 'admin', points: 0, active: true }] as any;
    expect(creditOptions(users, 'k').map((o) => o.value)).toEqual(['k']);
  });

  it('editing away a fuente before approving removes it', async () => {
    const calls: any[] = [];
    const client: any = { rpc: async (fn: string, args: any) => (calls.push(args), { data: 10, error: null }) };
    await approve(fact('a', { fuente: 'llamame 555-1234' }), { field: 'venue', value: 'a' }, client);
    expect(calls[0].payload_override).toEqual({ field: 'venue', value: 'a', fuente: null });
    await approve(fact('b', { fuente: 'Libro' }), { field: 'venue', value: 'b', fuente: 'Libro corregido' }, client);
    expect(calls[1].payload_override.fuente).toBe('Libro corregido');
  });
});

describe('reportAction', () => {
  const rep = (payload: Record<string, unknown>, over: Partial<Pending> = {}): Pending => ({
    id: 'r1', user_id: 'u', type: 'report', coleccion: 'chubut', year: 2015, item_id: null, created_at: '2026-11-15T10:00:00Z', payload, ...over,
  });

  it('describes what approving will do', () => {
    expect(reportAction(rep({ objetivo: 'video', problema: 'no_corresponde' }))).toEqual({ accion: 'ocultar', texto: 'Ocultar del sitio', aprobar: 'Aprobar y ocultar' });
    expect(reportAction(rep({ objetivo: 'video', problema: 'otro' }))).toEqual({ accion: 'ninguna', texto: 'Sin cambio automático', aprobar: 'Aprobar' });
    expect(reportAction(rep({ objetivo: 'video', problema: 'otra_edicion', arreglo: { coleccion: 'juventud', year: 2014 } })))
      .toEqual({ accion: 'mover', texto: 'Mover a Eisteddfod de la Juventud 2014', aprobar: 'Aprobar y mover' });
  });

  it('a move with only a year keeps the reported eisteddfod; a document move names its section', () => {
    expect(reportAction(rep({ objetivo: 'video', problema: 'otra_edicion', arreglo: { year: 2014 } })).texto).toBe('Mover a Eisteddfod del Chubut 2014');
    expect(reportAction(rep({ objetivo: 'documento', problema: 'otra_edicion', arreglo: { tipo: 'bases' } }, { item_id: 'abc' })).texto)
      .toBe('Mover a Eisteddfod del Chubut 2015, Bases y avisos');
  });
});

describe('userActions (what the Usuarios card offers)', () => {
  const row = (o: Partial<UserRow>): UserRow => ({
    id: 'u', display_name: 'Iolo', role: 'user', points: 0, is_owner: false, active: true,
    last_action: null, last_actor: null, last_at: null, last_reason: null, ...o,
  });
  const owner = { id: 'o', is_owner: true };
  const admin = { id: 'a', is_owner: false };

  it('nothing on your own card or the owner\'s', () => {
    expect(userActions(row({ id: 'a', role: 'admin' }), admin)).toEqual([]);
    expect(userActions(row({ id: 'o', role: 'admin', is_owner: true }), admin)).toEqual([]);
    expect(userActions(row({ id: 'o', role: 'admin', is_owner: true }), owner)).toEqual([]);
  });

  it('a user can be made admin and deactivated or reactivated by any admin', () => {
    expect(userActions(row({}), admin)).toEqual(['hacer_admin', 'desactivar']);
    expect(userActions(row({ active: false }), admin)).toEqual(['hacer_admin', 'reactivar']);
  });

  it('only the owner acts on another admin', () => {
    expect(userActions(row({ role: 'admin' }), owner)).toEqual(['quitar_admin', 'desactivar']);
    expect(userActions(row({ role: 'admin', active: false }), owner)).toEqual(['quitar_admin', 'reactivar']);
    expect(userActions(row({ role: 'admin' }), admin)).toEqual([]);
  });
});

describe('adminMe', () => {
  const client = (uid: string | null, owner: unknown) => ({
    auth: { getSession: async () => ({ data: { session: uid ? { user: { id: uid } } : null }, error: null }) },
    rpc: async (fn: string) => (fn === 'is_owner' ? { data: owner, error: null } : { data: null, error: { message: 'x' } }),
  }) as any;

  it('gives the signed-in id and whether it is the owner', async () => {
    expect(await adminMe(client('o', true))).toEqual({ id: 'o', is_owner: true });
    expect(await adminMe(client('a', false))).toEqual({ id: 'a', is_owner: false });
  });

  it('null when signed out or offline', async () => {
    expect(await adminMe(client(null, false))).toBeNull();
    expect(await adminMe(null)).toBeNull();
  });
});
