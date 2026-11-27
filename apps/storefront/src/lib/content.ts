import { Content, toPublic } from '@hifive/contracts';
import { defaultContent } from '@hifive/contracts/defaults';

let cache: Promise<Content> | undefined;

/**
 * Build-time content source. CONTENT_SNAPSHOT_URL points at the immutable published snapshot
 * (R2 via the API). Any fetch/validation failure FAILS THE BUILD so the previous deployment stays live
 * (atomic activation: never ship a half-valid site). Without the var we use in-code defaults (dev/CI).
 */
export function loadContent(): Promise<Content> {
  cache ??= (async () => {
    const url = process.env.CONTENT_SNAPSHOT_URL;
    if (!url) return toPublic(defaultContent);
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Snapshot fetch failed: ${res.status}`);
    return toPublic(Content.parse(await res.json()));
  })();
  return cache;
}
