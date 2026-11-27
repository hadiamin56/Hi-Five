import type { Ctx } from './snapshot';
import { PATHS } from './snapshot';
import type { Doc } from './store';

export interface OutboxEvent { id: string; type: string; payload: Record<string, unknown>; attempts: number }
export type Handler = (e: OutboxEvent) => Promise<void>;
export const MAX_ATTEMPTS = 6;
export const backoffMs = (attempt: number) => Math.min(30_000 * 2 ** (attempt - 1), 30 * 60_000);
const LEASE_MS = 90_000;

/**
 * Drain due outbox events with at-least-once delivery. Handlers MUST be idempotent.
 * Each event is claimed in a transaction (lease) so concurrent cron/waitUntil runs never double-process;
 * failures back off exponentially and become `dead` (visible in admin) after MAX_ATTEMPTS.
 */
export async function processOutbox(ctx: Ctx, handlers: Record<string, Handler>, limit = 10) {
  const nowIso = ctx.now().toISOString();
  const due = await ctx.store.query('outbox', { where: [['status', 'in', ['pending', 'processing']], ['nextAttemptAt', '<=', nowIso]], orderBy: [['nextAttemptAt', 'asc']], limit });
  const out = { done: 0, retried: 0, dead: 0, skipped: 0 };
  for (const row of due) {
    const path = PATHS.outbox(row.id);
    const claimed = await ctx.store.transaction(async (tx) => {
      const cur = await tx.get(path);
      if (!cur || cur.status === 'done' || cur.status === 'dead') return null;
      if (cur.status === 'processing' && String(cur.leaseUntil ?? '') > nowIso) return null;
      const attempts = (cur.attempts as number) + 1;
      tx.update(path, { status: 'processing', attempts, leaseUntil: new Date(ctx.now().getTime() + LEASE_MS).toISOString() });
      return { ...cur, attempts } as Doc & { attempts: number };
    });
    if (!claimed) { out.skipped++; continue; }
    const handler = handlers[claimed.type as string];
    try {
      if (!handler) throw new Error(`No handler for ${String(claimed.type)}`);
      await handler({ id: row.id, type: claimed.type as string, payload: claimed.payload as Record<string, unknown>, attempts: claimed.attempts });
      await ctx.store.update(path, { status: 'done', doneAt: ctx.now().toISOString(), lastError: null });
      out.done++;
    } catch (err) {
      const msg = (err instanceof Error ? err.message : String(err)).slice(0, 300);
      if (claimed.attempts >= MAX_ATTEMPTS) { await ctx.store.update(path, { status: 'dead', lastError: msg }); out.dead++; }
      else { await ctx.store.update(path, { status: 'pending', lastError: msg, nextAttemptAt: new Date(ctx.now().getTime() + backoffMs(claimed.attempts)).toISOString() }); out.retried++; }
    }
  }
  return out;
}

/** Re-queue a dead event (manual recovery from the admin "Publishing" screen). */
export async function requeue(ctx: Ctx, id: string) {
  await ctx.store.update(PATHS.outbox(id), { status: 'pending', attempts: 0, nextAttemptAt: ctx.now().toISOString(), lastError: null });
}
