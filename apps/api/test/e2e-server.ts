/**
 * TEST-ONLY harness: the real Hono app over the in-memory store with a fake identity provider, so Playwright can
 * exercise admin ↔ API ↔ storefront-preview without Firebase/Firestore emulators. Never deployed.
 *   pnpm --filter @hifive/api e2e-server      (POST /__reset re-seeds the data between test runs)
 */
import { serve } from '@hono/node-server';
import { setup } from './helpers.ts';

async function fresh() {
  const s = await setup();
  s.deps.env.ENVIRONMENT = 'development'; // cookie name "hf_session", not Secure (http://localhost)
  s.deps.env.ALLOWED_ORIGINS = 'http://localhost:5173,http://localhost:4321';
  s.deps.now = () => new Date(); // real clock: fake tokens carry offsets relative to now
  (s.deps as { auth: unknown }).auth = { verifyIdToken: async () => { throw new Error('n/a'); }, createSessionCookie: async (t: string) => t,
    verifySessionCookie: async (t: string) => { const [k, uid, email] = t.split('|'); if (k !== 'sess' || !uid || !email) throw new Error('bad'); const n = Math.floor(Date.now() / 1000); return { uid, email, emailVerified: true, authTime: n, iat: n }; } };
  return s;
}
let s = await fresh();
serve({ fetch: async (req) => { if (new URL(req.url).pathname === '/__reset' && req.method === 'POST') { s = await fresh(); return new Response('reset'); } return s.app.fetch(req); }, port: 8787 }, () => console.log('e2e API on :8787'));
