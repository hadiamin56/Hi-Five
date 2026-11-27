import { createLocalJWKSet, decodeJwt, importX509, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { SCOPES, accessToken, type ServiceAccount } from './google';

export interface VerifiedUser { uid: string; email: string; emailVerified: boolean; authTime: number; iat: number }
export class AuthError extends Error { constructor(public code: 'invalid' | 'expired' | 'stale' | 'revoked' | 'disabled', m: string) { super(m); } }

/** Key sources are injectable so verification is unit-testable without network. */
export interface KeySources { idToken: JWTVerifyGetKey; sessionCookie: JWTVerifyGetKey }

let certCache: { at: number; keys: Record<string, string> } | undefined;
async function sessionKeys(fetchFn: typeof fetch): Promise<JWTVerifyGetKey> {
  if (!certCache || Date.now() - certCache.at > 3_600_000) {
    const r = await fetchFn('https://www.googleapis.com/identitytoolkit/v3/relyingparty/publicKeys', { signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error('Cannot fetch Firebase session keys');
    certCache = { at: Date.now(), keys: (await r.json()) as Record<string, string> };
  }
  const keys = certCache.keys;
  return async (header) => { const pem = header.kid ? keys[header.kid] : undefined; if (!pem) throw new AuthError('invalid', 'Unknown signing key'); return importX509(pem, 'RS256'); };
}
let jwksCache: { at: number; get: JWTVerifyGetKey } | undefined;
async function idKeys(fetchFn: typeof fetch): Promise<JWTVerifyGetKey> {
  if (!jwksCache || Date.now() - jwksCache.at > 3_600_000) {
    const r = await fetchFn('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com', { signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error('Cannot fetch Firebase ID-token keys');
    jwksCache = { at: Date.now(), get: createLocalJWKSet(await r.json() as Parameters<typeof createLocalJWKSet>[0]) };
  }
  return jwksCache.get;
}
export const googleKeySources = (fetchFn: typeof fetch = fetch): KeySources => ({
  idToken: (h, t) => idKeys(fetchFn).then((g) => g(h, t)), sessionCookie: (h, t) => sessionKeys(fetchFn).then((g) => g(h, t)),
});

const toUser = (p: JWTPayload): VerifiedUser => {
  if (typeof p.sub !== 'string' || !p.sub) throw new AuthError('invalid', 'Missing subject');
  const email = (p as { email?: string }).email;
  if (!email) throw new AuthError('invalid', 'Token has no email');
  return { uid: p.sub, email: email.toLowerCase(), emailVerified: !!(p as { email_verified?: boolean }).email_verified, authTime: Number((p as { auth_time?: number }).auth_time ?? 0), iat: Number(p.iat ?? 0) };
};

async function verify(token: string, keys: JWTVerifyGetKey, issuer: string, projectId: string): Promise<VerifiedUser> {
  try {
    const { payload } = await jwtVerify(token, keys, { issuer, audience: projectId, algorithms: ['RS256'], clockTolerance: 5 });
    return toUser(payload);
  } catch (e) {
    if (e instanceof AuthError) throw e;
    const code = (e as { code?: string }).code;
    throw new AuthError(code === 'ERR_JWT_EXPIRED' ? 'expired' : 'invalid', 'Invalid credentials');
  }
}

export interface FirebaseAuth {
  verifyIdToken(token: string): Promise<VerifiedUser>;
  verifySessionCookie(cookie: string): Promise<VerifiedUser>;
  createSessionCookie(idToken: string, ttlMs: number): Promise<string>;
}

export function firebaseAuth(opts: { projectId: string; sa?: ServiceAccount; keys?: KeySources; fetchFn?: typeof fetch; emulatorHost?: string }): FirebaseAuth {
  const f = opts.fetchFn ?? fetch; const keys = opts.keys ?? googleKeySources(f);
  const unsafeDecode = (t: string): VerifiedUser => toUser(decodeJwt(t)); // emulator tokens are unsigned; ONLY enabled when emulatorHost is set
  return {
    verifyIdToken: (t) => (opts.emulatorHost ? Promise.resolve(unsafeDecode(t)) : verify(t, keys.idToken, `https://securetoken.google.com/${opts.projectId}`, opts.projectId)),
    verifySessionCookie: (t) => (opts.emulatorHost ? Promise.resolve(unsafeDecode(t)) : verify(t, keys.sessionCookie, `https://session.firebase.google.com/${opts.projectId}`, opts.projectId)),
    async createSessionCookie(idToken, ttlMs) {
      if (opts.emulatorHost) return idToken;
      if (!opts.sa) throw new Error('Service account required to mint session cookies');
      const at = await accessToken(opts.sa, SCOPES.identity, f);
      const r = await f(`https://identitytoolkit.googleapis.com/v1/projects/${opts.projectId}:createSessionCookie`, {
        method: 'POST', headers: { authorization: `Bearer ${at}`, 'content-type': 'application/json' }, body: JSON.stringify({ idToken, validDuration: String(Math.floor(ttlMs / 1000)) }), signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new AuthError('invalid', 'Could not create session');
      return ((await r.json()) as { sessionCookie: string }).sessionCookie;
    },
  };
}
