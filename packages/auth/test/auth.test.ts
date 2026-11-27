import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { describe, expect, it } from 'vitest';
import { AuthError, authorize, firebaseAuth, sign, unsign } from '../src';

const PROJECT = 'hifive-test';
async function setup() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  const keys = createLocalJWKSet({ keys: [jwk] });
  const mint = (o: { iss?: string; aud?: string; exp?: string; email?: string | null; iat?: number } = {}) => {
    const t = new SignJWT({ email: o.email === null ? undefined : (o.email ?? 'Owner@Example.com'), email_verified: true, auth_time: 1_700_000_000 })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuer(o.iss ?? `https://session.firebase.google.com/${PROJECT}`).setAudience(o.aud ?? PROJECT).setSubject('uid1').setIssuedAt(o.iat).setExpirationTime(o.exp ?? '1h');
    return t.sign(privateKey);
  };
  return { auth: firebaseAuth({ projectId: PROJECT, keys: { idToken: keys, sessionCookie: keys } }), mint };
}

describe('session cookie verification', () => {
  it('accepts a valid cookie and lower-cases email', async () => {
    const { auth, mint } = await setup();
    expect(await auth.verifySessionCookie(await mint())).toMatchObject({ uid: 'uid1', email: 'owner@example.com' });
  });
  it.each([['wrong issuer', { iss: 'https://evil.example' }], ['wrong audience', { aud: 'other' }], ['no email', { email: null }]])('rejects %s', async (_n, o) => {
    const { auth, mint } = await setup(); await expect(auth.verifySessionCookie(await mint(o))).rejects.toBeInstanceOf(AuthError);
  });
  it('rejects expired and tampered tokens', async () => {
    const { auth, mint } = await setup();
    await expect(auth.verifySessionCookie(await mint({ exp: '-1m', iat: Math.floor(Date.now() / 1000) - 7200 }))).rejects.toMatchObject({ code: 'expired' });
    const t = await mint(); const bad = t.slice(0, -4) + (t.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    await expect(auth.verifySessionCookie(bad)).rejects.toMatchObject({ code: 'invalid' });
  });
  it('rejects alg=none forgeries', async () => {
    const { auth } = await setup(); const b = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '');
    await expect(auth.verifySessionCookie(`${b({ alg: 'none' })}.${b({ sub: 'x', email: 'a@b.c', iss: `https://session.firebase.google.com/${PROJECT}`, aud: PROJECT, exp: 9e9 })}.`)).rejects.toBeInstanceOf(AuthError);
  });
});

describe('authorize', () => {
  const u = { uid: 'uid1', email: 'owner@example.com', emailVerified: true, authTime: 1, iat: 1000 };
  it('requires a provisioned, enabled, matching account', () => {
    expect(() => authorize(u, null)).toThrow(/not provisioned/);
    expect(() => authorize(u, { email: 'owner@example.com', role: 'owner', disabled: true })).toThrow(/disabled/);
    expect(() => authorize(u, { email: 'someone@else.com', role: 'owner' })).toThrow(/mismatch/);
    expect(authorize(u, { email: 'owner@example.com', role: 'editor' }).role).toBe('editor');
  });
  it('revokes sessions issued before sessionsValidAfter', () => {
    expect(() => authorize(u, { email: 'owner@example.com', role: 'owner', sessionsValidAfter: 2000 })).toThrow(/revoked/);
    expect(authorize(u, { email: 'owner@example.com', role: 'owner', sessionsValidAfter: 1000 }).uid).toBe('uid1');
  });
});

describe('signed tickets', () => {
  it('round-trips, expires and rejects tampering', async () => {
    const t = await sign('s3cret', { id: 'a', size: 5 }, 60, 0);
    expect(await unsign('s3cret', t, 30_000)).toMatchObject({ id: 'a' });
    expect(await unsign('s3cret', t, 61_000)).toBeNull();
    expect(await unsign('other', t, 1000)).toBeNull();
    expect(await unsign('s3cret', t.replace(/^./, 'Z'), 1000)).toBeNull();
  });
});
