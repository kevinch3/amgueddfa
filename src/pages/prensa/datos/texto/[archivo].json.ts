import type { APIContext } from 'astro';
import { searchYearIndex, searchYears } from '../../../../lib/prensa-search-data';

// The text of the press for the search (scripts/buscar-prensa.ts): a file per year of each
// open title and `indice.json`, the list of them. None until a press collection is open.
export function getStaticPaths() {
  const keys = [...searchYears().keys()];
  return keys.length ? ['indice', ...keys].map((archivo) => ({ params: { archivo } })) : [];
}

export function GET({ params }: APIContext): Response {
  const body = params.archivo === 'indice' ? searchYearIndex() : searchYears().get(String(params.archivo));
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
