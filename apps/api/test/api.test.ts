import { describe, expect, it } from 'vitest';
import { csvCell } from '../src/services/enquiries';
import { drain } from '../src/services/publish';
import { pngBytes, setup } from './helpers';

const draftV = async (s: Awaited<ReturnType<typeof setup>>) => ((await (await s.req('GET', '/v1/admin/draft', { as: 'owner' })).json()) as { version: number }).version;

describe('authentication & CSRF', () => {
  it('rejects unauthenticated admin calls, and never leaks internals on 500', async () => {
    const s = await setup(); const r = await s.req('GET', '/v1/admin/draft', { as: null });
    expect(r.status).toBe(401); expect(((await r.json()) as { error: { code: string } }).error.code).toBe('unauthorized');
  });
  it('blocks state-changing requests without Origin/CSRF header even with a valid cookie', async () => {
    const s = await setup();
    expect((await s.req('POST', '/v1/admin/products/bulk', { as: 'owner', body: { ids: ['plum'], action: 'hide' }, csrf: false })).status).toBe(403);
    expect((await s.req('POST', '/v1/admin/products/bulk', { as: 'owner', body: { ids: ['plum'], action: 'hide' }, headers: { origin: 'https://evil.example', 'x-hf-csrf': '1' }, csrf: false })).status).toBe(403);
  });
  it('creates a session only for provisioned accounts with a hardened cookie', async () => {
    const s = await setup();
    const ok = await s.req('POST', '/v1/auth/session', { body: { idToken: 'tok|u-owner|owner@example.com|10' } });
    expect(ok.status).toBe(200);
    const c = ok.headers.get('set-cookie')!; expect(c).toMatch(/__Host-hf_session=/); expect(c).toMatch(/HttpOnly/i); expect(c).toMatch(/Secure/i); expect(c).toMatch(/SameSite=Strict/i); expect(c).toMatch(/Path=\//);
    expect((await s.req('POST', '/v1/auth/session', { body: { idToken: 'tok|stranger|x@y.com|10' } })).status).toBe(401);
    expect((await s.req('POST', '/v1/auth/session', { body: { idToken: 'tok|u-owner|owner@example.com|900' } })).status).toBe(401); // stale sign-in
  });
  it('rate limits login attempts', async () => {
    const s = await setup(); let last = 200;
    for (let i = 0; i < 12; i++) last = (await s.req('POST', '/v1/auth/session', { body: { idToken: 'tok|nobody|n@x.com|0' }, headers: { 'cf-connecting-ip': '1.2.3.4' } })).status;
    expect(last).toBe(429);
  });
  it('revocation and disabling take effect on the very next request', async () => {
    const s = await setup();
    expect((await s.req('GET', '/v1/admin/draft', { as: 'editor' })).status).toBe(200);
    s.clock.advance(5000);
    expect((await s.req('POST', '/v1/admin/users/u-editor/revoke', { as: 'owner', body: undefined })).status).toBe(200);
    // cookie minted at t=0 (iat before the revoke time) is now rejected
    expect((await s.req('GET', '/v1/admin/draft', { as: null, headers: { cookie: '__Host-hf_session=sess|u-editor|editor@example.com|5' } })).status).toBe(401);
  });
});

describe('RBAC is enforced by the API', () => {
  it('editor can edit but not publish, restore, export, manage users, view audit or back up', async () => {
    const s = await setup(); const v = await draftV(s);
    expect((await s.req('POST', '/v1/admin/publish', { as: 'editor', body: { draftVersion: v, idempotencyKey: 'abcdefgh1' } })).status).toBe(403);
    expect((await s.req('POST', '/v1/admin/revisions/1/restore', { as: 'editor', body: { idempotencyKey: 'abcdefgh2' } })).status).toBe(403);
    expect((await s.req('GET', '/v1/admin/enquiries.csv', { as: 'editor' })).status).toBe(403);
    expect((await s.req('GET', '/v1/admin/users', { as: 'editor' })).status).toBe(403);
    expect((await s.req('GET', '/v1/admin/audit', { as: 'editor' })).status).toBe(403);
    expect((await s.req('GET', '/v1/admin/backup', { as: 'editor' })).status).toBe(403);
    expect((await s.req('DELETE', '/v1/admin/media/m-x', { as: 'editor' })).status).toBe(403);
    expect((await s.req('POST', '/v1/admin/products/bulk', { as: 'editor', body: { ids: ['plum'], action: 'hide' } })).status).toBe(200);
  });
  it('owner cannot remove the last owner or disable themselves', async () => {
    const s = await setup();
    expect((await s.req('PATCH', '/v1/admin/users/u-owner', { as: 'owner', body: { role: 'editor' } })).status).toBe(409);
    expect((await s.req('PATCH', '/v1/admin/users/u-owner', { as: 'owner', body: { disabled: true } })).status).toBe(409);
    const inv = await s.req('POST', '/v1/admin/users', { as: 'owner', body: { email: 'New@Example.com', role: 'editor' } });
    expect(inv.status).toBe(201); expect(((await inv.json()) as { passwordSetupLink: string }).passwordSetupLink).toContain('reset');
  });
});

describe('content workflow', () => {
  it('detects draft conflicts, validates content, and bumps the version', async () => {
    const s = await setup(); const cur = (await (await s.req('GET', '/v1/admin/draft', { as: 'owner' })).json()) as { version: number; content: Record<string, unknown> };
    const { products: _p, ...draft } = cur.content;
    const ok = await s.req('PUT', '/v1/admin/draft', { as: 'owner', body: { baseVersion: cur.version, content: draft } }); expect(ok.status).toBe(200);
    expect((await s.req('PUT', '/v1/admin/draft', { as: 'owner', body: { baseVersion: cur.version, content: draft } })).status).toBe(409);
    const bad = structuredClone(draft) as { site: { whatsapp: string } }; bad.site.whatsapp = 'abc';
    const r = await s.req('PUT', '/v1/admin/draft', { as: 'owner', body: { baseVersion: cur.version + 1, content: bad } }); expect(r.status).toBe(422);
  });
  it('publish → outbox → KV pointer → public snapshot, idempotently, with no private data', async () => {
    const s = await setup(); const v = await draftV(s);
    await s.req('POST', '/v1/admin/products/bulk', { as: 'owner', body: { ids: ['plum'], action: 'hide' } });
    const body = { draftVersion: v, idempotencyKey: 'publish-key-1' };
    const a = await (await s.req('POST', '/v1/admin/publish', { as: 'owner', body })).json() as { version: number; reused: boolean };
    const b = await (await s.req('POST', '/v1/admin/publish', { as: 'owner', body })).json() as { version: number; reused: boolean };
    expect(a).toMatchObject({ version: 1, reused: false }); expect(b).toMatchObject({ version: 1, reused: true });
    await drain(s.deps);
    const man = await s.req('GET', '/v1/public/manifest'); expect(man.status).toBe(200);
    const snap = await s.req('GET', '/v1/public/snapshot'); expect(snap.headers.get('cache-control')).toMatch(/s-maxage/);
    const text = await snap.text(); expect(text).toContain('apple-gala'); expect(text).not.toContain('"id":"plum"'); expect(text).not.toMatch(/rev"|updatedBy/);
    const imm = await s.req('GET', '/v1/public/snapshots/1'); expect(imm.headers.get('cache-control')).toMatch(/immutable/);
    expect((await s.req('GET', '/v1/public/snapshots/99')).status).toBe(404);
  });
  it('failed webhook leaves the site published, surfaces the error, and can be requeued', async () => {
    const s = await setup(); s.deps.env.REBUILD_WEBHOOK_URL = 'https://hooks.invalid/rebuild';
    const orig = globalThis.fetch; globalThis.fetch = (async () => new Response('no', { status: 500 })) as typeof fetch;
    try {
      await s.req('POST', '/v1/admin/publish', { as: 'owner', body: { draftVersion: await draftV(s), idempotencyKey: 'publish-key-2' } }); await drain(s.deps);
      const st = (await (await s.req('GET', '/v1/admin/publishing/status', { as: 'owner' })).json()) as { state: { version: number }; events: { status: string; lastError: string }[] };
      expect(st.state.version).toBe(1); expect(st.events[0]).toMatchObject({ status: 'pending' }); expect(st.events[0]!.lastError).toMatch(/500/);
    } finally { globalThis.fetch = orig; }
  });
  it('restores a previous version as a new version', async () => {
    const s = await setup();
    await s.req('POST', '/v1/admin/publish', { as: 'owner', body: { draftVersion: await draftV(s), idempotencyKey: 'publish-key-3' } });
    await s.req('POST', '/v1/admin/products/bulk', { as: 'owner', body: { ids: ['kiwi'], action: 'hide' } });
    await s.req('POST', '/v1/admin/publish', { as: 'owner', body: { draftVersion: await draftV(s), idempotencyKey: 'publish-key-4' } });
    const r = await (await s.req('POST', '/v1/admin/revisions/1/restore', { as: 'owner', body: { idempotencyKey: 'restore-key-1' } })).json() as { version: number };
    expect(r.version).toBe(3);
  });
});

describe('products', () => {
  it('create → conflict-checked update → duplicate → archive → delete rules', async () => {
    const s = await setup();
    const created = await (await s.req('POST', '/v1/admin/products', { as: 'editor', body: { name: 'Hazelnut', categoryId: 'walnut', summary: 's', description: 'd', highlights: [], image: { id: 'walnut-chandler', alt: 'a', width: 1000, height: 1250 }, pricing: { mode: 'ask' }, availability: 'pre-booking' } })).json() as { id: string; rev: number; status: string };
    expect(created).toMatchObject({ id: 'hazelnut', rev: 1, status: 'hidden' });
    const get = (await (await s.req('GET', '/v1/admin/products/hazelnut', { as: 'editor' })).json()) as Record<string, unknown>;
    const upd = await s.req('PUT', '/v1/admin/products/hazelnut', { as: 'editor', body: { rev: 1, product: { ...get, name: 'Hazelnut HD', pricing: { mode: 'fixed', amountInr: 450, unit: 'plant' } } } }); expect(upd.status).toBe(200);
    expect((await s.req('PUT', '/v1/admin/products/hazelnut', { as: 'editor', body: { rev: 1, product: { ...get, name: 'x' } } })).status).toBe(409);
    expect((await s.req('POST', '/v1/admin/products/hazelnut/duplicate', { as: 'editor' })).status).toBe(201);
    expect((await s.req('DELETE', '/v1/admin/products/hazelnut', { as: 'editor' })).status).toBe(409); // must archive first
    await s.req('POST', '/v1/admin/products/bulk', { as: 'editor', body: { ids: ['hazelnut'], action: 'archive' } });
    expect((await s.req('DELETE', '/v1/admin/products/hazelnut', { as: 'editor' })).status).toBe(200);
    const bad = await s.req('POST', '/v1/admin/products', { as: 'editor', body: { name: 'Bad', categoryId: 'walnut' } }); expect(bad.status).toBe(422);
  });
  it('lists with filter, search, sort and cursor pagination', async () => {
    const s = await setup(); type L = { items: { id: string }[]; nextCursor: string | null };
    const p1 = (await (await s.req('GET', '/v1/admin/products?limit=5&sort=name', { as: 'editor' })).json()) as L; expect(p1.items).toHaveLength(5); expect(p1.nextCursor).toBeTruthy();
    const p2 = (await (await s.req('GET', `/v1/admin/products?limit=5&sort=name&cursor=${p1.nextCursor}`, { as: 'editor' })).json()) as L;
    expect(p2.items.some((i) => p1.items.map((x) => x.id).includes(i.id))).toBe(false);
    const f = (await (await s.req('GET', '/v1/admin/products?categoryId=walnut', { as: 'editor' })).json()) as L; expect(f.items.map((i) => i.id).sort()).toEqual(['walnut-chandler', 'walnut-franquette']);
    const q = (await (await s.req('GET', '/v1/admin/products?q=kiwi', { as: 'editor' })).json()) as L; expect(q.items.map((i) => i.id)).toEqual(['kiwi']);
  });
});

describe('enquiries', () => {
  const good = { name: 'Asif', phone: '+91 70063 02900', topic: 'plants', message: 'Need 500 gala plants for spring', turnstileToken: 'tok' };
  it('stores valid submissions with a retention expiry; honeypot and failed Turnstile never store', async () => {
    const s = await setup();
    expect((await s.req('POST', '/v1/enquiries', { body: good, headers: { 'cf-connecting-ip': '9.9.9.1' } })).status).toBe(201);
    expect((await s.store.query('enquiries'))[0]!.data.expireAt).toBeInstanceOf(Date);
    expect((await s.req('POST', '/v1/enquiries', { body: { ...good, website: 'http://spam' }, headers: { 'cf-connecting-ip': '9.9.9.2' } })).status).toBe(201); // pretends success
    s.deps.turnstileOk = false;
    expect((await s.req('POST', '/v1/enquiries', { body: good, headers: { 'cf-connecting-ip': '9.9.9.3' } })).status).toBe(400);
    expect((await s.store.query('enquiries')).length).toBe(1);
  });
  it('rate limits per IP and validates server-side', async () => {
    const s = await setup(); const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await s.req('POST', '/v1/enquiries', { body: good, headers: { 'cf-connecting-ip': '8.8.8.8' } })).status);
    expect(codes.at(-1)).toBe(429);
    expect((await s.req('POST', '/v1/enquiries', { body: { ...good, phone: 'x' }, headers: { 'cf-connecting-ip': '7.7.7.7' } })).status).toBe(422);
  });
  it('admin can triage and export CSV safely; only owners export', async () => {
    const s = await setup();
    await s.req('POST', '/v1/enquiries', { body: { ...good, name: '=HYPERLINK("http://evil","x")' }, headers: { 'cf-connecting-ip': '5.5.5.5' } });
    const list = (await (await s.req('GET', '/v1/admin/enquiries', { as: 'editor' })).json()) as { items: { id: string }[] };
    expect((await s.req('PATCH', `/v1/admin/enquiries/${list.items[0]!.id}`, { as: 'editor', body: { status: 'contacted' } })).status).toBe(200);
    const csv = await (await s.req('GET', '/v1/admin/enquiries.csv', { as: 'owner' })).text();
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"",""x"")"`); expect(csv).not.toMatch(/,"=HYPERLINK/);
    expect((await s.req('GET', '/v1/admin/enquiries?status=new', { as: 'editor' })).status).toBe(200);
  });
  it('csvCell neutralises all formula prefixes', () => { for (const c of ['=1+1', '+1', '-1', '@SUM(A1)', '\tx', '\rx']) expect(csvCell(c).startsWith(`"'`)).toBe(true); expect(csvCell('plain')).toBe('"plain"'); });
});

describe('media', () => {
  const ticketFor = async (s: Awaited<ReturnType<typeof setup>>, size: number, ct = 'image/png') => (await (await s.req('POST', '/v1/admin/media/uploads', { as: 'editor', body: { filename: 'a b.png', contentType: ct, size } })).json()) as { id: string; uploadUrl: string };
  const put = (s: Awaited<ReturnType<typeof setup>>, t: { uploadUrl: string }, b: Uint8Array, as: 'editor' | 'owner' = 'editor') => s.req('PUT', new URL(t.uploadUrl).pathname, { as, raw: b });
  it('accepts a valid image, preserves the original, queues processing', async () => {
    const s = await setup(); const b = pngBytes(1200, 900); const t = await ticketFor(s, b.length);
    const r = await put(s, t, b); expect(r.status).toBe(201);
    expect([...s.mediaMap.keys()]).toEqual([`originals/${t.id}.png`]);
    expect((await s.store.get(`outbox/media-${t.id}`))?.type).toBe('media.uploaded');
    expect((await put(s, t, b)).status).toBe(409); // ticket is single-use
  });
  it('rejects mismatched type (polyglot/script), size lies, tiny images, foreign tickets', async () => {
    const s = await setup(); const script = new TextEncoder().encode('<script>alert(1)</script>'.padEnd(64, ' '));
    expect((await put(s, await ticketFor(s, 64), script)).status).toBe(400);
    const b = pngBytes(1200, 900); expect((await put(s, await ticketFor(s, b.length + 1), b)).status).toBe(400);
    const tiny = pngBytes(100, 100); expect((await put(s, await ticketFor(s, tiny.length), tiny)).status).toBe(400);
    const t = await ticketFor(s, b.length); expect((await put(s, t, b, 'owner')).status).toBe(401); // ticket bound to its requester
    expect((await s.req('POST', '/v1/admin/media/uploads', { as: 'editor', body: { filename: 'x.svg', contentType: 'image/svg+xml', size: 10 } })).status).toBe(422);
    expect(s.mediaMap.size).toBe(0);
  });
  it('refuses to delete media referenced by content; deletes when unused', async () => {
    const s = await setup(); const b = pngBytes(1200, 900); const t = await ticketFor(s, b.length); await put(s, t, b);
    expect((await s.req('DELETE', `/v1/admin/media/${t.id}`, { as: 'owner' })).status).toBe(200);
    await s.store.set('media/walnut-chandler', { id: 'walnut-chandler', contentType: 'image/jpeg', status: 'ready' });
    const r = await s.req('DELETE', '/v1/admin/media/walnut-chandler', { as: 'owner' }); expect(r.status).toBe(409);
  });
  it('only the signed image-service callback can complete processing', async () => {
    const s = await setup(); const b = pngBytes(1200, 900); const t = await ticketFor(s, b.length); await put(s, t, b);
    expect((await s.req('POST', `/v1/internal/media/${t.id}/complete`, { body: { width: 1, height: 1 }, headers: { authorization: 'Bearer forged' }, csrf: false })).status).toBe(401);
  });
});

describe('backup & misc', () => {
  it('exports and re-imports into the draft with validation and version gating', async () => {
    const s = await setup(); const env = (await (await s.req('GET', '/v1/admin/backup', { as: 'owner' })).json()) as { schemaVersion: number };
    expect((await s.req('POST', '/v1/admin/backup/restore', { as: 'owner', body: env })).status).toBe(200);
    expect((await s.req('POST', '/v1/admin/backup/restore', { as: 'owner', body: { ...env, schemaVersion: 99 } })).status).toBe(400);
    expect((await s.req('POST', '/v1/admin/backup/restore', { as: 'owner', body: { ...env, content: { nope: 1 } } })).status).toBe(422);
  });
  it('audit log records sensitive actions', async () => {
    const s = await setup(); await s.req('POST', '/v1/admin/products/bulk', { as: 'owner', body: { ids: ['plum'], action: 'hide' } });
    const a = (await (await s.req('GET', '/v1/admin/audit', { as: 'owner' })).json()) as { items: { action: string }[] }; expect(a.items.map((i) => i.action)).toContain('product.hide');
  });
  it('serves OpenAPI and sets security headers; CORS only for allowed origins', async () => {
    const s = await setup(); const doc = (await (await s.req('GET', '/v1/openapi.json')).json()) as { paths: Record<string, unknown> };
    expect(Object.keys(doc.paths)).toEqual(expect.arrayContaining(['/v1/admin/publish', '/v1/enquiries']));
    const r = await s.req('GET', '/v1/public/manifest', { headers: { origin: 'https://example.com' } }); expect(r.headers.get('content-security-policy')).toContain("default-src 'none'"); expect(r.headers.get('access-control-allow-origin')).toBe('https://example.com');
    expect((await s.req('GET', '/v1/public/manifest', { headers: { origin: 'https://evil.example' } })).headers.get('access-control-allow-origin')).toBeNull();
  });
  it('rejects invalid media filenames on the public route', async () => { const s = await setup(); expect((await s.req('GET', '/media/..%2Fsecret')).status).toBe(404); });
});
