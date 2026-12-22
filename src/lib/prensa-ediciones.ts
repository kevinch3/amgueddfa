/**
 * The editions the press tells about (`ediciones=` in src/data/prensa/<title>/<year>/<issue>.md), read
 * from the files alone: lib/catalog.ts asks for them, and lib/prensa.ts, which knows the articles,
 * imports the catalog.
 */
export interface EdicionEnPrensa {
  coleccion: string;
  year: number;
  type: 'prensa';
}

/** Every edition named in the metadata line of an article read from its page, once each. Machine text (`estado=ocr`) is not shown, so it does not count. */
export function edicionesNombradas(textos: string[]): EdicionEnPrensa[] {
  const seen = new Set<string>();
  for (const t of textos) {
    for (const m of t.matchAll(/^## .* \{#a\d+\}\n(@ .*)$/gm)) {
      if (/ estado=ocr\b/.test(m[1])) continue;
      for (const e of / ediciones=(\S+)/.exec(m[1])?.[1].split(',') ?? []) seen.add(e);
    }
  }
  return [...seen].map((e) => ({ coleccion: e.split('/')[0], year: Number(e.split('/')[1]), type: 'prensa' as const }));
}

const FILES = import.meta.glob('../data/prensa/*/*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const EN_PRENSA = edicionesNombradas(Object.values(FILES));
