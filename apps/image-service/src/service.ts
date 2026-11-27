import { unsign } from '@hifive/auth';
import { processImage } from '@hifive/image-pipeline/process';

export interface Storage { get(key: string): Promise<Uint8Array>; put(key: string, body: Uint8Array, contentType: string): Promise<void> }
export interface Deps { storage: Storage; secret: string; complete: (id: string, w: number, h: number) => Promise<void>; now?: () => number }

/**
 * POST /process {id, ext}  Authorization: Bearer <HMAC ticket minted by the API outbox handler>.
 * Idempotent: variants are deterministic, so a retried event simply rewrites identical objects.
 * Originals are NEVER modified; derivatives are written to variants/ with immutable cache headers upstream.
 */
export async function handle(d: Deps, req: { method: string; url: string; auth: string; body: unknown }): Promise<{ status: number; json: unknown }> {
  if (req.method !== 'POST' || req.url !== '/process') return { status: 404, json: { error: 'not_found' } };
  const t = await unsign<{ id: string; ext: string }>(d.secret, req.auth.replace(/^Bearer /, ''), d.now?.());
  const b = req.body as { id?: string; ext?: string } | null;
  if (!t || !b || t.id !== b.id || t.ext !== b.ext) return { status: 401, json: { error: 'unauthorized' } };
  if (!/^m-[a-f0-9]{12}$/.test(t.id) || !['jpg', 'png', 'webp'].includes(t.ext)) return { status: 400, json: { error: 'bad_request' } };
  const original = await d.storage.get(`originals/${t.id}.${t.ext}`);
  const out = await processImage(t.id, original); // re-validates signature, size and dimensions with the real decoder
  for (const f of out.files) await d.storage.put(`variants/${f.name}`, f.data, f.name.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
  await d.complete(t.id, out.width, out.height);
  return { status: 200, json: { id: t.id, variants: out.files.length } };
}
