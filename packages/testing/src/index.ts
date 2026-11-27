import type { Blobs, Doc, QuerySpec, Row, Store, Tx } from '../../publishing/src/store';

const clone = <T,>(v: T): T => structuredClone(v);
const cmp = (a: unknown, b: unknown) => (a === b ? 0 : (a as number) < (b as number) ? -1 : 1);
const field = (d: Doc, f: string) => f.split('.').reduce<unknown>((o, k) => (o as Doc | undefined)?.[k], d);

/** In-memory Store with real transaction semantics (optimistic version check) for deterministic tests. */
export class MemoryStore implements Store {
  docs = new Map<string, { data: Doc; v: number }>();
  failNextCommit = 0;
  async get(path: string) { const d = this.docs.get(path); return d ? clone(d.data) : null; }
  async set(path: string, data: Doc) { const c = this.docs.get(path); this.docs.set(path, { data: clone(data), v: (c?.v ?? 0) + 1 }); }
  async update(path: string, patch: Doc) { const c = this.docs.get(path); if (!c) throw new Error(`NOT_FOUND ${path}`); this.docs.set(path, { data: { ...c.data, ...clone(patch) }, v: c.v + 1 }); }
  async delete(path: string) { this.docs.delete(path); }
  async query(collection: string, q: QuerySpec = {}): Promise<Row[]> {
    let rows = [...this.docs.entries()].filter(([p]) => p.startsWith(collection + '/') && !p.slice(collection.length + 1).includes('/')).map(([p, d]) => ({ id: p.slice(collection.length + 1), data: clone(d.data) }));
    for (const [f, op, val] of q.where ?? []) rows = rows.filter((r) => { const v = field(r.data, f); switch (op) { case '==': return v === val; case '<': return cmp(v, val) < 0; case '<=': return cmp(v, val) <= 0; case '>': return cmp(v, val) > 0; case '>=': return cmp(v, val) >= 0; case 'in': return (val as unknown[]).includes(v); } });
    const ob = q.orderBy ?? [];
    if (ob.length) rows.sort((a, b) => { for (const [f, dir] of ob) { const c = cmp(field(a.data, f), field(b.data, f)); if (c) return dir === 'asc' ? c : -c; } return 0; });
    if (q.startAfter) { const sa = q.startAfter; const i = rows.findIndex((r) => { for (let k = 0; k < ob.length; k++) { const [f, dir] = ob[k]!; const c = cmp(field(r.data, f), sa[k]); if (c) return dir === 'asc' ? c > 0 : c < 0; } return false; }); rows = i < 0 ? [] : rows.slice(i); }
    return q.limit ? rows.slice(0, q.limit) : rows;
  }
  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const seen = new Map<string, number>(); const writes: (() => void)[] = [];
      const track = (p: string) => { if (!seen.has(p)) seen.set(p, this.docs.get(p)?.v ?? 0); };
      const tx: Tx = {
        get: async (p) => { track(p); return this.get(p); }, query: (c, q) => this.query(c, q),
        set: (p, d) => { writes.push(() => { void this.set(p, d); }); }, update: (p, d) => { writes.push(() => { void this.update(p, d); }); }, delete: (p) => { writes.push(() => { this.docs.delete(p); }); },
      };
      const result = await fn(tx);
      const stale = [...seen].some(([p, v]) => (this.docs.get(p)?.v ?? 0) !== v) || this.failNextCommit-- > 0;
      if (stale) continue;
      writes.forEach((w) => w()); return result;
    }
    throw new Error('Transaction aborted after retries');
  }
}

export class MemoryBlobs implements Blobs {
  objects = new Map<string, string>(); puts = 0;
  async put(key: string, body: string | Uint8Array) { this.puts++; this.objects.set(key, typeof body === 'string' ? body : new TextDecoder().decode(body)); }
  async get(key: string) { return this.objects.get(key) ?? null; }
}

export const fakeClock = (start = '2026-01-01T00:00:00.000Z') => { let t = new Date(start).getTime(); return { now: () => new Date(t), advance: (ms: number) => { t += ms; } }; };
export const seqIds = () => { let n = 0; return () => `id${String(++n).padStart(6, '0')}`; };
