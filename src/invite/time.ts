import { TIME_ZONE } from '../config';

const WEEKDAYS_FROM_MONDAY = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];
const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];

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

export interface CalendarMonth {
  title: string;
  weekdays: string[];
  /** Day numbers in weeks from Monday; null pads the first and last week. */
  cells: (number | null)[];
  day: number;
}

/** The month of the wedding (Kyiv date) as a calendar page. */
export function calendarMonth(start: string): CalendarMonth {
  const [y, m, d] = kyivDate(new Date(start)).split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return { title: `${MONTHS[m - 1]} ${y}`, weekdays: WEEKDAYS_FROM_MONDAY, cells, day: d };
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
