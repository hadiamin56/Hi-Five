import { PHOTO_SIZES } from '@hifive/contracts/defaults';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { PHOTOS } from '../src/photos.ts';

describe('client photographs', () => {
  it('every manifest photo exists and its declared size matches the file (prevents layout shift and bad srcset)', async () => {
    for (const { id, file } of PHOTOS) {
      const m = await sharp(await readFile(new URL(`../../../assets/photos/${file}`, import.meta.url))).metadata();
      expect([m.width, m.height], id).toEqual(PHOTO_SIZES[id as keyof typeof PHOTO_SIZES]);
    }
    expect(PHOTOS.length).toBe(Object.keys(PHOTO_SIZES).length);
  });
});
