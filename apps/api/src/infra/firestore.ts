import { SCOPES, accessToken, type ServiceAccount } from '@hifive/auth';
import type { Doc, Op, QuerySpec, Row, Store, Tx } from '@hifive/publishing';

type V = Record<string, unknown>;
export const enc = (v: unknown): V => {
  if (v === null) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  switch (typeof v) {
    case 'boolean': return { booleanValue: v };
    case 'number': return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    case 'string': return { stringValue: v };
    case 'object': return Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: fields(v as Doc) } };
    default: throw new Error(`Unsupported Firestore value: ${typeof v}`);
  }
};
const fields = (d: Doc): Record<string, V> => Object.fromEntries(Object.entries(d).filter(([, x]) => x !== undefined).map(([k, x]) => [k, enc(x)]));
export const dec = (v: V): unknown => {
  if ('nullValue' in v) return null; if ('booleanValue' in v) return v.booleanValue; if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue; if ('stringValue' in v) return v.stringValue; if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (((v.arrayValue as V).values as V[] | undefined) ?? []).map(dec);
  if ('mapValue' in v) return decFields(((v.mapValue as V).fields as Record<string, V> | undefined) ?? {});
  return null;
};
const decFields = (f: Record<string, V>): Doc => Object.fromEntries(Object.entries(f).map(([k, x]) => [k, dec(x)]));
const OPS: Record<Op, string> = { '==': 'EQUAL', '<': 'LESS_THAN', '<=': 'LESS_THAN_OR_EQUAL', '>': 'GREATER_THAN', '>=': 'GREATER_THAN_OR_EQUAL', in: 'IN' };
const fp = (k: string) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : `\`${k.replace(/`/g, '\\`')}\``);

export class FirestoreError extends Error { constructor(public status: number, m: string) { super(m); } }

export class FirestoreStore implements Store {
  private base: string; private db: string;
  constructor(private o: { projectId: string; sa?: ServiceAccount; emulatorHost?: string; fetchFn?: typeof fetch }) {
    this.base = o.emulatorHost ? `http://${o.emulatorHost}/v1` : 'https://firestore.googleapis.com/v1';
    this.db = `projects/${o.projectId}/databases/(default)/documents`;
  }
  private async call(method: string, url: string, body?: unknown, tries = 3): Promise<Response> {
    const f = this.o.fetchFn ?? fetch; const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (!this.o.emulatorHost) { if (!this.o.sa) throw new Error('Firestore service account missing'); headers.authorization = `Bearer ${await accessToken(this.o.sa, SCOPES.firestore, f)}`; } else headers.authorization = 'Bearer owner';
    for (let i = 0; ; i++) {
      try {
        const res = await f(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000) });
        if ((res.status === 429 || res.status >= 500) && i < tries - 1) { await new Promise((r) => setTimeout(r, 150 * 2 ** i + Math.random() * 100)); continue; }
        return res;
      } catch (e) { if (i >= tries - 1) throw e; await new Promise((r) => setTimeout(r, 150 * 2 ** i)); }
    }
  }
  private name = (path: string) => `${this.db}/${path}`;
  private async fail(res: Response): Promise<never> { throw new FirestoreError(res.status, `Firestore ${res.status}: ${(await res.text()).slice(0, 200)}`); }

  async get(path: string, tx?: string): Promise<Doc | null> {
    const res = await this.call('GET', `${this.base}/${this.name(path)}${tx ? `?transaction=${encodeURIComponent(tx)}` : ''}`);
    if (res.status === 404) return null; if (!res.ok) return this.fail(res);
    return decFields(((await res.json()) as { fields?: Record<string, V> }).fields ?? {});
  }
  async set(path: string, data: Doc) { const res = await this.call('PATCH', `${this.base}/${this.name(path)}`, { fields: fields(data) }); if (!res.ok) await this.fail(res); }
  async update(path: string, patch: Doc) {
    const mask = Object.keys(patch).filter((k) => patch[k] !== undefined).map((k) => `updateMask.fieldPaths=${encodeURIComponent(fp(k))}`).join('&');
    const res = await this.call('PATCH', `${this.base}/${this.name(path)}?${mask}&currentDocument.exists=true`, { fields: fields(patch) });
    if (!res.ok) await this.fail(res);
  }
  async delete(path: string) { const res = await this.call('DELETE', `${this.base}/${this.name(path)}`); if (!res.ok && res.status !== 404) await this.fail(res); }

  async query(collection: string, q: QuerySpec = {}, tx?: string): Promise<Row[]> {
    const filters = (q.where ?? []).map(([f, op, v]) => ({ fieldFilter: { field: { fieldPath: fp(f) }, op: OPS[op], value: op === 'in' ? { arrayValue: { values: (v as unknown[]).map(enc) } } : enc(v) } }));
    const sq: Record<string, unknown> = { from: [{ collectionId: collection }] };
    if (filters.length) sq.where = filters.length === 1 ? filters[0] : { compositeFilter: { op: 'AND', filters } };
    if (q.orderBy?.length) sq.orderBy = q.orderBy.map(([f, d]) => ({ field: { fieldPath: fp(f) }, direction: d === 'asc' ? 'ASCENDING' : 'DESCENDING' }));
    if (q.limit) sq.limit = q.limit;
    if (q.startAfter) sq.startAt = { values: q.startAfter.map(enc), before: false };
    const res = await this.call('POST', `${this.base}/${this.db}:runQuery`, { structuredQuery: sq, ...(tx ? { transaction: tx } : {}) });
    if (!res.ok) return this.fail(res);
    return ((await res.json()) as { document?: { name: string; fields?: Record<string, V> } }[]).filter((r) => r.document).map((r) => ({ id: r.document!.name.split('/').pop()!, data: decFields(r.document!.fields ?? {}) }));
  }

  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const b = await this.call('POST', `${this.base}/${this.db}:beginTransaction`, { options: { readWrite: {} } }); if (!b.ok) return this.fail(b);
      const id = ((await b.json()) as { transaction: string }).transaction;
      const writes: unknown[] = [];
      const tx: Tx = {
        get: (p) => this.get(p, id), query: (c, q) => this.query(c, q, id),
        set: (p, d) => { writes.push({ update: { name: this.name(p), fields: fields(d) } }); },
        update: (p, d) => { writes.push({ update: { name: this.name(p), fields: fields(d) }, updateMask: { fieldPaths: Object.keys(d).filter((k) => d[k] !== undefined).map(fp) }, currentDocument: { exists: true } }); },
        delete: (p) => { writes.push({ delete: this.name(p) }); },
      };
      let result: T;
      try { result = await fn(tx); } catch (e) { await this.call('POST', `${this.base}/${this.db}:rollback`, { transaction: id }, 1).catch(() => {}); throw e; }
      const c = await this.call('POST', `${this.base}/${this.db}:commit`, { writes, transaction: id });
      if (c.ok) return result;
      if (c.status === 409 || c.status === 400 && (await c.clone().text()).includes('ABORTED')) { await new Promise((r) => setTimeout(r, 80 * 2 ** attempt)); continue; }
      return this.fail(c);
    }
    throw new FirestoreError(409, 'Transaction aborted after retries');
  }
}
