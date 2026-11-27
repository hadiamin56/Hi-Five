import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { dimensions, sniff, srcset } from '../src/variants.ts';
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
  it('srcset lists widths', () => expect(srcset('a', 'webp', 800)).toBe('/media/a-320.webp 320w, /media/a-480.webp 480w, /media/a-640.webp 640w, /media/a-800.webp 800w'));
  it('rejects non-images and tiny images', async () => {
    await expect(processImage('x', new TextEncoder().encode('hello'))).rejects.toThrow();
    const tiny = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    await expect(processImage('x', tiny)).rejects.toThrow(/dimensions/);
  });
  it('produces webp + jpg variants', async () => {
    const big = await sharp({ create: { width: 1300, height: 900, channels: 3, background: '#2a6' } }).jpeg().toBuffer();
    const r = await processImage('ok', big);
    expect(r.files.some((f) => f.name === 'ok-1200.webp')).toBe(true);
    expect(r.files.some((f) => f.name === 'ok-1600.jpg')).toBe(false);
  });
});
