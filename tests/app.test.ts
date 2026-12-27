import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { start } from '../src/app';
import { CONTENT } from '../src/content';
import type { Track } from '../src/invite/music';
import type { GuestResponse } from '../src/types';

const data: GuestResponse = {
  guest: { salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
    plusOne: false, kids: false, kidsInvited: 0, stay: false, afterparty: false },
  answer: null,
  contact: { jarUrl: '', albumOpen: '', answersClose: '' },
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
const loaded = () => until(() => !app().hidden);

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
  await loaded();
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
  await loaded();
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

test('the page cannot be reached with the keyboard until the envelope opens', async () => {
  vi.stubGlobal('fetch', reply(data));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await loaded();
  expect(app().hasAttribute('inert')).toBe(true);
  tap();
  await done;
  expect(app().hasAttribute('inert')).toBe(false);
});

test('an unknown link stops the song the tap started', async () => {
  vi.stubGlobal('fetch', reply({ error: 'not_found' }));
  const track = fakeTrack();
  const done = start({ search: '?g=zzzzzzzz', reducedMotion: true, doc: document, track });
  tap();
  expect(track.paused).toBe(false);
  await done;
  expect(track.paused).toBe(true);
});

test('the envelope shows no guest name, the page under it does', async () => {
  vi.stubGlobal('fetch', reply(data));
  void start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await loaded();
  expect(document.getElementById('envelope')!.textContent).not.toContain('Олег');
  expect(app().querySelector('.greet-name')!.textContent).toBe('Олег та Марія!');
});

test('tapping the envelope starts loading the hero photo', async () => {
  const made: { src: string }[] = [];
  vi.stubGlobal('Image', class { src = ''; constructor() { made.push(this); } });
  vi.stubGlobal('fetch', reply(data));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await loaded();
  tap();
  await done;
  expect(made).toHaveLength(1);
  expect(made[0].src).toContain('img/couple/hero.webp');
});

test('answering yes on the day opens the album on the page, answering no shuts it', async () => {
  const open = { ...data, contact: { ...data.contact, albumOpen: '2000-01-01' } };
  vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(init?.method === 'POST' ? { ok: true } : open)))));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await loaded();
  tap();
  await done;
  const links = () => app().querySelectorAll('[data-block="album"] a').length;
  const send = (v: string) => {
    app().querySelector<HTMLInputElement>(`input[name="attending"][value="${v}"]`)!.click();
    app().querySelectorAll<HTMLInputElement>('input[name="who"]').forEach((i) => { i.checked = true; });
    app().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  };
  expect(links()).toBe(0);
  send('yes');
  await vi.waitFor(() => expect(links()).toBe(2));
  app().querySelector<HTMLButtonElement>('[data-edit]')!.click();
  send('no');
  await vi.waitFor(() => expect(links()).toBe(0));
});

test('from the closing day the page says answers are collected instead of the questions', async () => {
  vi.stubGlobal('fetch', reply({ ...data, contact: { ...data.contact, answersClose: '2000-01-01' } }));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await loaded();
  tap();
  await done;
  expect(app().querySelector('#rsvp form')).toBeNull();
  expect(app().querySelector('#rsvp')!.textContent).toContain('Відповіді вже зібрано. Дякуємо!');
});

test('a page left open past the closing day says so when the answer is refused', async () => {
  vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(init?.method === 'POST' ? { error: 'answers_closed' } : data)))));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await loaded();
  tap();
  await done;
  app().querySelector<HTMLInputElement>('input[name="attending"][value="no"]')!.click();
  app().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() => expect(app().querySelector('#rsvp')!.textContent).toContain('Відповіді вже зібрано. Дякуємо!'));
  expect(app().querySelector('#rsvp form')).toBeNull();
});
