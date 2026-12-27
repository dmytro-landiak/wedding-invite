import { describe, expect, test } from 'vitest';
import { collageBoxes, COLLAGE_SIZE, loadDirect, pickPhotos } from '../src/album/collage';
import { mergeNew } from '../src/album/slideshow';
import type { Photo } from '../src/types';

const photo = (i: number, w = 4000, h = 3000): Photo => ({ id: `p${i}`, w, h, time: '' });
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('pickPhotos', () => {
  test('16 unique of 30 with a fixed random source', () => {
    const all = Array.from({ length: 30 }, (_, i) => photo(i));
    const picked = pickPhotos(all, 16, seeded(42));
    expect(picked).toHaveLength(16);
    expect(new Set(picked.map((p) => p.id)).size).toBe(16);
    expect(pickPhotos(all, 16, seeded(42))).toEqual(picked);
  });

  test('all of them when there are fewer', () => {
    const five = Array.from({ length: 5 }, (_, i) => photo(i));
    expect(pickPhotos(five, 16).map((p) => p.id).sort()).toEqual(five.map((p) => p.id).sort());
  });
});

describe('collageBoxes', () => {
  const shapes: [number, number][] = [[4000, 3000], [3000, 4000], [1600, 900], [1000, 1000], [2000, 3000], [0, 0], [4032, 1816], [900, 1600]];
  test.each([1, 2, 5, 16, 20])('%i photos fit the canvas above the caption', (n) => {
    const photos = Array.from({ length: n }, (_, i) => photo(i, ...shapes[i % shapes.length]));
    const boxes = collageBoxes(photos);
    expect(COLLAGE_SIZE).toBe(2048);
    expect(boxes).toHaveLength(n);
    for (const b of boxes) {
      expect(b.left).toBeGreaterThanOrEqual(48 - 0.5);
      expect(b.left + b.width).toBeLessThanOrEqual(2000 + 0.5);
      expect(b.top).toBeGreaterThanOrEqual(0);
      expect(b.top + b.height).toBeLessThanOrEqual(1888 + 0.5);
      expect(b.width).toBeGreaterThan(0);
      expect(b.height).toBeGreaterThan(0);
    }
  });
});

test('mergeNew puts photos it has not seen at the front of the queue', () => {
  const queue = [photo(1), photo(2), photo(3)];
  const latest = [photo(5), photo(4), photo(3), photo(2), photo(1)];
  expect(mergeNew(queue, latest, new Set(['p1', 'p2', 'p3'])).map((p) => p.id)).toEqual(['p5', 'p4', 'p1', 'p2', 'p3']);
  expect(mergeNew(queue, [photo(1), photo(3)], new Set(['p1', 'p2', 'p3'])).map((p) => p.id)).toEqual(['p1', 'p3']);
});

test('the collage asks for the photo where Google allows reading it, not at the address that only redirects there', () => {
  const made: HTMLImageElement[] = [];
  const Real = globalThis.Image;
  globalThis.Image = function () { const i = new Real(); made.push(i); return i; } as unknown as typeof Image;
  void loadDirect(photo(1)).catch(() => {});
  globalThis.Image = Real;
  expect(made[0].crossOrigin).toBe('anonymous');
  expect(made[0].src).toBe('https://lh3.googleusercontent.com/d/p1=w1024');
});
