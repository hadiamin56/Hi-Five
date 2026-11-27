import MiniSearch from 'minisearch';
import { SEARCH_OPTIONS } from '../lib/search-options';

let ms: MiniSearch | undefined;
let loading: Promise<void> | undefined;

async function init(url: string) {
  loading ??= fetch(url).then((r) => r.text()).then((json) => { ms = MiniSearch.loadJSON(json, SEARCH_OPTIONS); });
  return loading;
}

self.onmessage = async (e: MessageEvent<{ id: number; url: string; q: string; category?: string }>) => {
  const { id, url, q, category } = e.data;
  try {
    await init(url);
    const filter = category && category !== 'all' ? (r: { categoryId?: unknown }) => r.categoryId === category : undefined;
    const hits = ms!.search(q, { prefix: true, fuzzy: 0.2, boost: { name: 3 }, combineWith: 'AND', ...(filter ? { filter: filter as (r: unknown) => boolean } : {}) });
    (self as unknown as Worker).postMessage({ id, ids: hits.slice(0, 24).map((h) => String(h.id)) });
  } catch { (self as unknown as Worker).postMessage({ id, ids: [], error: true }); }
};
