/** Lazy Web Worker client. The index (versioned URL) is fetched once, then all queries stay local. */
let worker: Worker | undefined; let seq = 0;
const pending = new Map<number, (ids: string[]) => void>();

export function searchProducts(url: string, q: string, category?: string): Promise<string[]> {
  if (!worker) {
    worker = new Worker(new URL('../workers/search.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; ids: string[] }>) => { pending.get(e.data.id)?.(e.data.ids); pending.delete(e.data.id); };
  }
  const id = ++seq;
  return new Promise((res) => { pending.set(id, res); worker!.postMessage({ id, url, q, category }); });
}
