import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const pub = fileURLToPath(new URL('../../../apps/storefront/public/', import.meta.url));
const GREEN = '#1E4D2B', RED = '#B8322A', CREAM = '#F5F0E3';

const leaf = (ang: number, fill: string, len = 30) =>
  `<g transform="translate(32 56) rotate(${ang})"><path d="M0 0 C ${-len * 0.2} ${-len * 0.3}, ${-len * 0.17} ${-len * 0.75}, 0 ${-len} C ${len * 0.17} ${-len * 0.75}, ${len * 0.2} ${-len * 0.3}, 0 0Z" fill="${fill}"/><path d="M0 -3 V ${-len * 0.8}" stroke="${CREAM}" stroke-opacity=".55" stroke-width="1.2"/></g>`;

/** Five leaves fanned like an open hand ("Hi-Five"); the thumb leaf is apple red. */
export const markInner = (g = GREEN, r = RED) => leaf(-80, r, 26) + leaf(-42, g, 33) + leaf(-14, g, 38) + leaf(14, g, 38) + leaf(42, g, 33)
  + `<path d="M26 56 h12" stroke="${g}" stroke-width="3" stroke-linecap="round"/>`;
export const markSvg = (bg?: string, g = GREEN, r = RED) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${bg ? `<rect width="64" height="64" rx="14" fill="${bg}"/>` : ''}${markInner(g, r)}</svg>`;

async function png(svg: string, size: number, file: string) {
  await writeFile(pub + file, await sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer());
}

await mkdir(pub + 'brand', { recursive: true });
await writeFile(pub + 'favicon.svg', markSvg(CREAM));
await writeFile(pub + 'brand/mark.svg', markSvg());
await writeFile(pub + 'brand/logo.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 64" width="330" height="64">${markSvg().replace(/<\/?svg[^>]*>/g, '')}<text x="72" y="34" font-family="Georgia,serif" font-size="30" font-weight="600" fill="${GREEN}">Hi-Five</text><text x="73" y="54" font-family="Arial,sans-serif" font-size="12" letter-spacing="3.2" fill="${RED}">AGRO SKILLS</text></svg>`);
await png(markSvg(CREAM), 32, 'favicon-32.png');
await png(markSvg(CREAM), 180, 'apple-touch-icon.png');
await png(markSvg(CREAM), 192, 'icon-192.png');
await png(markSvg(CREAM), 512, 'icon-512.png');
// Maskable: full-bleed background, mark within the 80% safe zone.
await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${CREAM}"/><g transform="translate(6.4 6.4) scale(.8)">${markInner()}</g></svg>`, 512, 'icon-maskable-512.png');

const hero = await sharp(fileURLToPath(new URL('../../../assets/originals/hero-orchard.jpg', import.meta.url))).resize(1200, 630, { fit: 'cover' }).toBuffer();
const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#123320" stop-opacity=".92"/><stop offset=".65" stop-color="#123320" stop-opacity=".25"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/><g transform="translate(64 64) scale(1.6)">${markInner(CREAM, '#F08A7E')}</g><text x="64" y="330" font-family="Georgia,serif" font-size="68" font-weight="700" fill="${CREAM}">Hi-Five Agro Skills</text><text x="64" y="392" font-family="Georgia,serif" font-size="34" fill="${CREAM}" fill-opacity=".9">HD &amp; UHD fruit plants · turnkey orchards</text><text x="64" y="560" font-family="Arial,sans-serif" font-size="26" letter-spacing="2" fill="${CREAM}" fill-opacity=".85">SOPORE · BARAMULLA · KASHMIR</text></svg>`;
await writeFile(pub + 'og-default.jpg', await sharp(hero).composite([{ input: Buffer.from(overlay) }]).jpeg({ quality: 84, mozjpeg: true }).toBuffer());
console.log('brand assets written');
