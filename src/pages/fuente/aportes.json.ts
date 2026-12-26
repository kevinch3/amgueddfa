import { contributionSourceSlugs } from '../../lib/fuentes-site';

/**
 * Slugs of the source pages contributions point to, once for the whole site: what the browser needs to
 * link a contribution approved after this build (loadSources in lib/fuentes.ts).
 */
export function GET(): Response {
  return new Response(JSON.stringify(contributionSourceSlugs()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
