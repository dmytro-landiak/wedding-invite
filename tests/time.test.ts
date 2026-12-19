import { afterEach, describe, expect, test, vi } from 'vitest';
import { calendarStrip, countdownParts, kyivDate, startCountdown } from '../src/invite/time';

describe('countdownParts', () => {
  test('splits the remaining time', () => {
    expect(countdownParts(new Date('2027-08-21T15:00:00+03:00'), new Date('2027-08-20T13:59:30+03:00')))
      .toEqual({ days: 1, hours: 1, minutes: 0, seconds: 30 });
  });
  test('null once the time has come', () => {
    expect(countdownParts(new Date('2027-08-21T15:00:00+03:00'), new Date('2027-08-21T15:00:00+03:00'))).toBeNull();
  });
});

describe('calendarStrip', () => {
  test('day with neighbours', () => {
    expect(calendarStrip('2027-08-21T15:00:00+03:00')).toEqual(
      { prev: { wd: 'пт', d: 20 }, day: { wd: 'сб', d: 21, month: 'серпня' }, next: { wd: 'нд', d: 22 } });
  });
  test('month boundary', () => {
    expect(calendarStrip('2027-08-31T15:00:00+03:00').next).toEqual({ wd: 'ср', d: 1 });
  });
});

test('kyivDate crosses midnight', () => {
  expect(kyivDate(new Date('2027-08-20T22:30:00Z'))).toBe('2027-08-21');
});

describe('startCountdown', () => {
  afterEach(() => vi.useRealTimers());
  const mount = () => {
    const root = document.createElement('div');
    root.innerHTML = '<div data-cd-wrap><span data-cd="d"></span><span data-cd="h"></span><span data-cd="m"></span><span data-cd="s"></span></div>';
    return root;
  };
  const text = (root: HTMLElement) => ['d', 'h', 'm', 's'].map((k) => root.querySelector(`[data-cd="${k}"]`)!.textContent);

  test('ticks every second', () => {
    vi.useFakeTimers({ now: new Date('2027-08-20T13:59:30+03:00') });
    const root = mount();
    const stop = startCountdown(root, new Date('2027-08-21T15:00:00+03:00'), false);
    expect(text(root)).toEqual(['1', '01', '00', '30']);
    vi.advanceTimersByTime(1000);
    expect(text(root)).toEqual(['1', '01', '00', '29']);
    stop();
  });

  test('reduced motion updates once a minute', () => {
    vi.useFakeTimers({ now: new Date('2027-08-20T13:59:30+03:00') });
    const root = mount();
    startCountdown(root, new Date('2027-08-21T15:00:00+03:00'), true);
    vi.advanceTimersByTime(1000);
    expect(text(root)[3]).toBe('30');
    vi.advanceTimersByTime(59000);
    expect(text(root)[3]).toBe('30');
    expect(text(root)[2]).toBe('59');
  });

  test('after the start shows a message', () => {
    vi.useFakeTimers({ now: new Date('2027-08-21T16:00:00+03:00') });
    const root = mount();
    startCountdown(root, new Date('2027-08-21T15:00:00+03:00'), false);
    expect(root.querySelector('[data-cd-wrap]')!.textContent).toBe('Свято вже почалося!');
  });
});
