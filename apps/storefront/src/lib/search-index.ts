import type { Content } from '@hifive/contracts';
import { createHash } from 'node:crypto';
import MiniSearch from 'minisearch';
import { SEARCH_OPTIONS } from './search-options';

/** Version-aware index built from the PUBLIC snapshot only (hidden/archived products never enter it). */
export function buildSearchIndex(c: Content) {
  const cat = new Map(c.categories.map((x) => [x.id, x.name]));
  const ms = new MiniSearch(SEARCH_OPTIONS);
  ms.addAll(c.products.map((p) => ({ id: p.id, name: p.name, summary: p.summary, highlights: p.highlights.join(' '), category: cat.get(p.categoryId) ?? '', categoryId: p.categoryId })));
  const json = JSON.stringify(ms);
  return { json, hash: createHash('sha256').update(json).digest('hex').slice(0, 10) };
}
