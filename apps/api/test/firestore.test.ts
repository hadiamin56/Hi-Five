import { describe, expect, it } from 'vitest';
import { FirestoreStore, dec, enc } from '../src/infra/firestore';

type Call = { method: string; url: string; body?: any };
function fake(handler: (c: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => { const c = { method: init.method ?? 'GET', url, body: init.body ? JSON.parse(String(init.body)) : undefined }; calls.push(c); return handler(c); }) as unknown as typeof fetch;
  return { calls, store: new FirestoreStore({ projectId: 'p', emulatorHost: 'localhost:8080', fetchFn }) };
}
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });

describe('value codec', () => {
  it('round-trips nested documents, ints vs doubles, null and dates', () => {
    const doc = { s: 'x', i: 3, f: 1.5, b: true, n: null, a: [1, 'two', { k: false }], m: { deep: { v: 7 } } };
    expect(dec(enc(doc))).toEqual(doc);
    expect(enc(5)).toEqual({ integerValue: '5' }); expect(enc(5.5)).toEqual({ doubleValue: 5.5 });
    expect(enc(new Date('2026-01-01T00:00:00Z'))).toEqual({ timestampValue: '2026-01-01T00:00:00.000Z' });
    expect(() => enc(undefined)).toThrow();
  });
});
describe('FirestoreStore', () => {
  it('get returns null on 404 and decodes fields', async () => {
    const { store } = fake((c) => (c.url.endsWith('/nope') ? json({}, 404) : json({ fields: { a: { stringValue: 'b' } } })));
    expect(await store.get('c/nope')).toBeNull(); expect(await store.get('c/yes')).toEqual({ a: 'b' });
  });
  it('update sends an updateMask and requires the doc to exist', async () => {
    const { store, calls } = fake(() => json({}));
    await store.update('c/d', { a: 1, skip: undefined });
    expect(calls[0]!.url).toContain('updateMask.fieldPaths=a'); expect(calls[0]!.url).not.toContain('skip'); expect(calls[0]!.url).toContain('currentDocument.exists=true');
  });
  it('builds structured queries: AND filters, IN, ordering, cursor, limit', async () => {
    const { store, calls } = fake(() => json([{ readTime: 'x' }, { document: { name: 'projects/p/databases/(default)/documents/products/kiwi', fields: { id: { stringValue: 'kiwi' } } } }]));
    const rows = await store.query('products', { where: [['status', '==', 'active'], ['k', 'in', ['a', 'b']]], orderBy: [['order', 'desc'], ['id', 'asc']], limit: 5, startAfter: [3, 'kiwi'] });
    expect(rows).toEqual([{ id: 'kiwi', data: { id: 'kiwi' } }]);
    const sq = calls[0]!.body.structuredQuery;
    expect(sq.where.compositeFilter.filters).toHaveLength(2); expect(sq.where.compositeFilter.filters[1].fieldFilter.op).toBe('IN');
    expect(sq.orderBy[0].direction).toBe('DESCENDING'); expect(sq.startAt).toEqual({ values: [{ integerValue: '3' }, { stringValue: 'kiwi' }], before: false }); expect(sq.limit).toBe(5);
  });
  it('transactions: begin → transactional reads → single commit carrying the txn id', async () => {
    const { store, calls } = fake((c) => c.url.endsWith(':beginTransaction') ? json({ transaction: 'TX1' }) : c.url.endsWith(':commit') ? json({}) : json({ fields: { v: { integerValue: '1' } } }));
    await store.transaction(async (tx) => { const d = await tx.get('a/b'); tx.set('a/b', { v: (d!.v as number) + 1 }); tx.delete('a/c'); });
    expect(calls[1]!.url).toContain('transaction=TX1');
    const commit = calls.find((c) => c.url.endsWith(':commit'))!; expect(commit.body.transaction).toBe('TX1'); expect(commit.body.writes).toHaveLength(2);
  });
  it('retries the whole transaction when commit is aborted by contention, and rolls back on errors', async () => {
    let commits = 0; const { store, calls } = fake((c) => c.url.endsWith(':beginTransaction') ? json({ transaction: 'T' }) : c.url.endsWith(':commit') ? (++commits < 3 ? json({ error: { status: 'ABORTED' } }, 409) : json({})) : json({}));
    let runs = 0; await store.transaction(async (tx) => { runs++; tx.set('a/b', { x: 1 }); }); expect(runs).toBe(3);
    await expect(store.transaction(async () => { throw new Error('domain'); })).rejects.toThrow('domain'); expect(calls.some((c) => c.url.endsWith(':rollback'))).toBe(true);
  });
  it('retries transient 5xx with backoff and surfaces persistent failures without leaking bodies upstream', async () => {
    let n = 0; const { store } = fake(() => (++n < 3 ? json({}, 503) : json({ fields: {} }))); expect(await store.get('a/b')).toEqual({}); expect(n).toBe(3);
    const bad = fake(() => json({ error: 'x' }, 403)); await expect(bad.store.get('a/b')).rejects.toMatchObject({ status: 403 });
  });
});
