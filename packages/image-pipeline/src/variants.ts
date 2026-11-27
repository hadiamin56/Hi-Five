/**
 * Responsive image variant policy. Shared by the generator, the upload processor
 * (Node environment, NOT Workers: Sharp needs native binaries) and the storefront <Picture>.
 */
export const WIDTHS = [320, 480, 640, 800, 1200, 1600] as const;
export type Width = (typeof WIDTHS)[number];

export const variantPath = (id: string, w: number, ext: 'webp' | 'jpg') => `/media/${id}-${w}.${ext}`;

/**
 * Variant widths for a photo of native width `native`: the standard ladder below it plus the native width itself.
 * Never upscales, so the site can never reference a variant that was not generated.
 */
export function widthsFor(native: number, max = 1600): number[] {
  const cap = Math.min(native, max);
  return [...WIDTHS.filter((w) => w < cap), cap];
}

/** Smallest generated variant that is at least `target` px wide (or the largest available). For thumbnails. */
export const pickWidth = (native: number, target: number): number => { const w = widthsFor(native); return w.find((x) => x >= target) ?? w.at(-1)!; };

export function srcset(id: string, ext: 'webp' | 'jpg', native: number, max = 1600): string {
  return widthsFor(native, max).map((w) => `${variantPath(id, w, ext)} ${w}w`).join(', ');
}

/** Magic-byte sniffing: authoritative file-type check independent of client MIME. */
export function sniff(buf: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45) return 'webp';
  return null;
}

export const LIMITS = { maxBytes: 12 * 1024 * 1024, minSide: 600, maxSide: 8000 } as const;

/** Pure-JS header parsing so Workers can validate dimensions authoritatively without Sharp. */
export function dimensions(b: Uint8Array): { width: number; height: number } | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const kind = sniff(b);
  try {
    if (kind === 'png') return { width: dv.getUint32(16), height: dv.getUint32(20) };
    if (kind === 'jpeg') {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1]!;
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
        i += 2 + dv.getUint16(i + 2);
      }
      return null;
    }
    if (kind === 'webp') {
      const t = String.fromCharCode(b[12]!, b[13]!, b[14]!, b[15]!);
      if (t === 'VP8X') return { width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)) };
      if (t === 'VP8 ') return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
      if (t === 'VP8L') { const v = dv.getUint32(21, true); return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 }; }
    }
  } catch { /* truncated */ }
  return null;
}
export const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' } as const;
export const MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
