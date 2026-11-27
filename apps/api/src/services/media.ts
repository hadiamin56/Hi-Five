import { UploadRequest, type MediaAsset } from '@hifive/contracts';
import { sign, unsign } from '@hifive/auth';
import { EXT, LIMITS, MIME, dimensions, sniff } from '@hifive/image-pipeline';
import { PATHS } from '@hifive/publishing';
import { HttpError, E } from '../errors';
import type { Actor, Deps } from '../types';
import { audit, b64, need } from './guard';

const TICKET_TTL = 600;
export function collectImageIds(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => collectImageIds(x, out));
  else if (v && typeof v === 'object') { const o = v as Record<string, unknown>; if (typeof o.id === 'string' && typeof o.alt === 'string' && typeof o.width === 'number') out.add(o.id); Object.values(o).forEach((x) => collectImageIds(x, out)); }
  return out;
}

export async function requestUpload(d: Deps, a: Actor, body: unknown, origin: string) {
  need(a, 'media:write');
  const r = UploadRequest.safeParse(body); if (!r.success) throw new HttpError('validation_failed', 'Unsupported upload', r.error.issues);
  const id = `m-${d.uid().replace(/-/g, '').slice(0, 12)}`; // server-generated: no collisions, no path tricks
  const ticket = await sign(d.env.UPLOAD_SIGNING_SECRET, { id, ct: r.data.contentType, size: r.data.size, by: a.email, name: r.data.filename.replace(/[^\w.\- ]/g, '_').slice(0, 160) }, TICKET_TTL, d.now().getTime());
  return { id, uploadUrl: `${origin}/v1/admin/media/upload/${ticket}`, expiresInSec: TICKET_TTL };
}

/** Authoritative validation: size, magic bytes vs declared type, and decoded dimensions. Never trusts the client. */
export async function receiveUpload(d: Deps, a: Actor, ticket: string, bytes: Uint8Array) {
  need(a, 'media:write');
  const t = await unsign<{ id: string; ct: keyof typeof EXT_BY_MIME; size: number; by: string; name: string }>(d.env.UPLOAD_SIGNING_SECRET, ticket, d.now().getTime());
  if (!t || t.by !== a.email) throw new HttpError('unauthorized', 'Upload ticket is invalid or expired');
  if (await d.store.get(`media/${t.id}`)) throw E.conflict('Ticket already used');
  if (bytes.byteLength !== t.size || bytes.byteLength > LIMITS.maxBytes) throw new HttpError('bad_request', 'File size does not match the declared size');
  const kind = sniff(bytes); if (!kind || MIME[kind] !== t.ct) throw new HttpError('bad_request', 'File content does not match its declared type');
  const dim = dimensions(bytes);
  if (!dim || Math.min(dim.width, dim.height) < LIMITS.minSide || Math.max(dim.width, dim.height) > LIMITS.maxSide) throw new HttpError('bad_request', `Image must be between ${LIMITS.minSide}px and ${LIMITS.maxSide}px`);
  const ext = EXT[kind];
  await d.media.put(`originals/${t.id}.${ext}`, bytes, t.ct); // original is preserved untouched
  const at = d.now().toISOString();
  const asset: MediaAsset = { id: t.id, filename: t.name, contentType: t.ct, bytes: bytes.byteLength, width: dim.width, height: dim.height, alt: '', caption: '', tags: [], status: 'processing', createdAt: at, createdBy: a.email };
  await d.store.transaction(async (tx) => {
    tx.set(`media/${t.id}`, asset as never);
    tx.set(PATHS.outbox(`media-${t.id}`), { type: 'media.uploaded', payload: { id: t.id, ext }, status: 'pending', attempts: 0, nextAttemptAt: at, createdAt: at, lastError: null });
  });
  await audit(d, a, 'media.upload', t.id, { bytes: bytes.byteLength });
  return asset;
}
const EXT_BY_MIME = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1 } as const;

export async function completeProcessing(d: Deps, id: string, width: number, height: number) {
  const m = await d.store.get(`media/${id}`); if (!m) throw E.notFound('Media');
  await d.store.update(`media/${id}`, { status: 'ready', width, height });
}

export async function listMedia(d: Deps, a: Actor, q: { q?: string; cursor?: string; limit?: number }) {
  need(a, 'media:write');
  const limit = Math.min(q.limit ?? 30, 100); const startAfter = q.cursor ? b64.dec<unknown[]>(q.cursor) ?? undefined : undefined;
  const rows = await d.store.query('media', { orderBy: [['createdAt', 'desc'], ['id', 'asc']], limit: limit + 1, startAfter });
  const needle = q.q?.toLowerCase(); const all = rows.map((r) => r.data as unknown as MediaAsset);
  const items = (needle ? all.filter((m) => `${m.filename} ${m.alt} ${m.tags.join(' ')}`.toLowerCase().includes(needle)) : all).slice(0, limit);
  const last = all[limit - 1]; return { items, nextCursor: all.length > limit && last ? b64.enc([last.createdAt, last.id]) : null };
}
export async function patchMedia(d: Deps, a: Actor, id: string, patch: Partial<Pick<MediaAsset, 'alt' | 'caption' | 'tags'>>) {
  need(a, 'media:write'); if (!(await d.store.get(`media/${id}`))) throw E.notFound('Media');
  await d.store.update(`media/${id}`, patch as never); await audit(d, a, 'media.update', id); return d.store.get(`media/${id}`);
}
export async function usage(d: Deps, id: string) {
  const [draft, state] = await Promise.all([d.store.get(PATHS.draft), d.store.get(PATHS.state)]);
  const prods = await d.store.query('products'); const refs: string[] = [];
  if (draft && collectImageIds(draft.content).has(id)) refs.push('draft content');
  if (prods.some((p) => collectImageIds(p.data).has(id))) refs.push('products');
  if (state) { const raw = await d.snapshots.get(state.activeKey as string); if (raw && collectImageIds(JSON.parse(raw)).has(id)) refs.push('published site'); }
  return refs;
}
export async function deleteMedia(d: Deps, a: Actor, id: string) {
  need(a, 'media:delete');
  const m = (await d.store.get(`media/${id}`)) as MediaAsset | null; if (!m) throw E.notFound('Media');
  const refs = await usage(d, id); if (refs.length) throw new HttpError('conflict', `Still used by: ${refs.join(', ')}`, { references: refs });
  await d.media.delete(`originals/${id}.${m.contentType === 'image/png' ? 'png' : m.contentType === 'image/webp' ? 'webp' : 'jpg'}`);
  await d.store.delete(`media/${id}`); await audit(d, a, 'media.delete', id); return { deleted: id };
}
