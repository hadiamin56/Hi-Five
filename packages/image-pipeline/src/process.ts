import sharp from 'sharp';
import { LIMITS, sniff, widthsFor } from './variants.ts';

export interface Processed { id: string; width: number; height: number; files: { name: string; data: Buffer }[]; }

/** Validate + derive variants. Runs in Node (CI job / processing service), never in a Worker. */
export async function processImage(id: string, input: Uint8Array, opts: { minSide?: number } = {}): Promise<Processed> {
  if (input.byteLength > LIMITS.maxBytes) throw new Error('File too large');
  if (!sniff(input)) throw new Error('Unsupported file signature');
  const base = sharp(input, { failOn: 'error', limitInputPixels: LIMITS.maxSide * LIMITS.maxSide }).rotate();
  const meta = await base.metadata();
  const { width = 0, height = 0 } = meta;
  if (Math.min(width, height) < (opts.minSide ?? LIMITS.minSide) || Math.max(width, height) > LIMITS.maxSide) throw new Error('Image dimensions out of range');
  const files: Processed['files'] = [];
  for (const w of widthsFor(width)) {
    const r = base.clone().resize({ width: w, withoutEnlargement: true });
    files.push({ name: `${id}-${w}.webp`, data: await r.clone().webp({ quality: 78, effort: 5 }).toBuffer() });
    files.push({ name: `${id}-${w}.jpg`, data: await r.clone().jpeg({ quality: 80, mozjpeg: true }).toBuffer() }); // metadata (EXIF/GPS) stripped by default
  }
  return { id, width, height, files };
}
