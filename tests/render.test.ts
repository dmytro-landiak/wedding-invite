import { describe, expect, test } from 'vitest';
import { CONTENT } from '../src/content';
import { albumState, renderInvite } from '../src/invite/render';
import type { GuestResponse } from '../src/types';

const base: GuestResponse = {
  guest: { envelopeName: 'Олега та Марії', salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
    plusOne: false, kids: false, stay: false, task: '' },
  answer: null,
  contact: { name: 'Олена', phone: '+380000000001', jarUrl: '', albumOpen: '' },
};
const now = new Date('2027-05-01T12:00:00+03:00');

function render(patch: { guest?: Partial<GuestResponse['guest']>; contact?: Partial<GuestResponse['contact']> } = {}, at = now) {
  const d = { ...base, guest: { ...base.guest, ...patch.guest }, contact: { ...base.contact, ...patch.contact } };
  const root = document.createElement('div');
  root.innerHTML = renderInvite(CONTENT, d, 'k7Qx9pLm', at);
  return root;
}

test('greets the guest', () => {
  const root = render();
  expect(root.querySelector('.hero-salutation')!.textContent).toBe('Любі');
  expect(root.querySelector('.hero-name')!.textContent).toBe('Олег та Марія,');
});

test('sections follow the spec order', () => {
  const root = render({ guest: { stay: true, kids: true, task: 'Тост' }, contact: { jarUrl: 'https://send.monobank.ua/jar/x' } });
  const blocks = [...root.querySelectorAll('[data-block]')].map((e) => e.getAttribute('data-block'));
  expect(blocks).toEqual(['hero', 'date', 'venue', 'program', 'dress', 'stay', 'kids', 'task', 'gifts', 'rsvp', 'album', 'footer']);
  expect(root.querySelectorAll('.prog-item')).toHaveLength(4);
  expect(root.querySelector('#rsvp')).not.toBeNull();
});

describe('personal blocks', () => {
  test.each(['stay', 'kids'] as const)('%s only with the flag', (flag) => {
    expect(render().querySelector(`[data-block="${flag}"]`)).toBeNull();
    expect(render({ guest: { [flag]: true } }).querySelector(`[data-block="${flag}"]`)).not.toBeNull();
  });

  test('task only when set, escaped', () => {
    expect(render().querySelector('[data-block="task"]')).toBeNull();
    const root = render({ guest: { task: '<b>x</b>' } });
    expect(root.querySelector('[data-block="task"]')!.innerHTML).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(root.querySelector('[data-block="task"] b')).toBeNull();
  });

  test('names are escaped', () => {
    const root = render({ guest: { name: '<img src=x onerror=alert(1)>' } });
    expect(root.querySelector('img[onerror]')).toBeNull();
  });
});

test('jar button only with a link', () => {
  expect(render().querySelector('[data-block="gifts"] a')).toBeNull();
  const a = render({ contact: { jarUrl: 'https://send.monobank.ua/jar/x' } }).querySelector('[data-block="gifts"] a')!;
  expect(a.getAttribute('href')).toBe('https://send.monobank.ua/jar/x');
  expect(a.textContent).toBe('Поповнити банку');
});

test('footer phone link', () => {
  const root = render();
  expect(root.querySelector('[data-block="footer"] a[href="tel:+380000000001"]')).not.toBeNull();
  expect(render({ contact: { phone: '', name: '' } }).querySelector('[data-block="footer"]')!.textContent).not.toContain('Маєте питання');
});

test('calendar file link', () => {
  const a = render().querySelector('a[download="vesillia-dmytra-y-oleny.ics"]')!;
  expect(a.getAttribute('href')!.startsWith('data:text/calendar')).toBe(true);
  expect(a.textContent).toBe('Додати в календар');
});

describe('album block', () => {
  test('soon before the open date', () => {
    expect(render().querySelector('[data-block="album"]')!.textContent).toContain('Альбом відкриється в день весілля');
    expect(render({ contact: { albumOpen: '2027-08-21' } }).querySelector('[data-block="album"] a')).toBeNull();
  });

  test('open on the day links to the album', () => {
    const root = render({ contact: { albumOpen: '2027-08-21' } }, new Date('2027-08-21T08:00:00+03:00'));
    const hrefs = [...root.querySelectorAll('[data-block="album"] a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['album/?g=k7Qx9pLm#add', 'album/?g=k7Qx9pLm']);
  });

  test('albumState', () => {
    expect(albumState('', now)).toBe('soon');
    expect(albumState('2027-05-02', now)).toBe('soon');
    expect(albumState('2027-05-01', now)).toBe('open');
  });
});

test('reveal markers and drawn lines', () => {
  const root = render();
  expect(root.querySelectorAll('.rv').length).toBeGreaterThan(20);
  expect(root.querySelectorAll('[data-draw]')).toHaveLength(2);
});

test('hero photo comes in two widths', () => {
  const img = render().querySelector<HTMLImageElement>('[data-block="hero"] img.hero-photo')!;
  expect(img.getAttribute('srcset')).toContain('couple-800.webp 800w');
  expect(img.getAttribute('srcset')).toContain('couple-1333.webp 1333w');
  expect(img.getAttribute('sizes')).toBeTruthy();
});

test('venue block shows the venue photo with its credit', () => {
  const venue = render().querySelector('[data-block="venue"]')!;
  const img = venue.querySelector<HTMLImageElement>('img.venue-photo')!;
  expect(img.getAttribute('src')).toContain('tent-800.webp');
  expect(img.getAttribute('srcset')).toContain('tent-1200.webp 1200w');
  expect(img.getAttribute('alt')).toContain('всередині');
  expect(img.getAttribute('alt')).toBeTruthy();
  expect(img.getAttribute('loading')).toBe('lazy');
  expect(venue.querySelector('figcaption')!.textContent).toContain('NASHE');
});
