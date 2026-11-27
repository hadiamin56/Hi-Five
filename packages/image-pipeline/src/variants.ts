/**
 * Responsive image variant policy. Shared by the generator, the upload processor
 * (Node environment, NOT Workers: Sharp needs native binaries) and the storefront <Picture>.
 */
export const WIDTHS = [320, 480, 640, 800, 1200, 1600] as const;
export type Width = (typeof WIDTHS)[number];

export const variantPath = (id: string, w: number, ext: 'webp' | 'jpg') => `/media/${id}-${w}.${ext}`;

export function srcset(id: string, ext: 'webp' | 'jpg', max = 1600): string {
  return WIDTHS.filter((w) => w <= max).map((w) => `${variantPath(id, w, ext)} ${w}w`).join(', ');
}

/** Magic-byte sniffing: authoritative file-type check independent of client MIME. */
export function sniff(buf: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45) return 'webp';
  return null;
}

export const LIMITS = { maxBytes: 12 * 1024 * 1024, minSide: 600, maxSide: 8000 } as const;
