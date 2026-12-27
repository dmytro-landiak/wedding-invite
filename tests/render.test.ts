import { describe, expect, test } from 'vitest';
import { CONTENT } from '../src/content';
import { albumState, isGroup, renderInvite } from '../src/invite/render';
import type { Answer, GuestResponse } from '../src/types';

const base: GuestResponse = {
  guest: { salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
    plusOne: false, kids: false, kidsInvited: 0, stay: false, afterparty: false },
  answer: null,
  contact: { jarUrl: '', albumOpen: '', answersClose: '' },
};
const now = new Date('2027-05-01T12:00:00+03:00');

function render(patch: { guest?: Partial<GuestResponse['guest']>; contact?: Partial<GuestResponse['contact']>; attending?: 'yes' | 'no' } = {}, at = now) {
  const d = { ...base, guest: { ...base.guest, ...patch.guest }, contact: { ...base.contact, ...patch.contact },
    answer: patch.attending ? { attending: patch.attending, who: [], plusOneName: '', kidsCount: null, transfer: '', drinks: [], songs: ['', '', ''] } as Answer : null };
  const root = document.createElement('div');
  root.innerHTML = renderInvite(CONTENT, d, 'k7Qx9pLm', at);
  return root;
}
const text = (root: Element, sel: string) => root.querySelector(sel)!.textContent!.replace(/\s+/g, ' ').trim();

test('sections follow the approved mockup', () => {
  const root = render({ guest: { stay: true } });
  const blocks = [...root.querySelectorAll('[data-block]')].map((e) => e.getAttribute('data-block'));
  expect(blocks).toEqual(['hero', 'greeting', 'savethedate', 'date', 'program', 'venue', 'dress', 'details', 'stay', 'gifts',
    'rsvp', 'album', 'countdown', 'footer']);
  expect(root.querySelector('#rsvp')).not.toBeNull();
});

test('the RSVP block goes from its title straight to the questions', () => {
  const rsvp = render().querySelector('[data-block="rsvp"]')!;
  expect(text(rsvp, 'h2')).toBe('Підтвердіть присутність');
  expect(rsvp.querySelector('.sub')).toBeNull();
  expect(rsvp.textContent).not.toContain('заповніть анкету');
});

test('first screen: the couple, the date and the music player', () => {
  const hero = render().querySelector('[data-block="hero"]')!;
  expect(text(hero, '.h-names')).toBe('Дмитро & Олена');
  expect(text(hero, '.h-date')).toBe('13.06.2027');
  expect(hero.querySelector('img.h-bg')!.getAttribute('src')).toContain('img/couple/hero.webp');
  const button = hero.querySelector('button.h-btn')!;
  expect(button.getAttribute('aria-label')).toBe('Музика');
  expect(button.getAttribute('aria-pressed')).toBe('false');
  expect(text(hero, '.h-hint')).toBe('[увімкнути музику]');
});

test('greets the guest, escaped', () => {
  const root = render();
  expect(text(root, '.greet-sal')).toBe('Любі');
  expect(text(root, '.greet-name')).toBe('Олег та Марія!');
  expect(render({ guest: { name: '<img src=x onerror=alert(1)>' } }).querySelector('img[onerror]')).toBeNull();
  expect(text(root, '[data-block="greeting"]')).not.toContain('Тернопіль');
});

test('the calendar shows June 2027 from Monday with the 13th marked, a Sunday at 13:00', () => {
  const date = render().querySelector('[data-block="date"]')!;
  expect(text(date, '.cal-month')).toBe('Червень 2027');
  expect(date.querySelectorAll('.cal-grid .wd')).toHaveLength(7);
  expect(text(date, '.cal-grid .wd')).toBe('пн');
  const days = [...date.querySelectorAll('.cal-grid span:not(.wd)')].map((c) => c.textContent).filter(Boolean);
  expect(days).toHaveLength(30);
  expect(text(date, '.cal-grid .on')).toBe('13');
  expect(text(date, '.cal-when')).toBe('Неділя, 13 червня, 13:00');
  expect(text(date, '.c-date')).toBe('13 · 06 · 2027');
});

describe('programme', () => {
  const items = (root: Element) => [...root.querySelectorAll('.pg-l')].map((l) => [l.querySelector('b')!.textContent, l.querySelector('span')!.textContent]);

  test('four points, the last one closes the evening', () => {
    expect(items(render())).toEqual([
      ['13:00', 'Збір гостейі фуршет'], ['14:00', 'Церемонія'], ['15:30', 'Банкет'], ['23:00', 'Завершеннясвяткування'],
    ]);
    expect(render().querySelectorAll('.pg-l br')).toHaveLength(2);
  });

  test('afterparty guests see «Афтепаті» at 23:00', () => {
    expect(items(render({ guest: { afterparty: true } }))[3]).toEqual(['23:00', 'Афтепаті']);
  });

  test('three photos, a dotted path and the heart on it', () => {
    const pg = render().querySelector('.pg')!;
    expect(pg.querySelectorAll('.pg-photo img')).toHaveLength(3);
    expect(pg.querySelector('.pg-path path')!.getAttribute('stroke-dasharray')).toBe('.1 9.5');
    expect(pg.querySelector('.pg-heart')).not.toBeNull();
  });
});

test('venue: NASHE, the village, a map button and the photo credit', () => {
  const venue = render().querySelector('[data-block="venue"]')!;
  expect(text(venue, '.v-name')).toBe('NASHE');
  expect(text(venue, '.v-addr')).toBe('с. Охримівці, Тернопільська область');
  const a = venue.querySelector('a.btn-o')!;
  expect(a.getAttribute('href')).toBe(CONTENT.venue.mapUrl);
  expect(a.getAttribute('target')).toBe('_blank');
  expect(text(venue, '.credit')).toBe('Фото: NASHE');
  expect(venue.querySelector('img.bg')!.getAttribute('srcset')).toContain('nashe-1400.webp 1400w');
});

test('dress code: words and five labelled fabric circles', () => {
  const dress = render().querySelector('[data-block="dress"]')!;
  expect(text(dress, 'h2')).toBe('чорне, біле, срібло');
  expect([...dress.querySelectorAll('.sw figcaption')].map((e) => e.textContent)).toEqual(['Срібло', 'Білий', 'Молочний', 'Бежевий', 'Чорний']);
  expect(dress.querySelectorAll('.sw svg')).toHaveLength(5);
});

describe('details', () => {
  test('cottages only for guests with the stay flag, booked through Instagram', () => {
    expect(render().querySelector('[data-block="stay"]')).toBeNull();
    const stay = render({ guest: { stay: true } }).querySelector('[data-block="stay"]')!;
    const a = stay.querySelector('a')!;
    expect(a.textContent).toBe('Забронювати');
    expect(a.getAttribute('href')).toBe('https://www.instagram.com/nashe_relaxzone');
    expect(stay.textContent).not.toMatch(/\+380|грн/);
  });

  test('the jar button uses the jar link, else is not shown', () => {
    const jar = (contact: Partial<GuestResponse['contact']>) => render({ contact }).querySelector('[data-block="gifts"] a.jar');
    expect(jar({})).toBeNull();
    expect(jar({ jarUrl: 'https://send.monobank.ua/jar/x' })!.getAttribute('href')).toBe('https://send.monobank.ua/jar/x');
    expect(jar({ jarUrl: 'javascript:alert(1)' })).toBeNull();
    expect(jar({ jarUrl: 'https://send.monobank.ua/jar/x' })!.textContent).toBe('Поповнити банку');
  });

  test('no kids block, no personal request, no contact line', () => {
    const root = render({ guest: { kids: true } });
    expect(root.querySelector('[data-block="kids"], [data-block="task"]')).toBeNull();
    expect(root.textContent).not.toContain('Тост');
    expect(root.textContent).not.toContain('+380000000001');
    expect(root.textContent).not.toContain('Маєте питання');
  });
});

describe('album block', () => {
  test('the photo frame has no tape on it', () => {
    expect(render().querySelector('[data-block="album"] .tape')).toBeNull();
  });

  test('soon before the open date', () => {
    expect(text(render(), '[data-block="album"]')).toContain('Альбом відкриється в день весілля');
    expect(render({ contact: { albumOpen: '2027-08-21' } }).querySelector('[data-block="album"] a')).toBeNull();
  });

  test('on the day the album is for those who answered yes', () => {
    const day = new Date('2027-08-21T08:00:00+03:00');
    const at = (attending?: 'yes' | 'no') => render({ contact: { albumOpen: '2027-08-21' }, attending }, day);
    expect(at().querySelector('[data-block="album"] a')).toBeNull();
    expect(text(at(), '.album-soon')).toBe('Підтвердіть присутність, і альбом відкриється');
    expect(at('no').querySelector('[data-block="album"] a')).toBeNull();
    expect(text(at('no'), '.album-soon')).toBe('Альбом доступний гостям свята');
  });

  test('once answers are closed, a guest without one is sent to the QR code', () => {
    const root = render({ contact: { albumOpen: '2027-08-21', answersClose: '2027-08-21' } }, new Date('2027-08-21T08:00:00+03:00'));
    expect(text(root, '.album-soon')).toBe('Відскануйте QR-код на столі, щоб відкрити альбом');
  });

  test('open on the day links to the album', () => {
    const root = render({ contact: { albumOpen: '2027-08-21' }, attending: 'yes' }, new Date('2027-08-21T08:00:00+03:00'));
    const hrefs = [...root.querySelectorAll('[data-block="album"] a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['album/?g=k7Qx9pLm#add', 'album/?g=k7Qx9pLm&show=1']);
  });

  test('albumState', () => {
    expect(albumState('', now)).toBe('soon');
    expect(albumState('2027-05-02', now)).toBe('soon');
    expect(albumState('2027-05-01', now)).toBe('open');
  });
});

test('countdown is filled at render time and says so once the day has come', () => {
  const cd = render().querySelector('[data-block="countdown"]')!;
  expect(cd.querySelector('[data-cd="d"]')!.textContent).toBe('43');
  expect(cd.querySelector('[data-cd="h"]')!.textContent).toBe('01');
  expect([...cd.querySelectorAll('.cd-c span')].map((s) => s.textContent)).toEqual(['Днів', 'Годин', 'Хвилин', 'Секунд']);
  expect(text(render({}, new Date('2027-06-13T14:00:00+03:00')), '[data-block="countdown"] .cd-row')).toBe('Свято вже почалося!');
});

test('closing ends with «Чекаємо на вас!»', () => {
  const f = render().querySelector('[data-block="footer"]')!;
  expect(text(f, '.names')).toBe('Дмитро & Олена');
  expect(text(f, '.f-date')).toBe('13 · 06 · 2027');
  expect(f.lastElementChild!.textContent).toBe('Чекаємо на вас!');
});

test('a guest answers for a group with more than one place', () => {
  expect(isGroup({ ...base.guest, participants: ['Олег'] })).toBe(false);
  expect(isGroup({ ...base.guest, participants: ['Олег'], plusOne: true })).toBe(true);
  expect(isGroup(base.guest)).toBe(true);
});

test('the album block does not talk about registration or apps', () => {
  expect(render().querySelector('[data-block="album"]')!.textContent).not.toMatch(/реєстрац|застосунк/);
});
