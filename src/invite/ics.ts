import type { Content } from '../types';

const SUMMARY = 'Весілля Дмитра й Олени';
const DURATION_HOURS = 8;

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** Folds a content line to 75 octets as RFC 5545 asks, without splitting a UTF-8 character. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length ? 74 : 75;
    if (size + n > limit) {
      out.push(cur);
      cur = '';
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs(c: Content, now = new Date()): string {
  const start = new Date(c.start);
  const end = new Date(start.getTime() + DURATION_HOURS * 3600 * 1000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//wedding-invite//UK',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:wedding-dmytro-olena@dmytro-landiak.github.io',
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${text(SUMMARY)}`,
    `LOCATION:${text(`${c.venue.name}, ${c.venue.address.replace(/^.*·\s*/, '')}`)}`,
    `DESCRIPTION:${text(`${c.couple.groom} & ${c.couple.bride} запрошують на весілля. ${c.venue.about}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function icsHref(c: Content): string {
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(buildIcs(c));
}
