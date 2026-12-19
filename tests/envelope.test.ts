import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { envReducer, mountEnvelope, type EnvData, type EnvEvent, type EnvPhase } from '../src/envelope';

describe('envReducer', () => {
  test.each<[EnvPhase, EnvData, EnvEvent, EnvPhase, EnvData]>([
    ['closed', 'loading', { type: 'tap' }, 'opening', 'loading'],
    ['closed', 'ready', { type: 'tap' }, 'opening', 'ready'],
    ['closed', 'not_found', { type: 'tap' }, 'closed', 'not_found'],
    ['closed', 'error', { type: 'tap' }, 'closed', 'error'],
    ['opening', 'loading', { type: 'half' }, 'paused', 'loading'],
    ['opening', 'ready', { type: 'half' }, 'opening', 'ready'],
    ['opening', 'loading', { type: 'end' }, 'paused', 'loading'],
    ['paused', 'loading', { type: 'data', data: 'ready' }, 'opening', 'ready'],
    ['paused', 'loading', { type: 'data', data: 'not_found' }, 'closed', 'not_found'],
    ['paused', 'loading', { type: 'data', data: 'error' }, 'closed', 'error'],
    ['opening', 'loading', { type: 'data', data: 'not_found' }, 'closed', 'not_found'],
    ['closed', 'loading', { type: 'data', data: 'ready' }, 'closed', 'ready'],
    ['opening', 'ready', { type: 'end' }, 'open', 'ready'],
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
  const button = () => root.querySelector('button')!;
  const settled = async (p: Promise<void>) => {
    let done = false;
    p.then(() => { done = true; });
    await Promise.resolve();
    await Promise.resolve();
    return done;
  };

  test('button is labelled and shows a shimmer until the name arrives', () => {
    mountEnvelope(root, { reducedMotion: false });
    expect(button().getAttribute('aria-label')).toBe('Відкрити запрошення');
    expect(root.classList.contains('is-loading')).toBe(true);
    expect(root.textContent).toContain('Торкніться, щоб відкрити');
  });

  test('the seal is an old wax impression: a wreath and two rings, no letters', () => {
    mountEnvelope(root, { reducedMotion: false });
    const seal = root.querySelector('.seal')!;
    expect(seal.textContent!.trim()).toBe('');
    expect(seal.querySelectorAll('.seal-imprint .seal-leaf').length).toBeGreaterThanOrEqual(16);
    expect(seal.querySelectorAll('.seal-imprint .seal-ring')).toHaveLength(2);
  });

  test('showGuest shows «Для Олега та Марії» and removes is-loading', () => {
    const env = mountEnvelope(root, { reducedMotion: false });
    env.showGuest('Олега та Марії');
    expect(root.querySelector('[data-env-name]')!.textContent).toBe('Олега та Марії');
    expect(root.textContent).toContain('Для');
    expect(root.classList.contains('is-loading')).toBe(false);
  });

  test('tap before data pauses half-way, resumes on data and opens', async () => {
    const onTap = vi.fn();
    const env = mountEnvelope(root, { reducedMotion: false, onTap });
    button().click();
    expect(onTap).toHaveBeenCalledOnce();
    expect(root.classList.contains('is-opening')).toBe(true);
    vi.advanceTimersByTime(925);
    expect(root.classList.contains('is-paused')).toBe(true);
    vi.advanceTimersByTime(5000);
    expect(await settled(env.opened)).toBe(false);
    env.showGuest('Олега та Марії');
    expect(root.classList.contains('is-paused')).toBe(false);
    expect(root.classList.contains('is-opening')).toBe(true);
    vi.advanceTimersByTime(924);
    expect(await settled(env.opened)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(await settled(env.opened)).toBe(true);
    expect(root.classList.contains('is-open')).toBe(true);
  });

  test('tap after data opens after the full duration', async () => {
    const env = mountEnvelope(root, { reducedMotion: false });
    env.showGuest('Олега та Марії');
    button().click();
    vi.advanceTimersByTime(1849);
    expect(await settled(env.opened)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(await settled(env.opened)).toBe(true);
  });

  test('reduced motion with data opens right after the tap', async () => {
    const env = mountEnvelope(root, { reducedMotion: true });
    env.showGuest('Олега та Марії');
    button().click();
    expect(await settled(env.opened)).toBe(true);
  });

  test('showNotFound shows the text, hides the name and ignores taps', async () => {
    const onTap = vi.fn();
    const env = mountEnvelope(root, { reducedMotion: true, onTap });
    env.showNotFound('Запрошення не знайдено.');
    expect(root.querySelector('[data-env-msg]')!.textContent).toBe('Запрошення не знайдено.');
    expect((root.querySelector('[data-env-msg]') as HTMLElement).hidden).toBe(false);
    expect((root.querySelector('.env-for') as HTMLElement).hidden).toBe(true);
    button().click();
    expect(onTap).not.toHaveBeenCalled();
    expect(await settled(env.opened)).toBe(false);
  });

  test('error while paused closes the envelope with the message', () => {
    const env = mountEnvelope(root, { reducedMotion: false });
    button().click();
    vi.advanceTimersByTime(925);
    env.showError('Не вдалося завантажити.');
    expect(root.classList.contains('is-paused')).toBe(false);
    expect(root.classList.contains('is-opening')).toBe(false);
    expect(root.querySelector('[data-env-msg]')!.textContent).toBe('Не вдалося завантажити.');
  });
});
