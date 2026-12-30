// The script of the 404 page (src/pages/404.astro) that forwards old addresses, run as the browser runs it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, LOCALES } from '../src/lib/i18n';
import { EISTEDDFOD_SEGMENTS } from '../src/lib/paths';
import { DEEP_PATTERNS, DEEP_PREFIXES, LANG_PARAM, RETIRED_LANGS } from '../src/lib/pagina-unica';

const page = readFileSync(join(__dirname, '..', 'src', 'pages', '404.astro'), 'utf8');
const script = page.match(/<script is:inline define:vars=\{\{([^}]*)\}\}>([\s\S]*?)<\/script>/)!;
const vars: Record<string, unknown> = {
  base: '/',
  others: LOCALES.filter((l) => l !== DEFAULT_LOCALE),
  moved: [...EISTEDDFOD_SEGMENTS].filter(Boolean),
  deeps: [...DEEP_PREFIXES],
  deepShapes: DEEP_PATTERNS.map((re) => re.source),
  param: LANG_PARAM,
  retired: [...RETIRED_LANGS],
};
const names = script[1].split(',').map((s) => s.trim()).filter(Boolean);

/** Where the 404 page sends an address, or null when it stays. */
function hop(address: string): string | null {
  const u = new URL(address, 'https://amgueddfa.org');
  let to: string | null = null;
  const location = { pathname: u.pathname, search: u.search, hash: u.hash, replace: (x: string) => { to ??= x; } };
  new Function('location', ...names, script[2])(location, ...names.map((n) => vars[n]));
  return to;
}

describe('the 404 page forwards', () => {
  it('knows every variable the page gives the script', () => {
    expect(names.filter((n) => !(n in vars))).toEqual([]);
  });

  it('an address in a language the site no longer has, to the Spanish one, with its query and hash (#537)', () => {
    for (const l of RETIRED_LANGS) {
      expect(hop(`/${l}/eisteddfod/item/abc/?x=1#p2`)).toBe('/eisteddfod/item/abc/?x=1#p2');
      expect(hop(`/${l}/prensa/y-drafod/1913-11-28/#a3`)).toBe('/prensa/y-drafod/1913-11-28/#a3');
      expect(hop(`/${l}/fuente/abc`)).toBe('/fuente/abc');
      // Older than the move to /eisteddfod/ (#189): both changes in one hop.
      expect(hop(`/${l}/chubut/1937/`)).toBe('/eisteddfod/chubut/1937/');
      expect(hop(`/${l}/item/abc/`)).toBe('/eisteddfod/item/abc/');
      expect(hop(`/${l}/404/`)).toBe('/404/');
      expect(hop(`/${l}/`)).toBe('/');
      expect(hop(`/${l}`)).toBe('/');
    }
  });

  it('never in a loop, nor to another site', () => {
    for (const a of ['/fr/nada/', '/fr/fr/sv/nada/', '/fr/chubut/nada/', '/fr/404/', '/fr/cy/nada/', '/cy/nada/', '/nada/', '/fr//example.org/', '/fr///example.org/x', '/fr/\\example.org/']) {
      const seen: string[] = [];
      for (let to = hop(a); to !== null; to = hop(to)) {
        expect(new URL(to, 'https://amgueddfa.org').origin, `${a} → ${to}`).toBe('https://amgueddfa.org');
        if (to.includes('/404/?desde=')) break; // the 404 page of a language: it exists and goes nowhere
        expect(seen, `${a} → ${to}`).not.toContain(to);
        seen.push(to);
      }
      expect(seen.length, a).toBeLessThan(5);
    }
  });

  it('the languages of the site as before', () => {
    expect(hop('/cy/eisteddfod/item/abc/?x=1#p2')).toBe('/eisteddfod/item/abc/?x=1&l=cy#p2');
    expect(hop('/cy/chubut/1937/')).toBe('/cy/eisteddfod/chubut/1937/');
    expect(hop('/en/nada/')).toBe('/en/404/?desde=%2Fen%2Fnada%2F');
    expect(hop('/nada/')).toBeNull();
  });
});
