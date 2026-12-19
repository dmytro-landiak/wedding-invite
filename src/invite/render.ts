import { esc } from '../html';
import type { Content, GuestResponse, ProgramIcon } from '../types';
import { icsHref } from './ics';
import { calendarMonth, kyivDate } from './time';

export { esc };

export function albumState(albumOpen: string, now: Date): 'soon' | 'open' {
  return albumOpen && kyivDate(now) >= albumOpen ? 'open' : 'soon';
}

const telHref = (phone: string) => 'tel:' + phone.replace(/[^\d+]/g, '');

const ICONS: Record<ProgramIcon, string> = {
  heart: '<path d="M12 20s-7-4.4-9-8.6C1.6 8.3 3.6 5 7 5c2 0 3.6 1.2 5 3 1.4-1.8 3-3 5-3 3.4 0 5.4 3.3 4 6.4-2 4.2-9 8.6-9 8.6z"/>',
  rings: '<circle cx="9" cy="15" r="5"/><circle cx="15" cy="15" r="5"/><path d="M10 7l2-3 2 3-2 2z"/>',
  dinner: '<circle cx="12" cy="13" r="5.5"/><circle cx="12" cy="13" r="3"/><path d="M3 5v5a1.5 1.5 0 0 0 3 0V5M4.5 10v10M21 5c-1.5 0-2.5 2-2.5 5H21v10"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
};

const STEP = 170;

/** Wavy line through the program items, one bend per item, as in the mockup. */
function programPath(n: number): string {
  let d = `M150 0 C 290 60, 290 140, 150 ${STEP}`;
  for (let i = 1; i < n; i++) d += ` S ${i % 2 ? 10 : 290} ${STEP * i + 110}, 150 ${STEP * (i + 1)}`;
  return d;
}

/** Responsive sizes for the couple photo: half the screen beside the text on wide screens, full width on phones. */
export const HERO_SIZES = '(min-width: 900px) 50vw, 100vw';
export const heroSrcset = (img: string) => `${img}hero-800.webp 800w, ${img}hero-1333.webp 1333w`;

function hero(c: Content, d: GuestResponse): string {
  const img = import.meta.env.BASE_URL + 'img/';
  const { groom, bride } = c.couple;
  return `<section class="hero" data-block="hero">
  <div class="hero-media">
    <img class="hero-photo" src="${img}hero-800.webp" srcset="${heroSrcset(img)}" sizes="${HERO_SIZES}"
      width="1333" height="2000" alt="${esc(groom)} і ${esc(bride)}" fetchpriority="high" decoding="async">
    <div class="hero-over">
      <h1 class="hero-couple rv"><span>${esc(groom)}</span> <span class="amp">&amp;</span> <span>${esc(bride)}</span></h1>
      <p class="hero-date rv">${esc(c.dateLabel)}</p>
    </div>
  </div>
  <div class="hero-text">
    <p class="hero-salutation rv">${esc(d.guest.salutation)}</p>
    <p class="hero-name rv">${esc(d.guest.name)},</p>
    <p class="hero-invite rv">${esc(c.invite)}</p>
    <p class="hero-region rv">${esc(c.region)}</p>
  </div>
</section>`;
}

/** Section title that mixes a display serif word with a script word, like a printed invitation. */
const heading = (main: string, script: string) =>
  `<h2 class="section-title rv"><span class="st-main">${main}</span> <span class="st-script">${script}</span></h2>`;

const HEART = '<svg class="cal-heart" data-draw viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M50 90 C 22 70, 2 50, 9 29 C 15 11, 40 8, 50 29 C 60 8, 85 11, 91 29 C 98 50, 78 70, 50 90 Z" vector-effect="non-scaling-stroke"/></svg>';

function date(c: Content): string {
  const cal = calendarMonth(c.start);
  const cells = cal.cells.map((n) => n == null
    ? '<span class="cal-cell" aria-hidden="true"></span>'
    : n === cal.day
      ? `<span class="cal-cell is-day"><span class="cal-num">${n}</span>${HEART}</span>`
      : `<span class="cal-cell">${n}</span>`).join('');
  const circle = (key: string, label: string) =>
    `<div class="cd-circle"><span class="cd-num" data-cd="${key}">–</span><span class="cd-label">${label}</span></div>`;
  return `<section class="band dark wave date" data-block="date">
  ${heading('Збережіть', 'дату')}
  <div class="cal rv" role="group" aria-label="${esc(c.dateLabel)}">
    <p class="cal-title">${cal.title}</p>
    <div class="cal-grid">${cal.weekdays.map((w) => `<span class="cal-wd">${w}</span>`).join('')}${cells}</div>
  </div>
  <p class="cd-title rv">Побачимось через…</p>
  <div class="cd-circles rv" data-cd-wrap>${circle('d', 'днів')}${circle('h', 'год')}${circle('m', 'хв')}${circle('s', 'сек')}</div>
  <a class="btn btn-outline rv" href="${icsHref(c)}" download="vesillia-dmytra-y-oleny.ics">Додати в календар</a>
</section>`;
}

function venue(c: Content): string {
  const v = c.venue;
  const img = import.meta.env.BASE_URL + 'img/';
  return `<section class="band center venue" data-block="venue">
  ${heading('Місце', 'святкування')}
  <figure class="venue-figure rv">
    <img class="venue-photo" src="${img}nashe-800.webp" srcset="${img}nashe-800.webp 800w, ${img}nashe-1400.webp 1400w"
      sizes="(min-width: 1040px) 1000px, 100vw" width="1400" height="1050" loading="lazy" decoding="async"
      alt="Біле шатро ${esc(v.name)} посеред зелені біля озера, вигляд згори">
    <figcaption>Фото: ${esc(v.name)}</figcaption>
  </figure>
  <p class="venue-name rv">${esc(v.name)}</p>
  <p class="venue-address rv">${esc(v.address)}</p>
  <p class="lead rv">${esc(v.about)}</p>
  <a class="btn btn-outline rv" href="${esc(v.mapUrl)}" target="_blank" rel="noopener">Переглянути на мапі</a>
</section>`;
}

function program(c: Content): string {
  const n = c.program.length;
  const path = programPath(n);
  const items = c.program.map((p, i) => `<div class="prog-item rv ${i % 2 ? 'right' : 'left'}" style="top:${40 + STEP * i}px">
      <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true">${ICONS[p.icon]}</svg>
      <p class="prog-title">${esc(p.title)}</p><p class="prog-time">${esc(p.time)}</p>
    </div>`).join('');
  return `<section class="band soft wave" data-block="program">
  ${heading('Програма', 'дня')}
  <div class="prog" data-draw style="height:${STEP * n}px">
    <svg class="prog-svg" width="300" height="${STEP * n}" viewBox="0 0 300 ${STEP * n}" aria-hidden="true"><path class="prog-line" pathLength="1" d="${path}"/></svg>
    <div class="prog-leaf" aria-hidden="true" style="offset-path: path('${path}')"></div>
    ${items}
  </div>
</section>`;
}

const FIGURES = {
  dress: `<svg viewBox="0 0 120 240" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M47 12 L45 42 M73 12 L75 42"/>
    <path d="M45 42 L60 64 L75 42"/>
    <path d="M45 42 C41 58 43 76 50 92 M75 42 C79 58 77 76 70 92"/>
    <path d="M50 92 Q60 96 70 92"/>
    <path d="M50 92 C42 138 28 186 12 230 M70 92 C78 138 92 186 108 230"/>
    <path d="M12 230 Q26 225 38 232 Q50 238 60 233 Q70 238 82 232 Q94 225 108 230"/>
    <path d="M57 98 C53 146 44 192 38 232 M64 98 C69 146 78 192 82 232"/>
    <path d="M50 92 C55 88 65 88 70 92"/>
  </g></svg>`,
  suit: `<svg viewBox="0 0 120 240" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M30 42 C40 33 50 30 60 30 C70 30 80 33 90 42"/>
    <path d="M30 42 L26 122 L56 128 M90 42 L94 122 L64 128"/>
    <path d="M51 31 L45 60 L60 94 M69 31 L75 60 L60 94"/>
    <path d="M54 38 L60 41 L54 44 Z M66 38 L60 41 L66 44 Z"/>
    <path d="M60 45 L60 94"/>
    <circle cx="60" cy="104" r="1.6"/><circle cx="60" cy="115" r="1.6"/>
    <path d="M30 42 L19 120 L27 122 M90 42 L101 120 L93 122"/>
    <path d="M77 66 L85 63 L86 67"/>
    <path d="M34 126 L38 230 L56 230 L60 134 L64 230 L82 230 L86 126"/>
  </g></svg>`,
};

function dress(c: Content): string {
  const dc = c.dressCode;
  const swatches = dc.swatches.map((s) =>
    `<div class="swatch"><span class="satin" style="--c:${esc(s.hex)}"></span><p class="swatch-name">${esc(s.name)}</p></div>`).join('');
  const looks = dc.looks.map((l) => `<article class="look rv">${FIGURES[l.figure]}
      <p class="look-title">${esc(l.title)}</p><p class="body">${esc(l.text)}</p></article>`).join('');
  return `<section class="band center" data-block="dress">
  ${heading('Дрес-код', 'наші кольори')}
  <p class="dress-style rv">${esc(dc.style)}</p>
  <p class="lead rv">${esc(dc.intro)}</p>
  <div class="swatches rv">${swatches}</div>
  <div class="looks">${looks}</div>
  <p class="body small rv">${dc.tips.map(esc).join(' ')}</p>
</section>`;
}

function stay(c: Content): string {
  return `<section class="band band-card" data-block="stay">
  <div class="card rv">
    <p class="label">Якщо залишаєтесь на ніч</p>
    <p class="card-title">Будиночки біля озера</p>
    <p class="body">${esc(c.stay.text)}</p>
    <div class="price"><span>Ціна</span><span class="strong">${esc(c.stay.price)}</span></div>
    <p class="body small">Будиночків небагато, тож бронюйте заздалегідь, напряму в бази.</p>
    <a class="btn btn-solid btn-block" href="${esc(telHref(c.stay.phone))}">Забронювати · ${esc(c.stay.phone)}</a>
  </div>
</section>`;
}

function kids(c: Content): string {
  return `<section class="band band-card" data-block="kids">
  <div class="card card-soft rv">
    <p class="label">Для ваших діток</p>
    <p class="card-title">Дітям теж буде весело</p>
    <p class="body">${esc(c.kids)}</p>
  </div>
</section>`;
}

function task(text: string): string {
  return `<section class="band band-card" data-block="task">
  <div class="card card-line rv">
    <p class="label">Особисте прохання</p>
    <p class="task-text">${esc(text)}</p>
  </div>
</section>`;
}

function gifts(c: Content, jarUrl: string, armyUrl: string): string {
  const ua = c.ukraine;
  return `<section class="band soft wave center" data-block="gifts">
  ${heading('Подарунки', 'від серця')}
  <p class="card-title rv">Найкращий подарунок — ваша присутність</p>
  <p class="lead rv">${esc(c.gifts)}</p>
  ${jarUrl ? `<a class="btn btn-solid jar rv" href="${esc(jarUrl)}" target="_blank" rel="noopener">Поповнити банку</a>` : ''}
  <div class="ukraine rv">
    <span class="ua-heart" aria-hidden="true"></span>
    <p class="ua-title">${esc(ua.title)}</p>
    <p class="body">${esc(ua.text)}</p>
    <a class="btn btn-outline army" href="${esc(armyUrl || ua.url)}" target="_blank" rel="noopener">${esc(ua.button)}</a>
  </div>
</section>`;
}

function rsvp(): string {
  return `<section class="band dark wave" data-block="rsvp">
  ${heading('Підтвердження', 'присутності')}
  <div id="rsvp" class="rsvp-card rv"></div>
</section>`;
}

function album(c: Content, albumOpen: string, token: string, now: Date): string {
  const link = `album/?g=${encodeURIComponent(token)}`;
  const actions = albumState(albumOpen, now) === 'open'
    ? `<div class="album-actions"><a class="btn btn-solid btn-block" href="${link}#add">Додати фото</a><a class="btn btn-outline btn-block" href="${link}">Дивитися альбом</a></div>`
    : '<p class="album-soon">Альбом відкриється в день весілля</p>';
  return `<section class="band band-card" data-block="album">
  <div class="card album-card center rv">
    <p class="label">Спільний альбом</p>
    <p class="card-title">${esc(c.album.title)}</p>
    <p class="body">${esc(c.album.text)}</p>
    ${actions}
  </div>
</section>`;
}

function footer(c: Content, d: GuestResponse): string {
  const img = import.meta.env.BASE_URL + 'img/';
  const { name, phone } = d.contact;
  const who = [name ? esc(name) : '', phone ? `<a href="${esc(telHref(phone))}">${esc(phone)}</a>` : ''].filter(Boolean).join(' · ');
  return `<footer class="footer" data-block="footer">
  <div class="final">
    <img class="final-photo" src="${img}final-800.webp" srcset="${img}final-800.webp 800w, ${img}final-1333.webp 1333w"
      sizes="100vw" width="1333" height="2000" loading="lazy" decoding="async" alt="${esc(c.couple.groom)} і ${esc(c.couple.bride)}">
    <div class="final-over">
      <p class="final-kicker rv">До зустрічі ${esc(c.dateLabel)}</p>
      <p class="final-title rv">${esc(c.closing.title)}</p>
      <p class="final-text rv">${esc(c.closing.text)}</p>
      <p class="footer-love rv">З любов<span class="apos">’</span>ю,</p>
      <p class="footer-names rv">${esc(c.couple.groom)} &amp; ${esc(c.couple.bride)}</p>
    </div>
  </div>
  ${who ? `<p class="footer-contact">Маєте питання? Пишіть або телефонуйте: ${who}</p>` : ''}
</footer>`;
}

/** The whole invitation page for one guest; personal blocks are present only when the guest row asks for them. */
export function renderInvite(c: Content, d: GuestResponse, token: string, now: Date): string {
  const g = d.guest;
  return [
    hero(c, d),
    date(c),
    venue(c),
    program(c),
    dress(c),
    g.stay ? stay(c) : '',
    g.kids ? kids(c) : '',
    g.task ? task(g.task) : '',
    gifts(c, d.contact.jarUrl, d.contact.armyUrl),
    rsvp(),
    album(c, d.contact.albumOpen, token, now),
    footer(c, d),
  ].join('\n');
}
