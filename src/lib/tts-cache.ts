// Persistent IndexedDB cache for verified ONNX voice models + configs.
// Streams downloads with progress reporting and verifies SHA-256 before caching.
import type { PiperConfig } from './tts-piper';
import { urlModeloTts, type VozTts } from './tts-voces';

const DB_NAME = 'amgueddfa-tts';
const DB_VERSION = 1;
const STORE_NAME = 'models';

export interface ModeloEnCache {
  id: string;
  sha256: string;
  bytes: number;
  onnx: ArrayBuffer;
  config: PiperConfig;
  cachedAt: number;
}

export interface CacheDeps {
  idb?: IDBFactory;
  fetch?: typeof globalThis.fetch;
  digest?: (algo: string, data: BufferSource) => Promise<ArrayBuffer>;
}

export async function sha256Hex(
  data: ArrayBuffer,
  digest: (algo: string, data: BufferSource) => Promise<ArrayBuffer> = (a, d) => crypto.subtle.digest(a, d),
): Promise<string> {
  const hash = await digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function openDb(idb: IDBFactory | undefined = globalThis.indexedDB): Promise<IDBDatabase> {
  if (!idb) return Promise.reject(new Error('IndexedDB unavailable'));
  return new Promise((resolve, reject) => {
    const req = idb.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

async function readRecord(id: string, idb?: IDBFactory): Promise<ModeloEnCache | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb(idb);
    return await new Promise((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as ModeloEnCache | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
    });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

async function writeRecord(entry: ModeloEnCache, idb?: IDBFactory): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb(idb);
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    });
  } catch {
    // Private browsing or quota full: model still works in memory for this session.
  } finally {
    db?.close();
  }
}

export async function estadoModelo(
  voz: VozTts,
  deps: CacheDeps = {},
): Promise<{ cached: boolean; bytes: number }> {
  const rec = await readRecord(voz.id, deps.idb);
  if (rec && rec.sha256 === voz.sha256 && rec.onnx?.byteLength > 0 && rec.config) {
    return { cached: true, bytes: rec.bytes };
  }
  return { cached: false, bytes: 0 };
}

export async function borrarModelo(id?: string, deps: CacheDeps = {}): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb(deps.idb);
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (id) store.delete(id);
      else store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
    });
  } finally {
    db?.close();
  }
}

/** Quietly drops the copies of voices the site no longer uses (the Spanish one, 114 MB, until 2026-12). */
export async function limpiarVocesViejas(vigentes: readonly VozTts[], idb: IDBFactory | undefined = globalThis.indexedDB): Promise<void> {
  try {
    // Opening it would create it: most visitors never had one.
    if (idb?.databases && !(await idb.databases()).some((d) => d.name === DB_NAME)) return;
    const db = await openDb(idb);
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAllKeys();
        req.onsuccess = () => { for (const k of req.result) if (!vigentes.some((v) => v.id === k)) store.delete(k); };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // Storage blocked: nothing was kept either.
  }
}

async function fetchWithProgress(
  url: string,
  expectedTotal: number,
  onProgress: ((loaded: number, total: number) => void) | undefined,
  signal: AbortSignal | undefined,
  fetchFn: typeof globalThis.fetch,
): Promise<ArrayBuffer> {
  const res = await fetchFn(url, { signal, mode: 'cors' });
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);

  const headerLen = Number(res.headers.get('content-length') ?? 0);
  const total = headerLen > 0 ? headerLen : expectedTotal;

  if (!res.body || typeof res.body.getReader !== 'function') {
    const buf = await res.arrayBuffer();
    onProgress?.(buf.byteLength, Math.max(total, buf.byteLength));
    return buf;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress?.(loaded, Math.max(total, loaded));
    }
  }

  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged.buffer;
}

export async function obtenerModelo(
  voz: VozTts,
  opts: {
    onProgress?: (loaded: number, total: number) => void;
    signal?: AbortSignal;
    baseUrl?: string;
    deps?: CacheDeps;
  } = {},
): Promise<{ onnx: ArrayBuffer; config: PiperConfig; fromCache: boolean }> {
  const deps = opts.deps ?? {};
  const fetchFn = deps.fetch ?? globalThis.fetch.bind(globalThis);

  const cached = await readRecord(voz.id, deps.idb);
  if (cached && cached.sha256 === voz.sha256 && cached.onnx?.byteLength > 0 && cached.config) {
    return { onnx: cached.onnx, config: cached.config, fromCache: true };
  }

  const cfgRes = await fetchFn(urlModeloTts(voz.configArchivo, opts.baseUrl), {
    signal: opts.signal,
    mode: 'cors',
  });
  if (!cfgRes.ok) throw new Error(`HTTP ${cfgRes.status} loading voice config`);
  const config = (await cfgRes.json()) as PiperConfig;

  const onnx = await fetchWithProgress(
    urlModeloTts(voz.modeloArchivo, opts.baseUrl),
    voz.tamanoBytes,
    opts.onProgress,
    opts.signal,
    fetchFn,
  );

  const hash = await sha256Hex(onnx, deps.digest);
  if (hash !== voz.sha256) {
    throw new Error(`SHA-256 mismatch for ${voz.id}: expected ${voz.sha256}, got ${hash}`);
  }

  await writeRecord(
    {
      id: voz.id,
      sha256: hash,
      bytes: onnx.byteLength,
      onnx,
      config,
      cachedAt: Date.now(),
    },
    deps.idb,
  );

  return { onnx, config, fromCache: false };
}
