import { TIME_ZONE } from '../config';

const WEEKDAYS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

const kyivFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Calendar date in Kyiv as 'YYYY-MM-DD'. */
export function kyivDate(d: Date): string {
  return kyivFmt.format(d);
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function countdownParts(target: Date, now: Date): CountdownParts | null {
  let left = Math.floor((target.getTime() - now.getTime()) / 1000);
  if (left <= 0) return null;
  const days = Math.floor(left / 86400);
  left -= days * 86400;
  const hours = Math.floor(left / 3600);
  left -= hours * 3600;
  const minutes = Math.floor(left / 60);
  return { days, hours, minutes, seconds: left - minutes * 60 };
}

export interface Day {
  wd: string;
  d: number;
}

export function calendarStrip(start: string): { prev: Day; day: Day & { month: string }; next: Day } {
  const [y, m, d] = kyivDate(new Date(start)).split('-').map(Number);
  const at = (shift: number) => new Date(Date.UTC(y, m - 1, d + shift));
  const day = (date: Date): Day => ({ wd: WEEKDAYS[date.getUTCDay()], d: date.getUTCDate() });
  const main = at(0);
  return { prev: day(at(-1)), day: { ...day(main), month: MONTHS[main.getUTCMonth()] }, next: day(at(1)) };
}

const two = (n: number) => String(n).padStart(2, '0');

/** Fills [data-cd="d|h|m|s"] inside root; with reduced motion it updates once a minute. Returns a stop function. */
export function startCountdown(root: HTMLElement, target: Date, reducedMotion: boolean): () => void {
  const set = (key: string, value: string) => {
    const el = root.querySelector(`[data-cd="${key}"]`);
    if (el) el.textContent = value;
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  const tick = () => {
    const parts = countdownParts(target, new Date());
    if (!parts) {
      const wrap = root.querySelector('[data-cd-wrap]');
      if (wrap) wrap.textContent = 'Свято вже почалося!';
      if (timer) clearInterval(timer);
      return false;
    }
    set('d', String(parts.days));
    set('h', two(parts.hours));
    set('m', two(parts.minutes));
    set('s', two(parts.seconds));
    return true;
  };
  if (tick()) timer = setInterval(tick, reducedMotion ? 60000 : 1000);
  return () => clearInterval(timer);
}
