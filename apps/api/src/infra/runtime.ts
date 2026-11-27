import { firebaseAuth, parseServiceAccount, accessToken, SCOPES } from '@hifive/auth';
import type { Blobs } from '@hifive/publishing';
import type { Bindings, Deps, Kv, MediaBucket } from '../types';
import { FirestoreStore } from './firestore';

const r2Blobs = (b: R2Bucket): Blobs => ({
  put: async (k, body, ct) => { await b.put(k, body, { httpMetadata: { contentType: ct, cacheControl: 'public, max-age=31536000, immutable' } }); },
  get: async (k) => (await b.get(k))?.text() ?? null,
});
const r2Media = (b: R2Bucket): MediaBucket => ({
  put: async (k, body, ct) => { await b.put(k, body, { httpMetadata: { contentType: ct } }); },
  get: async (k) => { const o = await b.get(k); return o ? { body: o.body, contentType: o.httpMetadata?.contentType ?? 'application/octet-stream' } : null; },
  delete: (k) => b.delete(k),
});
const kv = (k: KVNamespace): Kv => ({ get: (x) => k.get(x), put: (x, v, o) => k.put(x, v, o), delete: (x) => k.delete(x) });

export async function verifyTurnstile(secret: string, token: string, ip: string): Promise<boolean> {
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: token, remoteip: ip }), signal: AbortSignal.timeout(5000) });
    return r.ok && ((await r.json()) as { success: boolean }).success === true;
  } catch { return false; }
}

/** Production wiring. Tests build Deps from in-memory fakes instead. */
export function runtimeDeps(env: Bindings): Deps {
  const sa = env.FIREBASE_SERVICE_ACCOUNT ? parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT) : undefined;
  if (!sa && !env.FIRESTORE_EMULATOR_HOST) throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured');
  if ((env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST) && env.ENVIRONMENT === 'production') throw new Error('Emulators are forbidden in production');
  return {
    env, store: new FirestoreStore({ projectId: env.FIREBASE_PROJECT_ID, sa, emulatorHost: env.FIRESTORE_EMULATOR_HOST }),
    snapshots: r2Blobs(env.SNAPSHOTS), media: r2Media(env.MEDIA), kv: kv(env.KV),
    auth: firebaseAuth({ projectId: env.FIREBASE_PROJECT_ID, sa, emulatorHost: env.FIREBASE_AUTH_EMULATOR_HOST }),
    now: () => new Date(), uid: () => crypto.randomUUID(),
    turnstile: (t, ip) => verifyTurnstile(env.TURNSTILE_SECRET, t, ip),
    provisionIdentity: sa ? async (email) => {
      const at = await accessToken(sa, SCOPES.identity);
      const h = { authorization: `Bearer ${at}`, 'content-type': 'application/json' };
      const pw = crypto.randomUUID() + crypto.randomUUID();
      let uid: string;
      const c = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${sa.project_id}/accounts`, { method: 'POST', headers: h, body: JSON.stringify({ email, password: pw, emailVerified: false }), signal: AbortSignal.timeout(8000) });
      if (c.ok) uid = ((await c.json()) as { localId: string }).localId;
      else { const l = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${sa.project_id}/accounts:lookup`, { method: 'POST', headers: h, body: JSON.stringify({ email: [email] }) }); const u = ((await l.json()) as { users?: { localId: string }[] }).users?.[0]; if (!u) throw new Error('Could not create identity'); uid = u.localId; }
      const o = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${sa.project_id}/accounts:sendOobCode`, { method: 'POST', headers: h, body: JSON.stringify({ requestType: 'PASSWORD_RESET', email, returnOobLink: true }), signal: AbortSignal.timeout(8000) });
      if (!o.ok) throw new Error('Could not generate password-setup link');
      return { uid, resetLink: ((await o.json()) as { oobLink: string }).oobLink };
    } : undefined,
  };
}
