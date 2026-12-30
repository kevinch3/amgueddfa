import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RETIRED_LANGS } from '../src/lib/pagina-unica';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Runs the script over a site of these files, with this map of moves. */
function correr(archivos: Record<string, string>, movidos: object): string {
  const dir = mkdtempSync(join(tmpdir(), 'stubs-'));
  dirs.push(dir);
  const dist = join(dir, 'dist');
  for (const [p, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(dist, p)), { recursive: true });
    writeFileSync(join(dist, p), texto);
  }
  writeFileSync(join(dir, 'movidos.json'), JSON.stringify(movidos));
  execFileSync('node', ['scripts/redirect_stubs.mjs', dist, 'https://example.org', join(dir, 'movidos.json')]);
  return dist;
}

describe('redirect_stubs: a language the site no longer has (#537)', () => {
  const dist = () => correr({
    'index.html': 'x', 'cy/index.html': 'x', 'lugares/index.html': 'x', 'cy/lugares/index.html': 'x',
    'eisteddfod/chubut/1937/index.html': 'x', 'cy/eisteddfod/chubut/1937/index.html': 'x',
    'eisteddfod/item/abc/index.html': 'x', 'cy/404/index.html': 'x',
  }, {});

  it('each page of the other languages forwards to its Spanish one, keeping query and hash', () => {
    const d = dist();
    for (const l of RETIRED_LANGS) {
      expect(readFileSync(join(d, l, 'index.html'), 'utf8')).toContain('location.replace("/" + location.search + location.hash)');
      const s = readFileSync(join(d, l, 'eisteddfod/chubut/1937/index.html'), 'utf8');
      expect(s).toContain('<html lang="es">');
      expect(s).toContain('location.replace("/eisteddfod/chubut/1937/" + location.search + location.hash)');
      expect(s).toContain('<link rel="canonical" href="https://example.org/eisteddfod/chubut/1937/">');
    }
  });

  it('writes none for a deep page, for an address older than #189 or for a 404 page: the 404 page forwards those', () => {
    const d = dist();
    for (const p of ['eisteddfod/item/abc', 'chubut/1937', '404']) expect(existsSync(join(d, 'fr', p)), p).toBe(false);
    expect(existsSync(join(d, 'cy/chubut/1937/index.html'))).toBe(true); // the languages that stay keep theirs
  });
});

describe('redirect_stubs: the old address of a merged clipping', () => {
  const movidos = { 'recortes/1875-10-06': { prensa: 'recortes/1875-10-06-2', pagina: 1, articulo: 2 } };

  it('forwards to the clipping that stays, and its Markdown twin is a copy', () => {
    const dist = correr({ 'prensa/recortes/1875-10-06-2/index.html': 'x', 'prensa/recortes/1875-10-06-2.md': 'texto' }, movidos);
    const stub = readFileSync(join(dist, 'prensa/recortes/1875-10-06/index.html'), 'utf8');
    expect(stub).toContain('location.replace("/prensa/recortes/1875-10-06-2/"');
    expect(stub).toContain('url=/prensa/recortes/1875-10-06-2/#a2');
    expect(stub).toContain('noindex');
    expect(readFileSync(join(dist, 'prensa/recortes/1875-10-06.md'), 'utf8')).toBe('texto');
    expect(existsSync(join(dist, 'eisteddfod'))).toBe(false); // it was never an /item/ page
  });

  it('never replaces a real page, nor forwards to one that was not built', () => {
    const dist = correr({ 'prensa/recortes/1875-10-06/index.html': 'real', 'prensa/recortes/1875-10-06-2/index.html': 'x' }, movidos);
    expect(readFileSync(join(dist, 'prensa/recortes/1875-10-06/index.html'), 'utf8')).toBe('real');
    const vacio = correr({ 'index.html': 'x' }, movidos);
    expect(existsSync(join(vacio, 'prensa'))).toBe(false);
  });

  it('a moved document still forwards from its item page', () => {
    const dist = correr({ 'prensa/y-drafod/1913-11-28/index.html': 'x' }, { abcdefabcdef: { prensa: 'y-drafod/1913-11-28', pagina: 2 } });
    expect(readFileSync(join(dist, 'eisteddfod/item/abcdefabcdef/index.html'), 'utf8')).toContain('/prensa/y-drafod/1913-11-28/#p2');
  });
});
