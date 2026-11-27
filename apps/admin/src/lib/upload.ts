import type { MediaAsset } from '@hifive/contracts';
import { API, api } from './api';

const OK = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 12 * 1024 * 1024; const MAX_SIDE = 8000;

/** Only touch the file when the server would reject it; otherwise the ORIGINAL is uploaded untouched and kept in R2. */
async function prepare(file: File): Promise<File> {
  if (!OK.includes(file.type)) throw new Error('Use a JPEG, PNG or WebP photo.');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('That file could not be read as an image.'); });
  if (file.size <= MAX_BYTES && Math.max(bmp.width, bmp.height) <= MAX_SIDE) { bmp.close(); return file; }
  const scale = Math.min(1, 4000 / Math.max(bmp.width, bmp.height)); const c = new OffscreenCanvas(Math.round(bmp.width * scale), Math.round(bmp.height * scale));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
  if (blob.size > MAX_BYTES) throw new Error('Photo is still too large after resizing.');
  return new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' });
}

export async function uploadPhoto(file: File, onProgress?: (pct: number) => void): Promise<MediaAsset> {
  const f = await prepare(file);
  const t = await api<{ uploadPath: string }>('/v1/admin/media/uploads', { method: 'POST', body: { filename: f.name, contentType: f.type, size: f.size } });
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(); x.open('PUT', API + t.uploadPath); x.withCredentials = true; x.setRequestHeader('x-hf-csrf', '1');
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    x.onload = () => { const j = (() => { try { return JSON.parse(x.responseText); } catch { return null; } })(); x.status < 300 ? resolve(j) : reject(new Error(j?.error?.message ?? `Upload failed (${x.status})`)); };
    x.onerror = () => reject(new Error('Network error during upload')); x.send(f);
  });
}
