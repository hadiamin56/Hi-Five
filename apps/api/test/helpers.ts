import { splitContent } from '@hifive/contracts';
import { defaultContent } from '@hifive/contracts/defaults';
import { AuthError, type FirebaseAuth, type VerifiedUser } from '@hifive/auth';
import { PATHS } from '@hifive/publishing';
import { MemoryBlobs, MemoryStore, fakeClock, seqIds } from '@hifive/testing';
import { createApp } from '../src/app.ts';
import type { Deps, Kv } from '../src/types';

const ORIGIN = 'https://example.com';
/** Fake identity provider: tokens look like `tok|uid|email|authTimeOffsetSec`. */
export const fakeAuth = (nowSec: () => number): FirebaseAuth => {
  const parse = (t: string): VerifiedUser => { const [k, uid, email, off] = t.split('|'); if (k !== 'tok' || !uid || !email) throw new AuthError('invalid', 'bad'); const at = nowSec() - Number(off ?? 0); return { uid, email, emailVerified: true, authTime: at, iat: at }; };
  return { verifyIdToken: async (t) => parse(t), verifySessionCookie: async (t) => parse(t.replace(/^sess\|/, 'tok|')), createSessionCookie: async (t) => `sess|${t.slice(4)}` };
};
export async function setup() {
  const store = new MemoryStore(); const snapshots = new MemoryBlobs(); const clock = fakeClock(); const ids = seqIds();
  const kvMap = new Map<string, string>(); const kv: Kv = { get: async (k) => kvMap.get(k) ?? null, put: async (k, v) => { kvMap.set(k, v); }, delete: async (k) => { kvMap.delete(k); } };
  const mediaMap = new Map<string, Uint8Array>();
  const deps: Deps & { turnstileOk: boolean } = {
    env: { ENVIRONMENT: 'production', ALLOWED_ORIGINS: ORIGIN, UPLOAD_SIGNING_SECRET: 'upload-secret', INTERNAL_SECRET: 'internal-secret', FIREBASE_PROJECT_ID: 'p' },
    store, snapshots, kv, auth: fakeAuth(() => Math.floor(clock.now().getTime() / 1000)), now: clock.now, uid: ids,
    media: { put: async (k, b) => { mediaMap.set(k, b); }, get: async (k) => (mediaMap.has(k) ? { body: mediaMap.get(k)!, contentType: 'image/jpeg' } : null), delete: async (k) => { mediaMap.delete(k); } },
    turnstileOk: true, turnstile: async function (this: { turnstileOk: boolean }) { return deps.turnstileOk; },
    provisionIdentity: async (email) => ({ uid: `u-${email.split('@')[0]}`, resetLink: 'https://reset.example/x' }),
  };
  const { draft, products } = splitContent(defaultContent);
  await store.set(PATHS.draft, { version: 1, content: draft, updatedAt: 'x', updatedBy: 'seed' });
  for (const p of products) await store.set(PATHS.product(p.id), { ...p, rev: 1, updatedAt: 'x' });
  await store.set('users/u-owner', { email: 'owner@example.com', role: 'owner', disabled: false, createdAt: 'x' });
  await store.set('users/u-editor', { email: 'editor@example.com', role: 'editor', disabled: false, createdAt: 'x' });
  const app = createApp(() => deps);
  const req = (method: string, path: string, o: { as?: 'owner' | 'editor' | null; body?: unknown; headers?: Record<string, string>; raw?: BodyInit; csrf?: boolean } = {}) => {
    const h: Record<string, string> = { ...o.headers };
    if (o.as !== null && o.as !== undefined) h.cookie = `__Host-hf_session=sess|u-${o.as}|${o.as}@example.com|0`;
    if (method !== 'GET' && o.csrf !== false) { h.origin = ORIGIN; h['x-hf-csrf'] = '1'; }
    if (o.body !== undefined) h['content-type'] = 'application/json';
    return app.request(path, { method, headers: h, body: o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body)) });
  };
  return { app, deps, store, snapshots, kvMap, mediaMap, clock, req };
}
export const pngBytes = (w: number, h: number, size = 64) => { const b = new Uint8Array(size); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b; };
