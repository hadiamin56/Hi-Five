import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const pub = root('apps/storefront/public/');
const CREAM = { r: 244, g: 241, b: 230, alpha: 1 };
await mkdir(pub + 'brand', { recursive: true });

// Logo cut-outs (transparent PNG made once from the supplied JPG) → web formats
for (const n of ['logo-full', 'emblem', 'lockup']) {
  const src = await readFile(root(`assets/logo/${n}.png`));
  await writeFile(`${pub}brand/${n}.png`, await sharp(src).png({ compressionLevel: 9 }).toBuffer());
  await writeFile(`${pub}brand/${n}.webp`, await sharp(src).webp({ quality: 92 }).toBuffer());
}

// App icons: emblem centred on cream. Maskable keeps the emblem inside the 80% safe zone.
const emblem = await readFile(root('assets/logo/emblem.png'));
async function icon(size: number, pad: number, file: string) {
  const inner = Math.round(size * (1 - 2 * pad));
  const e = await sharp(emblem).resize({ width: inner, height: inner, fit: 'inside' }).toBuffer();
  await writeFile(pub + file, await sharp({ create: { width: size, height: size, channels: 4, background: CREAM } }).composite([{ input: e, gravity: 'centre' }]).png({ compressionLevel: 9 }).toBuffer());
}
await icon(512, 0.1, 'icon-512.png'); await icon(192, 0.1, 'icon-192.png'); await icon(180, 0.12, 'apple-touch-icon.png'); await icon(32, 0.04, 'favicon-32.png'); await icon(512, 0.2, 'icon-maskable-512.png');
await writeFile(pub + 'favicon.ico', await sharp(pub + 'favicon-32.png').resize(32, 32).png().toBuffer()); // modern browsers accept PNG in .ico

// Open Graph card 1200x630: hero photo, soft cream panel, full logo.
const photo = await readFile(root('assets/photos/01_high_density_apple_orchard.jpg'));
const bg = await sharp(photo).resize(1200, 630, { fit: 'cover' }).blur(0.6).toBuffer();
const logo = await sharp(await readFile(root('assets/logo/logo-full.png'))).resize({ height: 330 }).toBuffer();
const panel = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect x="48" y="48" width="560" height="534" rx="28" fill="#F4F1E6"/></svg>`);
await writeFile(pub + 'og-default.jpg', await sharp(bg).composite([{ input: panel }, { input: logo, left: 48 + Math.round((560 - (await sharp(logo).metadata()).width!) / 2), top: 48 + 102 }]).jpeg({ quality: 86, mozjpeg: true }).toBuffer());
console.log('brand assets written');
