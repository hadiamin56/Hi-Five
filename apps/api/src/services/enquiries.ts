import { EnquiryInput, type Enquiry, type EnquiryStatus } from '@hifive/contracts';
import { HttpError, E } from '../errors';
import type { Actor, Deps } from '../types';
import { audit, b64, need } from './guard';

export const RETENTION_DAYS = 548; // ~18 months; Firestore TTL policy deletes by `expireAt`

async function hashIp(ip: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)); return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join(''); }

/** Fixed-window limiter on KV. KV is eventually consistent so this is a soft limit; pair with a Cloudflare WAF rate rule. */
export async function rateLimit(d: Deps, bucket: string, ip: string, limit: number, windowSec: number) {
  const key = `rl:${bucket}:${await hashIp(ip)}:${Math.floor(d.now().getTime() / 1000 / windowSec)}`;
  const n = Number((await d.kv.get(key)) ?? 0);
  if (n >= limit) throw new HttpError('rate_limited', 'Too many requests. Please wait a minute and try again.');
  await d.kv.put(key, String(n + 1), { expirationTtl: Math.max(60, windowSec * 2) });
}

export async function createEnquiry(d: Deps, body: unknown, ip: string) {
  await rateLimit(d, 'enquiry', ip, 5, 600);
  const r = EnquiryInput.safeParse(body);
  if (!r.success) { if ((body as { website?: string } | null)?.website) return { ok: true }; throw new HttpError('validation_failed', 'Please check the form', r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))); }
  if (!(await d.turnstile(r.data.turnstileToken, ip))) throw new HttpError('bad_request', 'Human verification failed. Please retry.');
  const id = d.uid(); const now = d.now(); const { turnstileToken: _t, website: _w, ...data } = r.data;
  await d.store.set(`enquiries/${id}`, { ...data, id, status: 'new', createdAt: now.toISOString(), updatedAt: now.toISOString(), expireAt: new Date(now.getTime() + RETENTION_DAYS * 864e5) } as never);
  return { ok: true };
}

export async function listEnquiries(d: Deps, a: Actor, q: { status?: EnquiryStatus; q?: string; cursor?: string; limit?: number; dir?: 'asc' | 'desc' }) {
  need(a, 'enquiries:read');
  const limit = Math.min(q.limit ?? 25, 100); const dir = q.dir ?? 'desc';
  const startAfter = q.cursor ? b64.dec<unknown[]>(q.cursor) ?? undefined : undefined;
  const rows = await d.store.query('enquiries', { where: q.status ? [['status', '==', q.status]] : [], orderBy: [['createdAt', dir], ['id', 'asc']], limit: q.q ? 200 : limit + 1, startAfter });
  const needle = q.q?.trim().toLowerCase();
  const all = rows.map((r) => r.data as unknown as Enquiry);
  const filtered = needle ? all.filter((e) => `${e.name} ${e.phone} ${e.email ?? ''} ${e.message}`.toLowerCase().includes(needle)) : all;
  const items = filtered.slice(0, limit); const last = items.at(-1);
  return { items, nextCursor: filtered.length > limit && last ? b64.enc([last.createdAt, last.id]) : null };
}
export async function setEnquiryStatus(d: Deps, a: Actor, id: string, status: EnquiryStatus) {
  need(a, 'enquiries:write'); if (!(await d.store.get(`enquiries/${id}`))) throw E.notFound('Enquiry');
  await d.store.update(`enquiries/${id}`, { status, updatedAt: d.now().toISOString() }); await audit(d, a, 'enquiry.status', id, { status }); return { id, status };
}
export async function eraseEnquiry(d: Deps, a: Actor, id: string) {
  need(a, 'users:manage'); await d.store.delete(`enquiries/${id}`); await audit(d, a, 'enquiry.erase', id); return { deleted: id };
}

/** Spreadsheet formula-injection defence: neutralise leading = + - @ TAB CR, then RFC4180-quote. */
export const csvCell = (v: unknown) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
export async function exportCsv(d: Deps, a: Actor) {
  need(a, 'enquiries:export');
  const rows = await d.store.query('enquiries', { orderBy: [['createdAt', 'desc'], ['id', 'asc']], limit: 5000 });
  const cols = ['createdAt', 'status', 'name', 'phone', 'email', 'topic', 'productId', 'message'] as const;
  await audit(d, a, 'enquiry.export', `${rows.length} rows`);
  return [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r.data[c])).join(','))].join('\r\n');
}
