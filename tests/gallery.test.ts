import { expect, test } from 'vitest';
import { layoutPhotos, mountGallery, thumbUrl } from '../src/album/gallery';
import type { Photo } from '../src/types';

const photos: Photo[] = [
  { id: 'a', w: 4000, h: 3000, time: '' }, { id: 'b', w: 3000, h: 4000, time: '' }, { id: 'c', w: 1600, h: 900, time: '' },
  { id: 'd', w: 1000, h: 1000, time: '' }, { id: 'e', w: 2000, h: 3000, time: '' }, { id: 'f', w: 0, h: 0, time: '' },
];

test('thumbUrl', () => {
  expect(thumbUrl('abc', 1600)).toBe('https://drive.google.com/thumbnail?id=abc&sz=w1600');
});

test('layoutPhotos gives one box per photo, each inside the width', () => {
  const boxes = layoutPhotos(photos, 390);
  expect(boxes).toHaveLength(photos.length);
  for (const b of boxes) {
    expect(b.left + b.width).toBeLessThanOrEqual(390.5);
    expect(b.width).toBeGreaterThan(0);
    expect(b.height).toBeGreaterThan(0);
  }
});

test('mountGallery renders lazy thumbnails linked to the large size', () => {
  const root = document.createElement('div');
  Object.defineProperty(root, 'clientWidth', { value: 390 });
  mountGallery(root, photos.slice(0, 2));
  const links = root.querySelectorAll('a');
  expect(links).toHaveLength(2);
  expect(links[0].getAttribute('href')).toBe(thumbUrl('a', 1600));
  expect(links[0].dataset.pswpWidth).toBe('1600');
  expect(links[0].dataset.pswpHeight).toBe('1200');
  const img = links[0].querySelector('img')!;
  expect(img.getAttribute('loading')).toBe('lazy');
  expect(img.getAttribute('src')).toMatch(/^https:\/\/drive\.google\.com\/thumbnail\?id=a&sz=w\d+$/);
  expect(img.getAttribute('alt')).toBe('Фото гостей');
});
