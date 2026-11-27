import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PHOTOS } from './photos.ts';
import { processImage } from './process.ts';

const root = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const out = root('apps/storefront/public/media/');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const { id, file } of PHOTOS) {
  const original = await readFile(root(`assets/photos/${file}`)); // originals stay untouched in assets/photos
  const res = await processImage(id, original, { minSide: 200 }); // client photos are small; the admin upload gate stays at 600px
  await Promise.all(res.files.map((f) => writeFile(out + f.name, f.data)));
  console.log(id.padEnd(22), `${res.width}x${res.height}`, `${res.files.length} files`);
}
await import('./brand.ts');
