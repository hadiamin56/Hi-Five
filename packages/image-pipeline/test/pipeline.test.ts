import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { dimensions, sniff, srcset, widthsFor } from '../src/variants.ts';
import { processImage } from '../src/process.ts';

describe('variants', () => {
  it('sniffs by signature, not extension', async () => {
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).png().toBuffer();
    expect(sniff(png)).toBe('png');
    expect(sniff(new TextEncoder().encode('<script>alert(1)</script>'))).toBeNull();
  });
  it('reads dimensions from headers for png/jpeg/webp', async () => {
    const mk = (f: 'png' | 'jpeg' | 'webp') => sharp({ create: { width: 640, height: 480, channels: 3, background: '#2a6' } })[f]().toBuffer();
    for (const f of ['png', 'jpeg', 'webp'] as const) expect(dimensions(await mk(f))).toEqual({ width: 640, height: 480 });
  });
  it('widths never exceed the native size and always include it', () => { expect(widthsFor(615)).toEqual([320, 480, 615]); expect(widthsFor(300)).toEqual([300]); expect(widthsFor(4000)).toEqual([320, 480, 640, 800, 1200, 1600]); expect(srcset('a', 'webp', 615)).toBe('/media/a-320.webp 320w, /media/a-480.webp 480w, /media/a-615.webp 615w'); });
  it('rejects non-images and tiny images', async () => {
    await expect(processImage('x', new TextEncoder().encode('hello'))).rejects.toThrow();
    const tiny = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    await expect(processImage('x', tiny)).rejects.toThrow(/dimensions/);
  });
  it('produces webp + jpg variants', async () => {
    const big = await sharp({ create: { width: 1300, height: 900, channels: 3, background: '#2a6' } }).jpeg().toBuffer();
    const r = await processImage('ok', big);
    expect(r.files.some((f) => f.name === 'ok-1200.webp')).toBe(true);
    expect(r.files.some((f) => f.name === 'ok-1300.jpg')).toBe(true); expect(r.files.some((f) => f.name === 'ok-1600.jpg')).toBe(false);
  });
});

describe('thumbnails', () => {
  it('pickWidth always returns a width that was generated', async () => {
    const { pickWidth, widthsFor } = await import('../src/variants.ts');
    for (const native of [281, 300, 366, 615, 1000, 5000]) for (const target of [96, 320, 480, 800]) expect(widthsFor(native)).toContain(pickWidth(native, target));
  });
});
