import { Content, DraftContent, Product, composeContent, toPublic, type SnapshotManifest } from '@hifive/contracts';
import type { Blobs, Doc, Store } from './store';

export const PATHS = {
  draft: 'content/draft', state: 'site/state', product: (id: string) => `products/${id}`,
  revision: (v: number) => `revisions/${String(v).padStart(8, '0')}`, outbox: (id: string) => `outbox/${id}`,
  idem: (k: string) => `idempotency/${k}`, audit: (id: string) => `audit/${id}`,
} as const;

export interface SiteState { activeVersion: number; activeKey: string; activeHash: string; publishedAt: string; publishedBy: string; previousVersion: number | null; }
export interface DraftDoc { version: number; content: DraftContent; updatedAt: string; updatedBy: string }

export class ConflictError extends Error { constructor(m = 'Draft changed since you loaded it') { super(m); } }
export class ValidationFailure extends Error { constructor(public issues: { path: string; message: string }[]) { super('Content failed validation'); } }

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Deterministic JSON (sorted keys) so identical content always hashes identically. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map((x) => stableStringify(x === undefined ? null : x)).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

export interface Ctx { store: Store; blobs: Blobs; now: () => Date; uid: () => string }

/** Compose + validate the full publishable content from the draft doc and product collection. */
export async function loadFullDraft(store: Pick<Store, 'get' | 'query'>) {
  const d = (await store.get(PATHS.draft)) as DraftDoc | null;
  if (!d) throw new Error('No draft exists. Seed the draft first.');
  const rows = await store.query('products', { orderBy: [['order', 'asc']] });
  const products = rows.map((r) => r.data as unknown as Product).filter((p) => p.status !== 'archived');
  return { draft: d, full: composeContent(d.content, products) };
}

export function validateFull(c: unknown) {
  const r = Content.safeParse(c);
  if (!r.success) throw new ValidationFailure(r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  return r.data;
}

export interface PublishResult { version: number; hash: string; key: string; reused: boolean }

/**
 * Atomic, idempotent publish.
 * 1. replay stored result for the same idempotency key;
 * 2. snapshot body goes to R2 under a content-addressed immutable key (safe even if the txn loses a race);
 * 3. ONE transaction flips the active pointer, writes revision + audit + outbox event together
 *    (transactional outbox: no state change without its event, no event without the state change).
 */
export async function publish(ctx: Ctx, args: { draftVersion: number; idempotencyKey: string; actor: string; note?: string }): Promise<PublishResult> {
  const prior = await ctx.store.get(PATHS.idem(args.idempotencyKey));
  if (prior) return { ...(prior.result as Omit<PublishResult, 'reused'>), reused: true };

  const { draft, full } = await loadFullDraft(ctx.store);
  if (draft.version !== args.draftVersion) throw new ConflictError();
  const content = validateFull(full);
  const body = stableStringify(toPublic(content));
  const hash = await sha256Hex(body);

  const state = (await ctx.store.get(PATHS.state)) as SiteState | null;
  if (state && state.activeHash === hash) {
    const res = { version: state.activeVersion, hash, key: state.activeKey };
    await ctx.store.set(PATHS.idem(args.idempotencyKey), { result: res, at: ctx.now().toISOString() });
    return { ...res, reused: true };
  }
  const key = `snapshots/${hash}.json`;
  await ctx.blobs.put(key, body, 'application/json');

  return ctx.store.transaction(async (tx) => {
    const d2 = (await tx.get(PATHS.draft)) as DraftDoc | null;
    if (!d2 || d2.version !== args.draftVersion) throw new ConflictError();
    const s = (await tx.get(PATHS.state)) as SiteState | null;
    const version = (s?.activeVersion ?? 0) + 1;
    const at = ctx.now().toISOString();
    const res = { version, hash, key };
    const next: SiteState = { activeVersion: version, activeKey: key, activeHash: hash, publishedAt: at, publishedBy: args.actor, previousVersion: s?.activeVersion ?? null };
    tx.set(PATHS.state, next as unknown as Doc);
    tx.set(PATHS.revision(version), { version, key, hash, kind: 'publish', at, author: args.actor, note: args.note ?? '' });
    tx.set(PATHS.outbox(`snapshot-${version}`), { type: 'snapshot.published', payload: { version, key, hash }, status: 'pending', attempts: 0, nextAttemptAt: at, createdAt: at, lastError: null });
    tx.set(PATHS.audit(ctx.uid()), { at, actor: args.actor, action: 'content.publish', target: `v${version}`, meta: { hash } });
    tx.set(PATHS.idem(args.idempotencyKey), { result: res, at });
    return { ...res, reused: false };
  });
}

/** Rollback = re-activate an older immutable snapshot as a NEW version (history stays linear and auditable). */
export async function restore(ctx: Ctx, args: { version: number; actor: string; idempotencyKey: string }): Promise<PublishResult> {
  const prior = await ctx.store.get(PATHS.idem(args.idempotencyKey));
  if (prior) return { ...(prior.result as Omit<PublishResult, 'reused'>), reused: true };
  const rev = await ctx.store.get(PATHS.revision(args.version));
  if (!rev) throw new Error('Unknown version');
  const raw = await ctx.blobs.get(rev.key as string);
  if (!raw) throw new Error('Snapshot object missing');
  validateFull(JSON.parse(raw));
  return ctx.store.transaction(async (tx) => {
    const s = (await tx.get(PATHS.state)) as SiteState | null;
    const version = (s?.activeVersion ?? 0) + 1; const at = ctx.now().toISOString();
    const res = { version, hash: rev.hash as string, key: rev.key as string };
    tx.set(PATHS.state, { activeVersion: version, activeKey: res.key, activeHash: res.hash, publishedAt: at, publishedBy: args.actor, previousVersion: s?.activeVersion ?? null } as unknown as Doc);
    tx.set(PATHS.revision(version), { version, key: res.key, hash: res.hash, kind: 'restore', restoredFrom: args.version, at, author: args.actor, note: `Restored v${args.version}` });
    tx.set(PATHS.outbox(`snapshot-${version}`), { type: 'snapshot.published', payload: { version, key: res.key, hash: res.hash }, status: 'pending', attempts: 0, nextAttemptAt: at, createdAt: at, lastError: null });
    tx.set(PATHS.audit(ctx.uid()), { at, actor: args.actor, action: 'content.restore', target: `v${version}`, meta: { from: args.version } });
    tx.set(PATHS.idem(args.idempotencyKey), { result: res, at });
    return { ...res, reused: false };
  });
}

/** Load a snapshot back into the draft (for editing a previous version). Products are re-created from the snapshot. */
export async function loadSnapshotIntoDraft(ctx: Ctx, args: { version: number; actor: string }) {
  const rev = await ctx.store.get(PATHS.revision(args.version));
  const raw = rev && (await ctx.blobs.get(rev.key as string));
  if (!raw) throw new Error('Snapshot not found');
  const c = validateFull(JSON.parse(raw)); const { products, ...rest } = c;
  const cur = (await ctx.store.get(PATHS.draft)) as DraftDoc | null; const at = ctx.now().toISOString();
  await ctx.store.set(PATHS.draft, { version: (cur?.version ?? 0) + 1, content: rest, updatedAt: at, updatedBy: args.actor } as unknown as Doc);
  for (const p of products) await ctx.store.set(PATHS.product(p.id), { ...p, rev: 1, updatedAt: at } as unknown as Doc);
  return products.length;
}

export const manifestOf = (s: SiteState): SnapshotManifest => ({ version: s.activeVersion, contentHash: s.activeHash, publishedAt: s.publishedAt, publishedBy: s.publishedBy });
