import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { start } from '../src/app';
import { CONTENT } from '../src/content';
import type { Track } from '../src/invite/music';
import type { GuestResponse } from '../src/types';

const data: GuestResponse = {
  guest: { envelopeName: 'Олега та Марії', salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
    plusOne: false, kids: false, stay: false, afterparty: false, task: '' },
  answer: null,
  contact: { name: 'Олена', phone: '', jarUrl: '', armyUrl: '', albumOpen: '' },
};
const reply = (body: unknown) => vi.fn(() => Promise.resolve(new Response(JSON.stringify(body))));

/** A track that remembers what it was asked to do. */
function fakeTrack(): Track & { plays: number } {
  const listeners: Record<string, (() => void)[]> = { play: [], pause: [] };
  const t = {
    plays: 0,
    paused: true,
    play() { t.plays++; t.paused = false; listeners.play.forEach((f) => f()); },
    pause() { t.paused = true; listeners.pause.forEach((f) => f()); },
    addEventListener(type: 'play' | 'pause', fn: () => void) { listeners[type].push(fn); },
  };
  return t;
}

beforeEach(() => {
  document.documentElement.className = '';
  document.body.innerHTML = '<div id="envelope"></div><main id="app" hidden></main>';
});
afterEach(() => vi.unstubAllGlobals());

const app = () => document.getElementById('app')!;
const msg = () => document.querySelector('[data-env-msg]')!;
const tap = () => document.querySelector<HTMLButtonElement>('.e-tap')!.click();
const until = async (cond: () => boolean) => {
  for (let i = 0; i < 50 && !cond(); i++) await new Promise((ok) => setTimeout(ok, 0));
};
const named = () => until(() => document.querySelector('[data-env-name]')!.textContent === 'Олега та Марії');

test('no token → not-found text and an empty page', async () => {
  const fetchMock = reply(data);
  vi.stubGlobal('fetch', fetchMock);
  await start({ search: '', reducedMotion: true, doc: document });
  expect(msg().textContent).toBe(CONTENT.notFound);
  expect(app().innerHTML).toBe('');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(document.documentElement.classList.contains('js')).toBe(true);
});

test('unknown token → not-found text and an empty page', async () => {
  vi.stubGlobal('fetch', reply({ error: 'not_found' }));
  await start({ search: '?g=zzzzzzzz', reducedMotion: true, doc: document });
  expect(msg().textContent).toBe(CONTENT.notFound);
  expect(app().innerHTML).toBe('');
});

test('guest data → the page waits under the envelope and opens after the tap', async () => {
  vi.stubGlobal('fetch', reply(data));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await named();
  // Already drawn under the envelope, so its photo is ready when the envelope fades; the page cannot scroll yet.
  expect(app().hidden).toBe(false);
  expect(document.documentElement.classList.contains('env-up')).toBe(true);
  tap();
  await done;
  expect(document.documentElement.classList.contains('env-up')).toBe(false);
  expect(app().querySelector('.greet-name')!.textContent).toBe('Олег та Марія!');
  expect(app().querySelector('#rsvp form')).not.toBeNull();
  expect(app().querySelector('[data-cd="d"]')!.textContent).toMatch(/^\d+$/);
});

test('the tap starts the song and the hero button pauses it', async () => {
  vi.stubGlobal('fetch', reply(data));
  const track = fakeTrack();
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document, track });
  await named();
  tap();
  await done;
  expect(track.plays).toBe(1);
  const player = app().querySelector('.h-player')!;
  expect(player.classList.contains('on')).toBe(true);
  expect(player.querySelector('.h-hint')!.textContent).toBe('[вимкнути музику]');
  app().querySelector<HTMLButtonElement>('button.h-btn')!.click();
  expect(track.paused).toBe(true);
  expect(player.classList.contains('off')).toBe(true);
  expect(player.querySelector('.h-hint')!.textContent).toBe('[увімкнути музику]');
  expect(player.querySelector('button')!.getAttribute('aria-pressed')).toBe('false');
});

test('a returning guest sees the saved envelope name before the server answers', async () => {
  localStorage.clear();
  vi.stubGlobal('fetch', reply(data));
  const first = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document, storage: localStorage });
  await named();
  tap();
  await first;

  document.body.innerHTML = '<div id="envelope"></div><main id="app" hidden></main>';
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  void start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document, storage: localStorage });
  expect(document.querySelector('[data-env-name]')!.textContent).toBe('Олега та Марії');
  expect(app().hidden).toBe(true);
});

test('a saved name belongs to its own link only', async () => {
  localStorage.clear();
  localStorage.setItem('wi:env-name:k7Qx9pLm', 'Олега та Марії');
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  void start({ search: '?g=zzzzzzzz', reducedMotion: true, doc: document, storage: localStorage });
  expect(document.querySelector('[data-env-name]')!.textContent).toBe('');
});

test('an unknown link forgets its saved name', async () => {
  localStorage.clear();
  localStorage.setItem('wi:env-name:zzzzzzzz', 'Старе ім’я');
  vi.stubGlobal('fetch', reply({ error: 'not_found' }));
  await start({ search: '?g=zzzzzzzz', reducedMotion: true, doc: document, storage: localStorage });
  expect(msg().textContent).toBe(CONTENT.notFound);
  expect(localStorage.getItem('wi:env-name:zzzzzzzz')).toBeNull();
});

test('blocked storage does not break the page', async () => {
  const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); },
    removeItem: () => { throw new Error('blocked'); } } as unknown as Storage;
  vi.stubGlobal('fetch', reply(data));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document, storage: blocked });
  await named();
  tap();
  await done;
  expect(app().hidden).toBe(false);
});

test('tapping the envelope starts loading the hero photo', async () => {
  const made: { src: string }[] = [];
  vi.stubGlobal('Image', class { src = ''; constructor() { made.push(this); } });
  vi.stubGlobal('fetch', reply(data));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await named();
  tap();
  await done;
  expect(made).toHaveLength(1);
  expect(made[0].src).toContain('img/couple/hero.webp');
});
