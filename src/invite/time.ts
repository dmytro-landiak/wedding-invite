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

const WEEKDAYS_FROM_SUNDAY = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота'];
const MONTHS_OF = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const kyivTime = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const two = (n: number) => String(n).padStart(2, '0');
const ymd = (iso: string) => kyivDate(new Date(iso)).split('-').map(Number);

/** «Неділя, 13 червня, 13:00» in Kyiv time. */
export function dateLine(iso: string): string {
  const [y, m, d] = ymd(iso);
  const weekday = WEEKDAYS_FROM_SUNDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS_OF[m - 1]}, ${kyivTime.format(new Date(iso))}`;
}

/** The Kyiv date as day, month and year joined by `sep`: «13.06.2027», «13 · 06 · 2027». */
export function numericDate(iso: string, sep = '.'): string {
  const [y, m, d] = ymd(iso);
  return [two(d), two(m), String(y)].join(sep);
}

export interface CalendarMonth {
  title: string;
  month: string;
  year: number;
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
  return { title: `${MONTHS[m - 1]} ${y}`, month: MONTHS[m - 1], year: y, weekdays: WEEKDAYS_FROM_MONDAY, cells, day: d };
}

/** Countdown numbers as shown: days as is, hours, minutes and seconds with two digits. */
export function countdownText(p: CountdownParts): { d: string; h: string; m: string; s: string } {
  return { d: String(p.days), h: two(p.hours), m: two(p.minutes), s: two(p.seconds) };
}

/** Fills [data-cd="d|h|m|s"] inside root every second. Returns a stop function. */
export function startCountdown(root: HTMLElement, target: Date): () => void {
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
      const title = root.querySelector<HTMLElement>('[data-cd-title]');
      if (title) title.hidden = true;
      if (timer) clearInterval(timer);
      return false;
    }
    const t = countdownText(parts);
    set('d', t.d);
    set('h', t.h);
    set('m', t.m);
    set('s', t.s);
    return true;
  };
  if (tick()) timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}
