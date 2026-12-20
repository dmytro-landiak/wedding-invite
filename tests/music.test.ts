import { beforeEach, expect, test } from 'vitest';
import { music, type Track } from '../src/invite/music';

function track(opts: { refuse?: boolean } = {}) {
  const listeners: Record<string, (() => void)[]> = { play: [], pause: [] };
  const t = {
    paused: true,
    play() {
      if (opts.refuse) return Promise.reject(new Error('NotAllowedError'));
      t.paused = false;
      listeners.play.forEach((f) => f());
      return Promise.resolve();
    },
    pause() { t.paused = true; listeners.pause.forEach((f) => f()); },
    addEventListener(type: 'play' | 'pause', fn: () => void) { listeners[type].push(fn); },
  };
  return t satisfies Track;
}

beforeEach(() => {
  document.body.innerHTML = '<div class="h-player off"><button class="h-btn" aria-pressed="false"></button><p class="h-hint">[увімкнути музику]</p></div>'
    + '<div class="h-player off"><span class="h-btn"></span><p class="h-hint">[увімкнути музику]</p></div>';
});
const players = () => [...document.querySelectorAll('.h-player')];
const setVisibility = (state: 'hidden' | 'visible') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
};

test('play shows the pause state on every player', () => {
  const t = track();
  music(t, document).play();
  expect(t.paused).toBe(false);
  for (const p of players()) {
    expect(p.className).toBe('h-player on');
    expect(p.querySelector('.h-hint')!.textContent).toBe('[вимкнути музику]');
  }
  expect(document.querySelector('button.h-btn')!.getAttribute('aria-pressed')).toBe('true');
});

test('the hero button toggles the song', () => {
  const t = track();
  music(t, document);
  document.querySelector<HTMLButtonElement>('button.h-btn')!.click();
  expect(t.paused).toBe(false);
  document.querySelector<HTMLButtonElement>('button.h-btn')!.click();
  expect(t.paused).toBe(true);
  expect(players()[0].className).toBe('h-player off');
});

test('a refused play leaves the button ready to try again', async () => {
  const t = track({ refuse: true });
  music(t, document).play();
  await Promise.resolve();
  await Promise.resolve();
  expect(players()[0].className).toBe('h-player off');
});

test('the song rests while the page is in the background and comes back after', () => {
  const t = track();
  music(t, document).play();
  setVisibility('hidden');
  expect(t.paused).toBe(true);
  setVisibility('visible');
  expect(t.paused).toBe(false);
});

test('a song paused by the guest stays paused when the page comes back', () => {
  const t = track();
  const m = music(t, document);
  m.play();
  m.toggle();
  setVisibility('hidden');
  setVisibility('visible');
  expect(t.paused).toBe(true);
});

test('no track: the button does nothing and nothing breaks', () => {
  music(null, document);
  expect(() => document.querySelector<HTMLButtonElement>('button.h-btn')!.click()).not.toThrow();
});
