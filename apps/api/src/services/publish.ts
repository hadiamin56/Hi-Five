import { ConflictError, PATHS, ValidationFailure, loadSnapshotIntoDraft, manifestOf, processOutbox, publish, restore, requeue, type Ctx, type SiteState } from '@hifive/publishing';
import { HttpError } from '../errors';
import { handlers } from '../outbox-handlers';
import type { Actor, Deps } from '../types';
import { audit, need } from './guard';

export const ctxOf = (d: Deps): Ctx => ({ store: d.store, blobs: d.snapshots, now: d.now, uid: d.uid });
const map = (e: unknown): never => {
  if (e instanceof ConflictError) throw new HttpError('conflict', e.message);
  if (e instanceof ValidationFailure) throw new HttpError('validation_failed', 'Content cannot be published until these are fixed', e.issues);
  throw e;
};

export async function publishDraft(d: Deps, a: Actor, body: { draftVersion: number; idempotencyKey: string }, defer: (p: Promise<unknown>) => void) {
  need(a, 'content:publish');
  const r = await publish(ctxOf(d), { ...body, actor: a.email }).catch(map);
  if (!r.reused) defer(drain(d));
  return r;
}
export async function restoreVersion(d: Deps, a: Actor, version: number, idempotencyKey: string, defer: (p: Promise<unknown>) => void) {
  need(a, 'content:restore');
  const r = await restore(ctxOf(d), { version, actor: a.email, idempotencyKey }).catch((e) => { if (e instanceof Error && /Unknown version|missing/.test(e.message)) throw new HttpError('not_found', e.message); return map(e); });
  defer(drain(d)); return r;
}
export async function loadVersionIntoDraft(d: Deps, a: Actor, version: number) {
  need(a, 'content:write');
  const n = await loadSnapshotIntoDraft(ctxOf(d), { version, actor: a.email }).catch(() => { throw new HttpError('not_found', 'Snapshot not found'); });
  await audit(d, a, 'draft.load-version', `v${version}`); return { products: n };
}
export const drain = (d: Deps) => processOutbox(ctxOf(d), handlers(d)).catch(() => undefined);

export async function listRevisions(d: Deps, a: Actor) {
  need(a, 'content:write');
  const rows = await d.store.query('revisions', { orderBy: [['version', 'desc']], limit: 50 });
  const state = (await d.store.get(PATHS.state)) as SiteState | null;
  return { active: state?.activeVersion ?? null, items: rows.map((r) => r.data) };
}
export async function publishingStatus(d: Deps, a: Actor) {
  need(a, 'content:write');
  const state = (await d.store.get(PATHS.state)) as SiteState | null;
  const pending = await d.store.query('outbox', { where: [['status', 'in', ['pending', 'processing', 'dead']]], limit: 20 });
  return { state: state && manifestOf(state), events: pending.map((r) => ({ id: r.id, type: r.data.type, status: r.data.status, attempts: r.data.attempts, lastError: r.data.lastError })) };
}
export async function requeueEvent(d: Deps, a: Actor, id: string, defer: (p: Promise<unknown>) => void) {
  need(a, 'content:publish'); await requeue(ctxOf(d), id); await audit(d, a, 'outbox.requeue', id); defer(drain(d)); return { ok: true };
}
