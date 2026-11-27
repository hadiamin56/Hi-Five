import { Content, splitContent } from '@hifive/contracts';
import { defaultContent } from '@hifive/contracts/defaults';
import { MemoryBlobs, MemoryStore, fakeClock, seqIds } from '@hifive/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, PATHS, ValidationFailure, processOutbox, publish, restore, type Ctx, type SiteState } from '../src';

let store: MemoryStore, blobs: MemoryBlobs, clock: ReturnType<typeof fakeClock>, ctx: Ctx;
async function seed() {
  const { draft, products } = splitContent(defaultContent);
  await store.set(PATHS.draft, { version: 1, content: draft, updatedAt: 'x', updatedBy: 'seed' });
  for (const p of products) await store.set(PATHS.product(p.id), { ...p, rev: 1 });
}
beforeEach(async () => { store = new MemoryStore(); blobs = new MemoryBlobs(); clock = fakeClock(); ctx = { store, blobs, now: clock.now, uid: seqIds() }; await seed(); });

describe('publish', () => {
  it('activates a snapshot atomically with revision, audit and outbox event', async () => {
    const r = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000001', actor: 'u1' });
    expect(r).toMatchObject({ version: 1, reused: false });
    const state = (await store.get(PATHS.state)) as unknown as SiteState;
    expect(state.activeVersion).toBe(1);
    expect(await store.get(PATHS.revision(1))).toMatchObject({ kind: 'publish', author: 'u1' });
    expect(await store.get(PATHS.outbox('snapshot-1'))).toMatchObject({ status: 'pending', type: 'snapshot.published' });
    expect(Content.safeParse(JSON.parse(blobs.objects.get(r.key)!)).success).toBe(true);
  });
  it('is idempotent: same key returns same result without a second version or blob write', async () => {
    const a = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000001', actor: 'u1' });
    const puts = blobs.puts;
    const b = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000001', actor: 'u1' });
    expect(b).toMatchObject({ version: a.version, reused: true }); expect(blobs.puts).toBe(puts);
  });
  it('does not create a new version when content is unchanged', async () => {
    await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000001', actor: 'u1' });
    const again = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000002', actor: 'u1' });
    expect(again).toMatchObject({ version: 1, reused: true });
  });
  it('rejects stale drafts (conflict) and invalid content, leaving state untouched', async () => {
    await expect(publish(ctx, { draftVersion: 0, idempotencyKey: 'key-00000003', actor: 'u' })).rejects.toBeInstanceOf(ConflictError);
    const d = (await store.get(PATHS.draft))!; (d.content as { site: { whatsapp: string } }).site.whatsapp = 'not-a-number'; await store.set(PATHS.draft, d);
    await expect(publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000004', actor: 'u' })).rejects.toBeInstanceOf(ValidationFailure);
    expect(await store.get(PATHS.state)).toBeNull();
  });
  it('loses a publish race cleanly (txn conflict) and retries to a consistent version', async () => {
    store.failNextCommit = 1;
    const r = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000005', actor: 'u' });
    expect(r.version).toBe(1);
  });
  it('excludes hidden and archived products from the public snapshot', async () => {
    await store.update(PATHS.product('plum'), { status: 'hidden' }); await store.update(PATHS.product('kiwi'), { status: 'archived' });
    const r = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000006', actor: 'u' });
    const ids = (JSON.parse(blobs.objects.get(r.key)!) as Content).products.map((p) => p.id);
    expect(ids).not.toContain('plum'); expect(ids).not.toContain('kiwi'); expect(ids).toContain('apple-gala');
  });
  it('restore re-activates an old immutable snapshot as a new version', async () => {
    const v1 = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000007', actor: 'u' });
    await store.update(PATHS.product('plum'), { name: 'Plum Changed' });
    const v2 = await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000008', actor: 'u' });
    expect(v2.version).toBe(2);
    const r = await restore(ctx, { version: 1, actor: 'u', idempotencyKey: 'key-00000009' });
    expect(r).toMatchObject({ version: 3, hash: v1.hash });
    expect(((await store.get(PATHS.state)) as unknown as SiteState).activeKey).toBe(v1.key);
  });
});

describe('outbox', () => {
  const okHandlers = (calls: string[]) => ({ 'snapshot.published': async (e: { payload: Record<string, unknown> }) => { calls.push(String(e.payload.version)); } });
  it('delivers once, marks done, and does not redeliver', async () => {
    await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000010', actor: 'u' });
    const calls: string[] = [];
    expect(await processOutbox(ctx, okHandlers(calls))).toMatchObject({ done: 1 });
    expect(await processOutbox(ctx, okHandlers(calls))).toMatchObject({ done: 0 });
    expect(calls).toEqual(['1']);
  });
  it('retries with exponential backoff then goes dead after max attempts, recoverable', async () => {
    await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000011', actor: 'u' });
    const boom = { 'snapshot.published': async () => { throw new Error('webhook 500'); } };
    expect(await processOutbox(ctx, boom)).toMatchObject({ retried: 1 });
    expect(await processOutbox(ctx, boom)).toMatchObject({ retried: 0 }); // not due yet
    for (let i = 0; i < 5; i++) { clock.advance(31 * 60_000); await processOutbox(ctx, boom); }
    const ev = await store.get(PATHS.outbox('snapshot-1'));
    expect(ev).toMatchObject({ status: 'dead', lastError: 'webhook 500' });
  });
  it('respects leases so two workers do not double-process', async () => {
    await publish(ctx, { draftVersion: 1, idempotencyKey: 'key-00000012', actor: 'u' });
    await store.update(PATHS.outbox('snapshot-1'), { status: 'processing', leaseUntil: new Date(clock.now().getTime() + 60_000).toISOString() });
    const calls: string[] = []; const r = await processOutbox(ctx, okHandlers(calls));
    expect(r.skipped).toBe(1); expect(calls).toEqual([]);
  });
});
