import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { start } from '../src/app';
import { CONTENT } from '../src/content';
import type { GuestResponse } from '../src/types';

const data: GuestResponse = {
  guest: { envelopeName: 'Олега та Марії', salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
    plusOne: false, kids: false, stay: false, task: '' },
  answer: null,
  contact: { name: 'Олена', phone: '', jarUrl: '', albumOpen: '' },
};
const reply = (body: unknown) => vi.fn(() => Promise.resolve(new Response(JSON.stringify(body))));

beforeEach(() => {
  document.documentElement.className = '';
  document.body.innerHTML = '<div id="envelope"></div><main id="app" hidden></main>';
});
afterEach(() => vi.unstubAllGlobals());

const app = () => document.getElementById('app')!;
const msg = () => document.querySelector('[data-env-msg]')!;
const until = async (cond: () => boolean) => {
  for (let i = 0; i < 50 && !cond(); i++) await new Promise((ok) => setTimeout(ok, 0));
};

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

test('guest data → the page opens after the tap', async () => {
  vi.stubGlobal('fetch', reply(data));
  const done = start({ search: '?g=k7Qx9pLm', reducedMotion: true, doc: document });
  await until(() => document.querySelector('[data-env-name]')!.textContent === 'Олега та Марії');
  expect(app().hidden).toBe(true);
  document.querySelector<HTMLButtonElement>('.env-btn')!.click();
  await done;
  expect(app().hidden).toBe(false);
  expect(app().querySelector('.hero-name')!.textContent).toBe('Олег та Марія,');
  expect(app().querySelector('#rsvp form')).not.toBeNull();
  expect(app().querySelector('[data-cd="d"]')!.textContent).not.toBe('–');
});
