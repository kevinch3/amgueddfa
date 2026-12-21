// Prints the facts batch of an article's `datos` header, for the app-data-update skill:
//   node scripts/articulo_hechos.mjs <slug> <contributor uuid> > batch.json
//   python3 -I .claude/skills/app-data-update/db.py facts batch.json --dry-run
// It writes nothing: loading the batch is a production write, done after an OK.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';

/** One batch per collection. An edition with facts also gets `edicion_realizada` si. */
export function lotes(datos, contributor) {
  const out = new Map();
  for (const d of datos ?? []) {
    if (!d.hechos?.length) continue;
    const b = out.get(d.coleccion) ?? { contributor, coleccion: d.coleccion, years: {} };
    b.years[d.year] = [['edicion_realizada', 'si', d.fuente],
      ...d.hechos.map((h) => [h.campo, h.etiqueta ? `${h.etiqueta}: ${h.valor}` : h.valor, d.fuente])];
    out.set(d.coleccion, b);
  }
  return [...out.values()];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [slug, contributor] = process.argv.slice(2);
  if (!slug || !contributor) {
    console.error('uso: node scripts/articulo_hechos.mjs <slug> <uuid de quien aporta>');
    process.exit(1);
  }
  const raw = readFileSync(`src/content/articulos/${slug}.md`, 'utf8');
  const lista = lotes(parse(/^---\n([\s\S]*?)\n---/.exec(raw)[1]).datos, contributor);
  if (lista.length !== 1) {
    console.error(`${lista.length} colecciones con hechos: este script escribe una por archivo`);
    process.exit(1);
  }
  console.log(JSON.stringify(lista[0], null, 1));
}
