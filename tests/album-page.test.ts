import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { startAlbum } from '../src/album/page';

const reply = (body: unknown) => vi.fn(() => Promise.resolve(new Response(JSON.stringify(body))));
let root: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = '<main id="album"></main>';
  root = document.getElementById('album')!;
  Object.defineProperty(root, 'clientWidth', { value: 384, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

const visible = (sel: string) => { const el = root.querySelector<HTMLElement>(sel); return !!el && !el.hidden; };

test('no code or token → not found, no request', async () => {
  const fetchMock = reply({ photos: [] });
  vi.stubGlobal('fetch', fetchMock);
  await startAlbum({ root, search: '?a=bad', hash: '' });
  expect(root.querySelector('[data-msg]')!.textContent).toBe('Альбом не знайдено. Перевірте посилання.');
  expect(visible('[data-add]')).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('closed album says when it opens', async () => {
  vi.stubGlobal('fetch', reply({ error: 'closed' }));
  await startAlbum({ root, search: '?a=Tables2027', hash: '' });
  expect(root.querySelector('[data-msg]')!.textContent).toBe('Альбом відкриється в день весілля');
  expect(visible('[data-add]')).toBe(false);
  expect(visible('[data-gallery-wrap]')).toBe(false);
});

test('open album shows the add button first, then the photos; a guest gets a link back', async () => {
  vi.stubGlobal('fetch', reply({ photos: [{ id: 'a', w: 4, h: 3, time: '' }, { id: 'b', w: 3, h: 4, time: '' }] }));
  await startAlbum({ root, search: '?g=k7Qx9pLm', hash: '#add' });
  expect(visible('[data-add]')).toBe(true);
  const order = [...root.children].map((el) => (el as HTMLElement).dataset);
  expect(order.findIndex((d) => 'add' in d)).toBeLessThan(order.findIndex((d) => 'galleryWrap' in d));
  expect(root.querySelectorAll('[data-gallery] a')).toHaveLength(2);
  expect(root.querySelector('[data-count]')!.textContent).toBe('В альбомі 2 фото');
  const input = root.querySelector<HTMLInputElement>('input[type="file"]')!;
  expect(input.accept).toBe('image/*');
  expect(input.multiple).toBe(true);
  expect(input.hasAttribute('capture')).toBe(false);
  expect(root.querySelector<HTMLAnchorElement>('[data-back] a')!.getAttribute('href')).toBe('../?g=k7Qx9pLm');
});

test('empty album invites the first photo', async () => {
  vi.stubGlobal('fetch', reply({ photos: [] }));
  await startAlbum({ root, search: '?a=Tables2027', hash: '' });
  expect(root.querySelector('[data-count]')!.textContent).toBe('Тут поки порожньо. Додайте перше фото!');
  expect(visible('[data-back]')).toBe(false);
});

test('open album with photos offers the collage tools', async () => {
  vi.stubGlobal('fetch', reply({ photos: [{ id: 'a', w: 4, h: 3, time: '' }] }));
  await startAlbum({ root, search: '?a=Tables2027', hash: '' });
  expect(root.querySelector('[data-select]')!.textContent).toBe('Обрати для колажу');
  expect(root.querySelector('[data-collage]')!.textContent).toBe('Зробити колаж');
});

test('&show=1 turns the page into the slideshow', async () => {
  vi.stubGlobal('fetch', reply({ photos: [] }));
  await startAlbum({ root, search: '?a=Tables2027&show=1', hash: '' });
  expect(root.querySelector('[data-show]')).not.toBeNull();
  expect(root.querySelector('[data-add]')).toBeNull();
});
