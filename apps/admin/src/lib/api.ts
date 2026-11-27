export const API = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
export const STOREFRONT = (import.meta.env.VITE_STOREFRONT_ORIGIN as string | undefined) ?? location.origin;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
type Opts = { method?: string; body?: unknown; signal?: AbortSignal; raw?: BodyInit };

/** Cookie auth (HttpOnly, SameSite=Strict) + CSRF header; no token ever touches JS or storage. */
export async function api<T = unknown>(path: string, o: Opts = {}): Promise<T> {
  const res = await fetch(API + path, {
    method: o.method ?? 'GET', credentials: 'include', signal: o.signal,
    headers: { 'x-hf-csrf': '1', ...(o.body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body)),
  });
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  const data = type.includes('json') ? await res.json().catch(() => null) : await res.text();
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    if (res.status === 401 && !path.startsWith('/v1/auth/')) window.dispatchEvent(new Event('hf:unauthorized'));
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? `Request failed (${res.status})`, e?.details);
  }
  return data as T;
}
export const newKey = () => crypto.randomUUID();
