import type { APIRoute } from 'astro';
import { createHash } from 'node:crypto';
import { loadContent } from '../lib/content';
/** Served no-store by headers: lets open tabs detect newly published content. Must match <meta name=content-version>. */
export const GET: APIRoute = async () => {
  const c = await loadContent();
  return new Response(JSON.stringify({ version: createHash('sha256').update(JSON.stringify(c)).digest('hex').slice(0, 12) }), { headers: { 'content-type': 'application/json' } });
};
