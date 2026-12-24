// The web pages that the approved facts and memories cite, and the slug of each one's source page.
import fs from 'node:fs';

/** Sites with a page of their own here, copies that are already archives, and sites that refuse programs. */
const SKIP = /(^|\.)(amgueddfa\.org|facebook\.com|instagram\.com|youtube\.com|youtu\.be|drive\.google\.com|web\.archive\.org|library\.wales|casgliadywerin\.cymru|hcdn\.gob\.ar)$/;

/** The same hash as src/lib/fuentes.ts (tests-js/capturas.test.ts compares them). */
export function sourceSlug(key) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < key.length; i++) {
    const ch = key.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** Contributions by the page they cite: the address that closes their `fuente`, as splitFuente reads it. */
export function citations(file = new URL('../../data/approved/contributions.json', import.meta.url)) {
  const out = new Map();
  for (const c of JSON.parse(fs.readFileSync(file, 'utf8'))) {
    const url = String(c.payload?.fuente ?? '').trim().match(/\(?(https?:\/\/[^\s()]+)\)?$/)?.[1];
    if (!url || SKIP.test(new URL(url).hostname)) continue;
    out.set(url, [...(out.get(url) ?? []), c]);
  }
  return out;
}

export const citedPages = () => [...citations().keys()].sort();
