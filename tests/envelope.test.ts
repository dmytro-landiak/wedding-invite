import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { envReducer, FADE_MS, FONT_WAIT_MS, mountEnvelope, OPEN_AT, type EnvData, type EnvEvent, type EnvPhase } from '../src/envelope';

describe('envReducer', () => {
  test.each<[EnvPhase, EnvData, EnvEvent, EnvPhase, EnvData]>([
    ['closed', 'loading', { type: 'tap' }, 'opening', 'loading'],
    ['closed', 'ready', { type: 'tap' }, 'opening', 'ready'],
    ['closed', 'not_found', { type: 'tap' }, 'closed', 'not_found'],
    ['closed', 'error', { type: 'tap' }, 'closed', 'error'],
    ['opening', 'loading', { type: 'end' }, 'waiting', 'loading'],
    ['opening', 'ready', { type: 'end' }, 'open', 'ready'],
    ['opening', 'loading', { type: 'data', data: 'ready' }, 'opening', 'ready'],
    ['waiting', 'loading', { type: 'data', data: 'ready' }, 'open', 'ready'],
    ['waiting', 'loading', { type: 'data', data: 'not_found' }, 'closed', 'not_found'],
    ['waiting', 'loading', { type: 'data', data: 'error' }, 'closed', 'error'],
    ['opening', 'loading', { type: 'data', data: 'not_found' }, 'closed', 'not_found'],
    ['closed', 'loading', { type: 'data', data: 'ready' }, 'closed', 'ready'],
    ['closed', 'ready', { type: 'end' }, 'closed', 'ready'],
    ['open', 'ready', { type: 'tap' }, 'open', 'ready'],
  ])('%s/%s + %o → %s/%s', (phase, data, e, toPhase, toData) => {
    expect(envReducer({ phase, data }, e)).toEqual({ phase: toPhase, data: toData });
  });
});

describe('mountEnvelope', () => {
  let root: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('div');
    document.body.append(root);
  });
  afterEach(() => {
    vi.useRealTimers();
    root.remove();
  });
  const button = () => root.querySelector<HTMLButtonElement>('.e-tap')!;
  const stage = () => root.querySelector('.e')!;
  const settled = async (p: Promise<void>) => {
    let done = false;
    p.then(() => { done = true; });
    await Promise.resolve();
    await Promise.resolve();
    return done;
  };

  test('one labelled button over the whole envelope, and no writing on it besides the seal', () => {
    mountEnvelope(root, { reducedMotion: false });
    expect(document.documentElement.classList.contains('env-up')).toBe(true);
    expect(root.querySelectorAll('button')).toHaveLength(1);
    expect(button().getAttribute('aria-label')).toBe('Відкрити запрошення');
    expect(root.classList.contains('is-loading')).toBe(true);
    expect(root.textContent).not.toContain('Запрошення на весілля');
    expect(root.querySelector('.e-kicker')).toBeNull();
    expect(root.textContent).not.toContain('Торкніться');
    expect(root.textContent).not.toContain('Для');
    expect(root.querySelector('[data-env-name]')).toBeNull();
  });

  test('the seal carries the couple\'s script initials and two twigs', () => {
    mountEnvelope(root, { reducedMotion: false });
    const letters = [...root.querySelectorAll('.e-seal text')];
    // Drawn twice: the pressed-in shadow and the tinted letters over it.
    expect(letters.map((t) => t.textContent)).toEqual(['D', '&', 'O', 'D', '&', 'O']);
    expect(letters.every((t) => t.getAttribute('font-family')!.includes('Great Vibes'))).toBe(true);
  });

  test('the rising card shows the first screen, hidden from screen readers', () => {
    mountEnvelope(root, { reducedMotion: false });
    const card = root.querySelector('.e-card .hero-art')!;
    expect(card.getAttribute('aria-hidden')).toBe('true');
    expect(card.querySelector('.h-names')!.textContent).toBe('Дмитро & Олена');
    expect(card.querySelector('button')).toBeNull();
  });

  describe('the envelope shows whole once its fonts are in; only the sprigs grow', () => {
    const blank = () => root.classList.contains('is-blank');
    const flush = () => vi.advanceTimersByTimeAsync(0);

    test('hidden until the seal\'s font is in, then shown at once', async () => {
      let fontsIn!: () => void;
      const loadFonts = vi.fn(() => new Promise<void>((ok) => { fontsIn = ok; }));
      mountEnvelope(root, { reducedMotion: false, loadFonts });
      expect(blank()).toBe(true);
      await flush();
      expect(blank()).toBe(true);
      fontsIn();
      await flush();
      expect(blank()).toBe(false);
    });

    test('it does not wait for the guest data', async () => {
      mountEnvelope(root, { reducedMotion: false });
      await flush();
      expect(blank()).toBe(false);
      expect(root.classList.contains('is-loading')).toBe(true);
    });

    test('fonts that fail to load do not keep it hidden', async () => {
      mountEnvelope(root, { reducedMotion: false, loadFonts: () => Promise.reject(new Error('offline')) });
      await flush();
      expect(blank()).toBe(false);
    });

    test('slow fonts: it shows after FONT_WAIT_MS anyway', async () => {
      mountEnvelope(root, { reducedMotion: false, loadFonts: () => new Promise(() => {}) });
      await vi.advanceTimersByTimeAsync(FONT_WAIT_MS - 1);
      expect(blank()).toBe(true);
      await vi.advanceTimersByTimeAsync(1);
      expect(blank()).toBe(false);
    });

    test('envelope.css hides it while blank and holds the sprigs until then; nothing else fades in', () => {
      const css = readFileSync(join(__dirname, '../src/styles/envelope.css'), 'utf8');
      expect(css).toMatch(/\.envelope\.is-blank \.e\{visibility:hidden\}/);
      expect(css).toMatch(/\.envelope\.is-blank \.sprig \*\{animation-play-state:paused\}/);
      expect(css).not.toMatch(/no-seal|\.is-blank :is\(|\.e-name|\.e-for/);
    });

    test('on a wide screen every sprig is bigger and lies along its edge', () => {
      const css = readFileSync(join(__dirname, '../src/styles/envelope.css'), 'utf8');
      expect(css).toMatch(/html\[data-layout="split"\] \.sprig\{width:min\(calc\(270 \* var\(--u\)\),21%\)/);
      for (const corner of ['bl', 'br', 'tl', 'tr']) {
        expect(css).toMatch(new RegExp(`html\\[data-layout="split"\\] \\.sp-${corner}\\{[^}]*transform:translate\\([^}]*rotate\\(`));
      }
    });

    test('every sprig grows from its stem, and envelope.css draws it and stops for reduced motion', () => {
      mountEnvelope(root, { reducedMotion: false });
      const sprigs = [...root.querySelectorAll('.sprig')];
      expect(sprigs).toHaveLength(4);
      for (const svg of sprigs) {
        const stems = svg.querySelectorAll('path.sp-stem');
        expect(stems).toHaveLength(1);
        expect(stems[0].getAttribute('pathLength')).toBe('1');
      }
      const css = readFileSync(join(__dirname, '../src/styles/envelope.css'), 'utf8');
      expect(css).toMatch(/\.sp-stem\{[^}]*animation:spStem/);
      const reduce = css.slice(css.indexOf('prefers-reduced-motion: reduce'));
      expect(reduce).toMatch(/\.sprig \*[^{]*\{animation:none/);
    });
  });

  test('ready() ends the loading state', () => {
    const env = mountEnvelope(root, { reducedMotion: false });
    env.ready();
    expect(root.classList.contains('is-loading')).toBe(false);
  });

  test('the timeline: seal, flap, sparks, card, then the page once the data is in', async () => {
    const onTap = vi.fn();
    const env = mountEnvelope(root, { reducedMotion: false, onTap });
    button().click();
    expect(onTap).toHaveBeenCalledOnce();
    expect(stage().classList.contains('n1')).toBe(true);
    expect(stage().classList.contains('n2')).toBe(false);
    vi.advanceTimersByTime(550);
    expect(stage().classList.contains('n2')).toBe(true);
    vi.advanceTimersByTime(700);
    expect(stage().classList.contains('n3')).toBe(true);
    vi.advanceTimersByTime(850);
    expect(stage().classList.contains('n4')).toBe(true);
    vi.advanceTimersByTime(OPEN_AT);
    expect(root.classList.contains('is-waiting')).toBe(true);
    expect(await settled(env.opened)).toBe(false);
    env.ready();
    expect(await settled(env.opened)).toBe(true);
    expect(stage().classList.contains('n5')).toBe(true);
    // The envelope turns see-through while the card fades, so the page shows under it instead of a dark screen.
    expect(root.classList.contains('is-open')).toBe(true);
    expect(document.documentElement.classList.contains('env-up')).toBe(false);
    // Only the risen card fades into the page: iPhone Safari fades the envelope's layers one by one, so the bright
    // glow and paper under the card would flash through it.
    const shown = [...stage().children].filter((el) => !(el as HTMLElement).hidden).map((el) => el.className);
    expect(shown).toEqual(['e-card', 'e-tap']);
    expect(root.hidden).toBe(false);
    vi.advanceTimersByTime(FADE_MS);
    expect(root.hidden).toBe(true);
  });

  test('a second tap while opening does nothing', () => {
    const onTap = vi.fn();
    mountEnvelope(root, { reducedMotion: false, onTap });
    button().click();
    button().click();
    expect(onTap).toHaveBeenCalledOnce();
  });

  test('with the data already in, the page opens when the card has risen', async () => {
    const env = mountEnvelope(root, { reducedMotion: false });
    env.ready();
    button().click();
    vi.advanceTimersByTime(OPEN_AT - 1);
    expect(await settled(env.opened)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(await settled(env.opened)).toBe(true);
  });

  test('reduced motion opens right after the tap and hides the envelope at once', async () => {
    const env = mountEnvelope(root, { reducedMotion: true });
    env.ready();
    button().click();
    expect(await settled(env.opened)).toBe(true);
    expect(root.hidden).toBe(true);
  });

  test('on a wide screen the envelope skips the opening and fades straight into the page', async () => {
    document.documentElement.dataset.layout = 'split';
    try {
      const env = mountEnvelope(root, { reducedMotion: false });
      env.ready();
      button().click();
      // The opening is drawn for a phone: on a computer the narrow card would grow into the wide page late.
      expect(['n2', 'n3', 'n4'].some((c) => stage().classList.contains(c))).toBe(false);
      expect(await settled(env.opened)).toBe(true);
      expect(root.classList.contains('is-open')).toBe(true);
      // Here the closed envelope itself is what fades.
      expect(root.querySelector<HTMLElement>('.e-top')!.hidden).toBe(false);
      expect(root.hidden).toBe(false);
      vi.advanceTimersByTime(FADE_MS);
      expect(root.hidden).toBe(true);
    } finally {
      delete document.documentElement.dataset.layout;
    }
  });

  test('on a wide screen a tap before the data waits on the closed envelope, then fades', async () => {
    document.documentElement.dataset.layout = 'split';
    try {
      const env = mountEnvelope(root, { reducedMotion: false });
      button().click();
      vi.advanceTimersByTime(OPEN_AT);
      expect(await settled(env.opened)).toBe(false);
      expect(stage().classList.contains('n4')).toBe(false);
      env.ready();
      expect(await settled(env.opened)).toBe(true);
    } finally {
      delete document.documentElement.dataset.layout;
    }
  });

  test('showNotFound shows the text and ignores taps', async () => {
    const onTap = vi.fn();
    const env = mountEnvelope(root, { reducedMotion: true, onTap });
    env.showNotFound('Запрошення не знайдено.');
    const msg = root.querySelector<HTMLElement>('[data-env-msg]')!;
    expect(msg.textContent).toBe('Запрошення не знайдено.');
    expect(msg.hidden).toBe(false);
    button().click();
    expect(onTap).not.toHaveBeenCalled();
    expect(await settled(env.opened)).toBe(false);
  });

  test('an error while the card waits closes the envelope again with the message', async () => {
    const env = mountEnvelope(root, { reducedMotion: false });
    button().click();
    vi.advanceTimersByTime(OPEN_AT);
    env.showError('Не вдалося завантажити.');
    expect(root.classList.contains('is-waiting')).toBe(false);
    expect(['n1', 'n2', 'n3', 'n4'].some((c) => stage().classList.contains(c))).toBe(false);
    expect(root.querySelector('[data-env-msg]')!.textContent).toBe('Не вдалося завантажити.');
    vi.advanceTimersByTime(10000);
    expect(await settled(env.opened)).toBe(false);
  });
});
