import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ART, renderArt, SIZE } from './art.ts';
import { processImage } from './process.ts';

const out = fileURLToPath(new URL('../../../apps/storefront/public/media/', import.meta.url));
const originals = fileURLToPath(new URL('../../../assets/originals/', import.meta.url));
await mkdir(out, { recursive: true });
const withBrand = !process.argv[2];
await mkdir(originals, { recursive: true });

const only = process.argv[2];
for (const spec of ART) {
  if (only && spec.id !== only) continue;
  const [w, h] = SIZE[spec.o];
  const scale = spec.o === 'landscape' ? 2400 / w : 1500 / w;
  const master = await sharp(Buffer.from(renderArt(spec)), { density: 72 * scale }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  await writeFile(`${originals}${spec.id}.jpg`, master); // original preserved; derivatives served
  const res = await processImage(spec.id, master);
  await Promise.all(res.files.map((f) => writeFile(out + f.name, f.data)));
  console.log(spec.id, `${w}x${h}`, res.files.length, 'variants');
}
if (withBrand) await import('./brand.ts');
