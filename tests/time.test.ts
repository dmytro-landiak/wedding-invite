import { afterEach, describe, expect, test, vi } from 'vitest';
import { calendarMonth, countdownParts, countdownText, dateLine, kyivDate, numericDate, startCountdown } from '../src/invite/time';

describe('countdownParts', () => {
  test('splits the remaining time', () => {
    expect(countdownParts(new Date('2027-08-21T15:00:00+03:00'), new Date('2027-08-20T13:59:30+03:00')))
      .toEqual({ days: 1, hours: 1, minutes: 0, seconds: 30 });
  });
  test('null once the time has come', () => {
    expect(countdownParts(new Date('2027-08-21T15:00:00+03:00'), new Date('2027-08-21T15:00:00+03:00'))).toBeNull();
  });
});

describe('calendarMonth', () => {
  test('the whole month, weeks from Monday, the day marked', () => {
    const m = calendarMonth('2027-06-13T12:00:00+03:00');
    expect(m.title).toBe('Червень 2027');
    expect(m.weekdays).toEqual(['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд']);
    expect(m.day).toBe(13);
    expect(m.cells).toHaveLength(35);
    expect(m.cells.slice(0, 3)).toEqual([null, 1, 2]);
    expect(m.cells.indexOf(13) % 7).toBe(6);
    expect(m.cells.filter((c) => c != null)).toHaveLength(30);
    expect(m.cells.slice(31)).toEqual([null, null, null, null]);
  });
  test('a month that starts on Monday needs no blanks', () => {
    const m = calendarMonth('2027-02-10T12:00:00+02:00');
    expect(m.cells).toHaveLength(28);
    expect(m.cells[0]).toBe(1);
  });
  test('uses the Kyiv date', () => {
    expect(calendarMonth('2027-06-30T23:30:00Z').title).toBe('Липень 2027');
  });
});

describe('date lines', () => {
  test('weekday, day, month and time in Kyiv', () => {
    expect(dateLine('2027-06-13T13:00:00+03:00')).toBe('Неділя, 13 червня, 13:00');
    expect(dateLine('2027-06-12T21:30:00Z')).toBe('Неділя, 13 червня, 00:30');
  });
  test('numeric date with any separator', () => {
    expect(numericDate('2027-06-13T13:00:00+03:00')).toBe('13.06.2027');
    expect(numericDate('2027-06-13T13:00:00+03:00', ' · ')).toBe('13 · 06 · 2027');
  });
  test('countdown text pads all but the days', () => {
    expect(countdownText({ days: 175, hours: 9, minutes: 4, seconds: 0 })).toEqual({ d: '175', h: '09', m: '04', s: '00' });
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
