import type { Content } from '@hifive/contracts';
export function collectImages(c: unknown, out = new Map<string, { id: string; width: number; height: number; alt: string }>()) {
  if (Array.isArray(c)) c.forEach((x) => collectImages(x, out));
  else if (c && typeof c === 'object') { const o = c as Record<string, unknown>; if (typeof o.id === 'string' && typeof o.alt === 'string' && typeof o.width === 'number') out.set(o.id, { id: o.id, width: o.width, height: o.height as number, alt: o.alt }); Object.values(o).forEach((x) => collectImages(x, out)); }
  return [...out.values()];
}
import { pickWidth, variantPath } from '@hifive/image-pipeline';
/** Thumbnail URL that always exists, whatever the photo's native size. */
export const thumb = (id: string, native: number, target = 320, ext: 'jpg' | 'webp' = 'jpg') => variantPath(id, pickWidth(native, target), ext);
export type { Content };
