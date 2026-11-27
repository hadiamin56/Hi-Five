/** Minimal document-store port. Firestore REST implements it in prod; MemoryStore in tests. */
export type Doc = Record<string, unknown>;
export type Op = '==' | '<' | '<=' | '>' | '>=' | 'in';
export interface QuerySpec {
  where?: [field: string, op: Op, value: unknown][];
  orderBy?: [field: string, dir: 'asc' | 'desc'][];
  limit?: number;
  /** values for each orderBy field, exclusive cursor */
  startAfter?: unknown[];
}
export interface Row { id: string; data: Doc }
export interface Reader {
  get(path: string): Promise<Doc | null>;
  query(collection: string, q?: QuerySpec): Promise<Row[]>;
}
export interface Tx extends Reader {
  set(path: string, data: Doc): void;
  update(path: string, patch: Doc): void;
  delete(path: string): void;
}
export interface Store extends Reader {
  set(path: string, data: Doc): Promise<void>;
  update(path: string, patch: Doc): Promise<void>;
  delete(path: string): Promise<void>;
  /** Optimistic transaction: fn may re-run on contention (bounded retries). */
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}
export interface Blobs { put(key: string, body: string | Uint8Array, contentType: string): Promise<void>; get(key: string): Promise<string | null>; }
