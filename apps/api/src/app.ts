import { OpenAPIHono, createRoute, z, type RouteConfig } from '@hono/zod-openapi';
import { BackupEnvelope, BulkAction, DraftWrite, EnquiryPatch, MediaPatch, ProductWrite, PublishRequest, ReorderBody, RoleAssign, SessionBody, UploadRequest, type EnquiryStatus } from '@hifive/contracts';
import { PATHS, type SiteState } from '@hifive/publishing';
import { sign, unsign } from '@hifive/auth';
import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { HttpError } from './errors';
import { audit } from './services/guard';
import * as backup from './services/backup';
import * as content from './services/content';
import * as enq from './services/enquiries';
import * as media from './services/media';
import * as products from './services/products';
import * as pub from './services/publish';
import * as users from './services/users';
import { listAudit } from './services/audit';
import type { Actor, AppEnv, Deps } from './types';

const OK = z.any();
// Route handlers return Response-like JSON; the OpenAPI response schema is intentionally loose (documented per-endpoint in docs).
/** Reads the value zod-openapi has ALREADY validated against the route schema (handlers never see unvalidated input). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const V = (c: Context<AppEnv>, t: 'json' | 'query' | 'param'): any => (c.req as unknown as { valid(t: string): unknown }).valid(t);
const H = (f: (c: Context<AppEnv>) => unknown) => f as never;
type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
/** Thin wrapper so every endpoint is declared once, validated by Zod, and emitted into the OpenAPI document. */
function op(method: Method, path: string, tag: string, summary: string, o: { body?: z.ZodTypeAny; query?: z.AnyZodObject; secure?: boolean; params?: z.AnyZodObject } = {}) {
  return createRoute({
    method, path, tags: [tag], summary, security: o.secure === false ? [] : [{ session: [] }],
    request: { ...(o.body ? { body: { content: { 'application/json': { schema: o.body } }, required: true } } : {}), ...(o.query ? { query: o.query } : {}), ...(o.params ? { params: o.params } : {}) },
    responses: { 200: { description: 'OK', content: { 'application/json': { schema: OK } } }, 400: { description: 'Bad request' }, 401: { description: 'Unauthenticated' }, 403: { description: 'Forbidden' }, 409: { description: 'Conflict' }, 422: { description: 'Validation failed' }, 429: { description: 'Rate limited' } },
  } satisfies RouteConfig);
}
const idParam = z.object({ id: z.string().min(1).max(100) });
const verParam = z.object({ version: z.coerce.number().int().positive() });
const page = z.object({ cursor: z.string().optional(), limit: z.coerce.number().int().min(1).max(100).optional() });

export function createApp(getDeps: (c: Context<AppEnv>) => Deps) {
  const app = new OpenAPIHono<AppEnv>({
    defaultHook: (r, c) => { if (!r.success) return c.json({ error: { code: 'validation_failed', message: 'Request validation failed', details: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })), requestId: c.get('requestId') } }, 422); },
  });
  const D = (c: Context<AppEnv>) => getDeps(c);
  const defer = (c: Context<AppEnv>) => (p: Promise<unknown>) => { try { c.executionCtx.waitUntil(p); } catch { void p; } };
  const ip = (c: Context<AppEnv>) => c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0';
  const A = (c: Context<AppEnv>) => c.get('actor');
  const prod = (c: Context<AppEnv>) => D(c).env.ENVIRONMENT === 'production' || D(c).env.ENVIRONMENT === 'staging';
  const cookieName = (c: Context<AppEnv>) => (prod(c) ? '__Host-hf_session' : 'hf_session');
  const origins = (c: Context<AppEnv>) => D(c).env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);

  // ---- global middleware -------------------------------------------------
  app.use('*', async (c, next) => {
    const id = c.req.header('cf-ray') ?? crypto.randomUUID(); c.set('requestId', id); const t = Date.now();
    await next(); c.header('x-request-id', id);
    const ms = Date.now() - t; const level = c.res.status >= 500 ? 'error' : c.res.status >= 400 ? 'warn' : 'info';
    console.log(JSON.stringify({ level, msg: 'req', id, method: c.req.method, path: new URL(c.req.url).pathname, status: c.res.status, ms })); // never logs bodies, cookies or PII
  });
  app.use('*', secureHeaders({ contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] }, crossOriginResourcePolicy: 'cross-origin', referrerPolicy: 'no-referrer', strictTransportSecurity: 'max-age=31536000; includeSubDomains' }));
  app.use('*', (c, next) => cors({ origin: (o) => (origins(c).includes(o) ? o : null), credentials: true, allowHeaders: ['content-type', 'x-hf-csrf', 'idempotency-key'], allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], maxAge: 600 })(c, next));

  const csrf: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
      const o = c.req.header('origin');
      if (!o || !origins(c).includes(o) || c.req.header('x-hf-csrf') !== '1') throw new HttpError('forbidden', 'Cross-site request blocked');
    }
    await next();
  };
  const session: MiddlewareHandler<AppEnv> = async (c, next) => {
    const raw = getCookie(c, cookieName(c)); if (!raw) throw new HttpError('unauthorized', 'Sign in required');
    c.set('actor', await users.actorFromCookie(D(c), raw));
    c.header('cache-control', 'private, no-store'); await next();
  };
  app.use('/v1/admin/*', csrf, session);
  app.use('/v1/auth/session', csrf); app.use('/v1/auth/logout', csrf);

  // ---- errors --------------------------------------------------------------
  app.onError((e, c) => {
    const id = c.get('requestId');
    if (e instanceof HttpError) return c.json({ error: { code: e.code, message: e.message, details: e.details, requestId: id } }, e.status as 400);
    console.log(JSON.stringify({ level: 'error', msg: 'unhandled', id, error: e instanceof Error ? e.message : String(e) }));
    return c.json({ error: { code: 'internal', message: 'Something went wrong', requestId: id } }, 500); // no internals leaked
  });
  app.notFound((c) => c.json({ error: { code: 'not_found', message: 'Not found', requestId: c.get('requestId') } }, 404));

  // ---- public (CQRS read side: snapshot delivery) --------------------------
  const cached = async (c: Context<AppEnv>, ttl: number, produce: () => Promise<Response>) => {
    const cache = (globalThis as unknown as { caches?: { default: Cache } }).caches?.default; const key = new Request(c.req.url, { method: 'GET' });
    const hit = await cache?.match(key); if (hit) return hit;
    const res = await produce(); if (res.ok && cache) defer(c)(cache.put(key, res.clone())); return res;
  };
  const manifest = async (d: Deps) => { const m = await d.kv.get('public:manifest'); if (m) return JSON.parse(m) as { version: number; key: string; contentHash: string; publishedAt: string }; const s = (await d.store.get(PATHS.state)) as SiteState | null; return s ? { version: s.activeVersion, key: s.activeKey, contentHash: s.activeHash, publishedAt: s.publishedAt } : null; };

  app.openapi(op('get', '/v1/public/manifest', 'public', 'Active snapshot pointer', { secure: false }), H((c) => cached(c, 30, async () => {
    const m = await manifest(D(c)); if (!m) throw new HttpError('not_found', 'Nothing published yet');
    return c.json(m, 200, { 'cache-control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=60' });
  })));
  app.openapi(op('get', '/v1/public/snapshot', 'public', 'Latest published content (public data only)', { secure: false }), H((c) => cached(c, 60, async () => {
    const d = D(c); const m = await manifest(d); if (!m) throw new HttpError('not_found', 'Nothing published yet');
    const body = await d.snapshots.get(m.key); if (!body) throw new HttpError('unavailable', 'Snapshot temporarily unavailable');
    return new Response(body, { headers: { 'content-type': 'application/json', etag: `"${m.contentHash}"`, 'x-content-version': String(m.version), 'cache-control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' } });
  })));
  app.openapi(op('get', '/v1/public/snapshots/{version}', 'public', 'Immutable snapshot by version', { secure: false, params: verParam }), H(async (c) => {
    const d = D(c); const rev = await d.store.get(PATHS.revision(Number(c.req.param('version')))); if (!rev) throw new HttpError('not_found', 'Unknown version');
    const body = await d.snapshots.get(rev.key as string); if (!body) throw new HttpError('not_found', 'Snapshot missing');
    return new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=31536000, immutable', etag: `"${rev.hash}"` } });
  }));

  app.get('/media/:file', async (c) => {
    const f = c.req.param('file'); if (!/^[A-Za-z0-9_-]+-\d{3,4}\.(webp|jpg)$/.test(f)) throw new HttpError('not_found', 'Not found');
    const o = await D(c).media.get(`variants/${f}`); if (!o) throw new HttpError('not_found', 'Not found');
    return new Response(o.body as BodyInit, { headers: { 'content-type': o.contentType, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  });

  app.openapi(op('post', '/v1/enquiries', 'public', 'Submit an enquiry (Turnstile + rate limited)', { secure: false, body: z.record(z.unknown()) }), H(async (c) => c.json(await enq.createEnquiry(D(c), await c.req.json().catch(() => null), ip(c)), 201)));
  app.post('/v1/vitals', async (c) => { const v = await c.req.json().catch(() => null) as { n?: string; v?: number; r?: string; p?: string } | null; if (v && ['LCP', 'INP', 'CLS'].includes(v.n ?? '')) console.log(JSON.stringify({ level: 'info', msg: 'vital', n: v.n, v: v.v, r: v.r, p: String(v.p ?? '').slice(0, 80) })); return c.body(null, 204); });

  // ---- auth ---------------------------------------------------------------
  app.openapi(op('post', '/v1/auth/session', 'auth', 'Exchange Firebase ID token for an HttpOnly session cookie', { secure: false, body: SessionBody }), H(async (c) => {
    const d = D(c); await enq.rateLimit(d, 'login', ip(c), 10, 300);
    const { idToken } = V(c, 'json'); const s = await users.createSession(d, idToken);
    setCookie(c, cookieName(c), s.cookie, { httpOnly: true, secure: prod(c), sameSite: 'Strict', path: '/', maxAge: s.maxAge });
    await audit(d, s.user, 'auth.login', s.user.uid); return c.json({ user: s.user }, 200);
  }));
  app.openapi(op('post', '/v1/auth/logout', 'auth', 'Revoke session and clear cookie', { secure: false }), H(async (c) => {
    const raw = getCookie(c, cookieName(c)); const d = D(c);
    if (raw) { try { const a = await users.actorFromCookie(d, raw); await users.revokeSelf(d, a.uid); await audit(d, a, 'auth.logout', a.uid); } catch { /* already invalid */ } }
    deleteCookie(c, cookieName(c), { path: '/', secure: prod(c) }); return c.json({ ok: true }, 200);
  }));
  app.get('/v1/auth/me', async (c) => { const raw = getCookie(c, cookieName(c)); if (!raw) throw new HttpError('unauthorized', 'Sign in required'); const a = await users.actorFromCookie(D(c), raw); c.header('cache-control', 'private, no-store'); return c.json({ user: a }); });

  // ---- admin: content ------------------------------------------------------
  app.openapi(op('get', '/v1/admin/draft', 'content', 'Draft + published pointer'), H(async (c) => c.json(await content.getDraft(D(c), A(c)), 200)));
  app.openapi(op('put', '/v1/admin/draft', 'content', 'Save draft (optimistic concurrency)', { body: DraftWrite }), H(async (c) => c.json(await content.putDraft(D(c), A(c), V(c, 'json')), 200)));
  app.openapi(op('post', '/v1/admin/publish', 'publishing', 'Publish draft atomically (idempotent)', { body: PublishRequest }), H(async (c) => c.json(await pub.publishDraft(D(c), A(c), V(c, 'json'), defer(c)), 200)));
  app.openapi(op('get', '/v1/admin/revisions', 'publishing', 'Revision history'), H(async (c) => c.json(await pub.listRevisions(D(c), A(c)), 200)));
  app.openapi(op('post', '/v1/admin/revisions/{version}/restore', 'publishing', 'Activate an older snapshot as a new version', { params: verParam, body: z.object({ idempotencyKey: z.string().min(8).max(80) }) }), H(async (c) => c.json(await pub.restoreVersion(D(c), A(c), V(c, 'param').version, V(c, 'json').idempotencyKey, defer(c)), 200)));
  app.openapi(op('post', '/v1/admin/revisions/{version}/load', 'publishing', 'Load an older snapshot into the draft', { params: verParam }), H(async (c) => c.json(await pub.loadVersionIntoDraft(D(c), A(c), V(c, 'param').version), 200)));
  app.openapi(op('get', '/v1/admin/publishing/status', 'publishing', 'Active version + outbox health'), H(async (c) => c.json(await pub.publishingStatus(D(c), A(c)), 200)));
  app.openapi(op('post', '/v1/admin/publishing/events/{id}/requeue', 'publishing', 'Retry a failed event', { params: idParam }), H(async (c) => c.json(await pub.requeueEvent(D(c), A(c), V(c, 'param').id, defer(c)), 200)));

  // ---- admin: products -----------------------------------------------------
  const plist = page.extend({ status: z.enum(['active', 'hidden', 'archived']).optional(), categoryId: z.string().optional(), q: z.string().max(80).optional(), sort: z.enum(['order', 'name', 'updatedAt']).optional(), dir: z.enum(['asc', 'desc']).optional() });
  app.openapi(op('get', '/v1/admin/products', 'products', 'List products', { query: plist }), H(async (c) => c.json(await products.listProducts(D(c), A(c), V(c, 'query')), 200)));
  app.openapi(op('post', '/v1/admin/products', 'products', 'Create product', { body: z.record(z.unknown()) }), H(async (c) => c.json(await products.createProduct(D(c), A(c), V(c, 'json')), 201)));
  app.openapi(op('post', '/v1/admin/products/reorder', 'products', 'Reorder', { body: ReorderBody }), H(async (c) => c.json(await products.reorder(D(c), A(c), V(c, 'json').ids), 200)));
  app.openapi(op('post', '/v1/admin/products/bulk', 'products', 'Bulk status change', { body: BulkAction }), H(async (c) => { const b = V(c, 'json'); return c.json(await products.setStatus(D(c), A(c), b.ids, b.action), 200); }));
  app.openapi(op('get', '/v1/admin/products/{id}', 'products', 'Get product', { params: idParam }), H(async (c) => c.json(await products.getProduct(D(c), A(c), V(c, 'param').id), 200)));
  app.openapi(op('put', '/v1/admin/products/{id}', 'products', 'Update product (rev check)', { params: idParam, body: ProductWrite.extend({ product: z.record(z.unknown()) }) }), H(async (c) => { const b = V(c, 'json'); return c.json(await products.updateProduct(D(c), A(c), V(c, 'param').id, b.rev ?? -1, b.product), 200); }));
  app.openapi(op('post', '/v1/admin/products/{id}/duplicate', 'products', 'Duplicate (as hidden)', { params: idParam }), H(async (c) => c.json(await products.duplicateProduct(D(c), A(c), V(c, 'param').id), 201)));
  app.openapi(op('delete', '/v1/admin/products/{id}', 'products', 'Permanently delete an archived product', { params: idParam }), H(async (c) => c.json(await products.removeProduct(D(c), A(c), V(c, 'param').id), 200)));

  // ---- admin: media --------------------------------------------------------
  app.openapi(op('post', '/v1/admin/media/uploads', 'media', 'Request a short-lived upload ticket', { body: UploadRequest }), H(async (c) => c.json(await media.requestUpload(D(c), A(c), V(c, 'json'), new URL(c.req.url).origin), 200)));
  app.put('/v1/admin/media/upload/:ticket', async (c) => { const len = Number(c.req.header('content-length') ?? 0); if (len > 12 * 1024 * 1024) throw new HttpError('bad_request', 'File too large'); return c.json(await media.receiveUpload(D(c), A(c), c.req.param('ticket'), new Uint8Array(await c.req.arrayBuffer())), 201); });
  app.openapi(op('get', '/v1/admin/media', 'media', 'List media', { query: page.extend({ q: z.string().max(80).optional() }) }), H(async (c) => c.json(await media.listMedia(D(c), A(c), V(c, 'query')), 200)));
  app.openapi(op('patch', '/v1/admin/media/{id}', 'media', 'Edit alt/caption/tags', { params: idParam, body: MediaPatch }), H(async (c) => c.json(await media.patchMedia(D(c), A(c), V(c, 'param').id, V(c, 'json')), 200)));
  app.openapi(op('delete', '/v1/admin/media/{id}', 'media', 'Delete unreferenced media', { params: idParam }), H(async (c) => c.json(await media.deleteMedia(D(c), A(c), V(c, 'param').id), 200)));
  app.post('/v1/internal/media/:id/complete', async (c) => { // called by the image service; HMAC ticket, no cookie
    const t = await unsign<{ id: string }>(D(c).env.INTERNAL_SECRET, (c.req.header('authorization') ?? '').replace(/^Bearer /, ''), D(c).now().getTime());
    if (!t || t.id !== c.req.param('id')) throw new HttpError('unauthorized', 'Bad ticket');
    const b = await c.req.json() as { width: number; height: number }; await media.completeProcessing(D(c), t.id, b.width, b.height); return c.json({ ok: true });
  });

  // ---- admin: enquiries ----------------------------------------------------
  app.openapi(op('get', '/v1/admin/enquiries', 'enquiries', 'List enquiries', { query: page.extend({ status: z.enum(['new', 'contacted', 'closed', 'spam']).optional(), q: z.string().max(80).optional(), dir: z.enum(['asc', 'desc']).optional() }) }), H(async (c) => c.json(await enq.listEnquiries(D(c), A(c), V(c, 'query') as never), 200)));
  app.openapi(op('patch', '/v1/admin/enquiries/{id}', 'enquiries', 'Update status', { params: idParam, body: EnquiryPatch }), H(async (c) => c.json(await enq.setEnquiryStatus(D(c), A(c), V(c, 'param').id, V(c, 'json').status as EnquiryStatus), 200)));
  app.get('/v1/admin/enquiries.csv', async (c) => new Response(await enq.exportCsv(D(c), A(c)), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="enquiries.csv"', 'cache-control': 'private, no-store' } }));
  app.openapi(op('delete', '/v1/admin/enquiries/{id}', 'enquiries', 'Erase an enquiry (owner)', { params: idParam }), H(async (c) => c.json(await enq.eraseEnquiry(D(c), A(c), V(c, 'param').id), 200)));

  // ---- admin: users, audit, backup ------------------------------------------
  app.openapi(op('get', '/v1/admin/users', 'users', 'List users'), H(async (c) => c.json({ items: await users.listUsers(D(c), A(c)) }, 200)));
  app.openapi(op('post', '/v1/admin/users', 'users', 'Invite user', { body: RoleAssign }), H(async (c) => { const b = V(c, 'json'); return c.json(await users.inviteUser(D(c), A(c), b.email, b.role), 201); }));
  app.openapi(op('patch', '/v1/admin/users/{id}', 'users', 'Change role / disable', { params: idParam, body: z.object({ role: z.enum(['owner', 'editor']).optional(), disabled: z.boolean().optional() }) }), H(async (c) => c.json(await users.patchUser(D(c), A(c), V(c, 'param').id, V(c, 'json')), 200)));
  app.openapi(op('post', '/v1/admin/users/{id}/revoke', 'users', 'Revoke all sessions', { params: idParam }), H(async (c) => c.json(await users.revokeSessions(D(c), A(c), V(c, 'param').id), 200)));
  app.openapi(op('get', '/v1/admin/audit', 'audit', 'Audit log', { query: page }), H(async (c) => c.json(await listAudit(D(c), A(c), V(c, 'query')), 200)));
  app.openapi(op('get', '/v1/admin/backup', 'backup', 'Export JSON backup'), H(async (c) => c.json(await backup.exportBackup(D(c), A(c)), 200)));
  app.openapi(op('post', '/v1/admin/backup/restore', 'backup', 'Restore backup into draft', { body: BackupEnvelope }), H(async (c) => c.json(await backup.importBackup(D(c), A(c), V(c, 'json')), 200)));

  app.doc('/v1/openapi.json', { openapi: '3.0.3', info: { title: 'Hi-Five Agro Skills API', version: '1.0.0' }, servers: [{ url: '/' }] });
  app.openAPIRegistry.registerComponent('securitySchemes', 'session', { type: 'apiKey', in: 'cookie', name: '__Host-hf_session' });
  return app;
}
export type { Actor };
