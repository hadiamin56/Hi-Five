import { SignJWT, importPKCS8 } from 'jose';

export interface ServiceAccount { client_email: string; private_key: string; project_id: string }
export const parseServiceAccount = (json: string): ServiceAccount => {
  const sa = JSON.parse(json) as ServiceAccount;
  if (!sa.client_email || !sa.private_key || !sa.project_id) throw new Error('Invalid service account JSON');
  return sa;
};

const cache = new Map<string, { token: string; exp: number }>();

/** OAuth2 access token for a service account (JWT bearer grant), cached per isolate until 60s before expiry. */
export async function accessToken(sa: ServiceAccount, scope: string, fetchFn: typeof fetch = fetch): Promise<string> {
  const k = `${sa.client_email}|${scope}`; const hit = cache.get(k);
  if (hit && hit.exp - 60_000 > Date.now()) return hit.token;
  const key = await importPKCS8(sa.private_key, 'RS256');
  const jwt = await new SignJWT({ scope }).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuer(sa.client_email).setSubject(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('55m').sign(key);
  const res = await fetchFn('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Google token exchange failed: ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cache.set(k, { token: j.access_token, exp: Date.now() + j.expires_in * 1000 });
  return j.access_token;
}
export const SCOPES = { firestore: 'https://www.googleapis.com/auth/datastore', identity: 'https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform' } as const;
