import { sign } from '@hifive/auth';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { handle, type Storage } from '../src/service.ts';

const mem = () => { const m = new Map<string, Uint8Array>(); const s: Storage = { get: async (k) => { const v = m.get(k); if (!v) throw new Error('nf'); return v; }, put: async (k, b) => { m.set(k, b); } }; return { m, s }; };
describe('image service', () => {
  it('derives webp+jpg variants from the original, preserves the original, and reports dimensions', async () => {
    const { m, s } = mem(); const img = await sharp({ create: { width: 1700, height: 1200, channels: 3, background: '#4a7' } }).jpeg().toBuffer(); m.set('originals/m-aaaaaaaaaaaa.jpg', img);
    let done: [string, number, number] | undefined; const ticket = await sign('sec', { id: 'm-aaaaaaaaaaaa', ext: 'jpg' }, 60);
    const r = await handle({ storage: s, secret: 'sec', complete: async (...a) => { done = a; } }, { method: 'POST', url: '/process', auth: `Bearer ${ticket}`, body: { id: 'm-aaaaaaaaaaaa', ext: 'jpg' } });
    expect(r.status).toBe(200); expect(done).toEqual(['m-aaaaaaaaaaaa', 1700, 1200]);
    expect(m.has('variants/m-aaaaaaaaaaaa-1600.webp') && m.has('variants/m-aaaaaaaaaaaa-320.jpg')).toBe(true); expect(m.get('originals/m-aaaaaaaaaaaa.jpg')).toBe(img);
  });
  it('rejects forged, mismatched or path-traversing requests and corrupt files', async () => {
    const { m, s } = mem(); const call = async (auth: string, body: unknown) => handle({ storage: s, secret: 'sec', complete: async () => {} }, { method: 'POST', url: '/process', auth, body });
    expect((await call('Bearer nope', { id: 'm-aaaaaaaaaaaa', ext: 'jpg' })).status).toBe(401);
    const t = await sign('sec', { id: 'm-aaaaaaaaaaaa', ext: 'jpg' }, 60);
    expect((await call(`Bearer ${t}`, { id: 'm-bbbbbbbbbbbb', ext: 'jpg' })).status).toBe(401);
    const evil = await sign('sec', { id: '../../etc', ext: 'jpg' }, 60); expect((await call(`Bearer ${evil}`, { id: '../../etc', ext: 'jpg' })).status).toBe(400);
    m.set('originals/m-aaaaaaaaaaaa.jpg', new TextEncoder().encode('not an image')); await expect(call(`Bearer ${t}`, { id: 'm-aaaaaaaaaaaa', ext: 'jpg' })).rejects.toThrow();
  });
});
