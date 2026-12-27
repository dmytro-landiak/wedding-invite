import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { startAlbum } from '../src/album/page';
import * as upload from '../src/album/upload';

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

test('a guest who has not said yes is told why the album is shut, with a way to the invitation', async () => {
  vi.stubGlobal('fetch', reply({ error: 'not_attending' }));
  await startAlbum({ root, search: '?g=k7Qx9pLm', hash: '' });
  expect(root.querySelector('[data-msg]')!.textContent).toBe('Альбом доступний гостям свята. Якщо ви з нами на святі, відскануйте QR-код на столі.');
  expect(visible('[data-reload]')).toBe(false);
  expect(visible('[data-add]')).toBe(false);
  expect(visible('[data-back]')).toBe(true);
  await startAlbum({ root, search: '?g=k7Qx9pLm&show=1', hash: '' });
  await vi.waitFor(() => expect(root.querySelector('[data-show-msg]')!.textContent).toContain('Альбом доступний гостям свята'));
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

test('a guest can leave the slideshow for the album; the screen in the tent has no such link', async () => {
  vi.stubGlobal('fetch', reply({ photos: [] }));
  await startAlbum({ root, search: '?g=k7Qx9pLm&show=1', hash: '' });
  expect(root.querySelector<HTMLAnchorElement>('[data-show-back]')!.getAttribute('href')).toBe('?g=k7Qx9pLm');
  await startAlbum({ root, search: '?a=Tables2027&show=1', hash: '' });
  expect(root.querySelector('[data-show-back]')).toBeNull();
});

test('the slideshow says why there is nothing to show', async () => {
  for (const [body, text] of [[{ photos: [] }, 'Тут поки порожньо'], [{ error: 'closed' }, 'Альбом відкриється в день весілля']] as const) {
    vi.stubGlobal('fetch', reply(body));
    await startAlbum({ root, search: '?g=k7Qx9pLm&show=1', hash: '' });
    await vi.waitFor(() => expect(root.querySelector('[data-show-msg]')!.textContent).toContain(text));
  }
});

test('while the photo list loads the page says so', async () => {
  let answer!: (r: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((ok) => { answer = ok; })));
  const started = startAlbum({ root, search: '?a=Tables2027', hash: '' });
  expect(visible('[data-loading]')).toBe(true);
  answer(new Response(JSON.stringify({ photos: [] })));
  await started;
  expect(visible('[data-loading]')).toBe(false);
});

test('an upload shows which photo is being sent, a mark per photo, and stops moving at the end', async () => {
  vi.stubGlobal('fetch', reply({ photos: [] }));
  let next!: () => void;
  vi.spyOn(upload, 'runQueue').mockImplementation(async (_files, _deps, onUpdate) => {
    onUpdate([{ name: 'a', state: 'done' }, { name: 'b', state: 'sending' }, { name: 'c', state: 'waiting' }]);
    await new Promise<void>((ok) => { next = ok; });
    return [{ name: 'a', state: 'done' }, { name: 'b', state: 'failed', message: 'x' }, { name: 'c', state: 'done' }];
  });
  await startAlbum({ root, search: '?a=Tables2027', hash: '' });
  const input = root.querySelector<HTMLInputElement>('[data-file]')!;
  Object.defineProperty(input, 'files', { value: ['a', 'b', 'c'].map((n) => new File(['x'], n)) });
  input.dispatchEvent(new Event('change'));
  const label = () => root.querySelector('[data-progress-label]')!.textContent;
  const marks = () => [...root.querySelectorAll('[data-steps] i')].map((i) => i.className);
  expect(label()).toBe('Надсилаємо фото 2 з 3…');
  expect(marks()).toEqual(['is-done', 'is-sending', 'is-waiting']);
  expect(root.querySelector('[data-progress]')!.classList.contains('is-busy')).toBe(true);
  next();
  await vi.waitFor(() => expect(label()).toBe('Додано 2 з 3'));
  expect(marks()).toEqual(['is-done', 'is-failed', 'is-done']);
  expect(root.querySelector('[data-progress]')!.classList.contains('is-busy')).toBe(false);
  vi.restoreAllMocks();
});

test('the add block does not talk about registration or apps', async () => {
  vi.stubGlobal('fetch', reply({ photos: [] }));
  await startAlbum({ root, search: '?a=Tables2027', hash: '' });
  expect(root.querySelector('[data-add]')!.textContent).toContain('додайте свої фото зі свята.');
  expect(root.textContent).not.toMatch(/реєстрац|застосунк/);
});
