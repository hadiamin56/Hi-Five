import type { Actor, Deps } from '../types';
import { b64, need } from './guard';
export async function listAudit(d: Deps, a: Actor, q: { cursor?: string; limit?: number }) {
  need(a, 'audit:read'); const limit = Math.min(q.limit ?? 50, 100);
  const rows = await d.store.query('audit', { orderBy: [['at', 'desc']], limit: limit + 1, startAfter: q.cursor ? b64.dec<unknown[]>(q.cursor) ?? undefined : undefined });
  const items = rows.slice(0, limit).map((r) => ({ id: r.id, ...r.data })); const last = items.at(-1) as { at?: string } | undefined;
  return { items, nextCursor: rows.length > limit && last?.at ? b64.enc([last.at]) : null };
}
