import { expect, test } from 'vitest';
import { CONTENT } from '../src/content';
import { buildIcs, icsHref } from '../src/invite/ics';

test('buildIcs', () => {
  const ics = buildIcs(CONTENT, new Date('2027-01-01T00:00:00Z'));
  const lines = ics.split('\r\n');
  expect(lines[0]).toBe('BEGIN:VCALENDAR');
  expect(ics).toContain('DTSTART:20270821T120000Z');
  expect(ics).toContain('DTEND:20270821T200000Z');
  expect(ics).toContain('DTSTAMP:20270101T000000Z');
  expect(ics).toContain('SUMMARY:Весілля Дмитра й Олени');
  expect(ics.replace(/\r\n /g, '')).toMatch(/LOCATION:NASHE\\, .*Охримівці\\, Тернопільська область/);
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
});

test('icsHref is a data URL', () => {
  expect(icsHref(CONTENT).startsWith('data:text/calendar;charset=utf-8,BEGIN%3AVCALENDAR')).toBe(true);
});
