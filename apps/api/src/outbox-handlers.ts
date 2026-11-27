import type { Handler } from '@hifive/publishing';
import { PATHS, type SiteState } from '@hifive/publishing';
import { sign } from '@hifive/auth';
import type { Deps } from './types';

const post = async (url: string, init: RequestInit) => { const r = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error(`${new URL(url).host} responded ${r.status}`); };

/**
 * Every handler is idempotent (at-least-once delivery):
 *  - KV pointer write is a pure overwrite keyed by version (never moves backwards);
 *  - rebuild webhook carries the version so duplicate triggers collapse into one build.
 */
export const handlers = (d: Deps): Record<string, Handler> => ({
  'snapshot.published': async (e) => {
    const version = Number(e.payload.version);
    const state = (await d.store.get(PATHS.state)) as SiteState | null;
    if (state && state.activeVersion > version) return; // superseded: nothing to do
    await d.kv.put('public:manifest', JSON.stringify({ version, key: e.payload.key, contentHash: e.payload.hash, publishedAt: state?.publishedAt ?? d.now().toISOString() }));
    if (d.env.REBUILD_WEBHOOK_URL) await post(d.env.REBUILD_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/vnd.github+json', ...(d.env.REBUILD_WEBHOOK_TOKEN ? { authorization: `Bearer ${d.env.REBUILD_WEBHOOK_TOKEN}`, 'user-agent': 'hifive-publisher' } : {}) }, body: JSON.stringify({ event_type: 'content-published', client_payload: { version } }) });
  },
  'media.uploaded': async (e) => {
    if (!d.env.IMAGE_SERVICE_URL) throw new Error('IMAGE_SERVICE_URL not configured');
    const ticket = await sign(d.env.INTERNAL_SECRET, { id: e.payload.id, ext: e.payload.ext }, 300);
    await post(`${d.env.IMAGE_SERVICE_URL}/process`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ticket}` }, body: JSON.stringify({ id: e.payload.id, ext: e.payload.ext }) });
  },
});
