/** HMAC helpers for short-lived upload tickets and internal service callbacks. */
const enc = new TextEncoder();
const b64u = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function key(secret: string) { return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); }
export async function sign(secret: string, payload: Record<string, unknown>, ttlSec: number, now = Date.now()): Promise<string> {
  const body = b64u(enc.encode(JSON.stringify({ ...payload, exp: Math.floor(now / 1000) + ttlSec })).buffer as ArrayBuffer);
  return `${body}.${b64u(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(body)))}`;
}
export async function unsign<T extends Record<string, unknown>>(secret: string, token: string, now = Date.now()): Promise<T | null> {
  const [body, mac] = token.split('.'); if (!body || !mac) return null;
  const expect = b64u(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(body)));
  if (expect.length !== mac.length) return null;
  let diff = 0; for (let i = 0; i < mac.length; i++) diff |= expect.charCodeAt(i) ^ mac.charCodeAt(i); // constant-time compare
  if (diff) return null;
  try { const p = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/'))) as T & { exp: number }; return p.exp * 1000 > now ? p : null; } catch { return null; }
}
