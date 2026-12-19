import { esc } from '../html';
import type { Content, GuestResponse, ProgramIcon } from '../types';
import { icsHref } from './ics';
import { calendarStrip, kyivDate } from './time';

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

const TENT = `<svg class="tent" data-draw viewBox="0 0 320 150" role="img" aria-label="Контурний малюнок білого шатра серед олив">
  <g fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
    <path pathLength="1" d="M8 132 H312"/>
    <path pathLength="1" d="M70 132 V100 C70 56 110 34 160 34 C210 34 250 56 250 100 V132"/>
    <path pathLength="1" d="M70 104 C90 96 110 96 125 104 M195 104 C210 96 230 96 250 104"/>
    <path pathLength="1" d="M128 132 V100 C128 80 142 70 160 70 C178 70 192 80 192 100 V132 M160 70 V132 M134 94 H186"/>
    <path pathLength="1" d="M36 132 C38 118 34 108 38 96 M38 104 C30 100 26 96 24 90"/>
    <path pathLength="1" d="M38 96 C22 96 16 84 24 76 C22 64 36 58 44 64 C52 56 66 62 62 74 C70 82 62 94 50 92 C46 98 42 98 38 96 Z"/>
    <path pathLength="1" d="M284 132 C282 118 286 108 282 96 M282 104 C290 100 294 96 296 90"/>
    <path pathLength="1" d="M282 96 C298 96 304 84 296 76 C298 64 284 58 276 64 C268 56 254 62 258 74 C250 82 258 94 270 92 C274 98 278 98 282 96 Z"/>
    <circle pathLength="1" cx="112" cy="124" r="8"/>
    <circle pathLength="1" cx="208" cy="124" r="8"/>
    <path pathLength="1" d="M98 132 V114 M222 132 V114"/>
    <rect pathLength="1" x="94" y="104" width="8" height="10" rx="1"/>
    <rect pathLength="1" x="218" y="104" width="8" height="10" rx="1"/>
  </g>
</svg>`;

function hero(c: Content, d: GuestResponse): string {
  const img = import.meta.env.BASE_URL + 'img/';
  const { groom, bride } = c.couple;
  return `<section class="hero" data-block="hero">
  <p class="hero-salutation rv">${esc(d.guest.salutation)}</p>
  <p class="hero-name rv">${esc(d.guest.name)},</p>
  <p class="hero-invite rv">${esc(c.invite)}</p>
  <img class="hero-photo rv" src="${img}couple-1x.webp" srcset="${img}couple-1x.webp 1x, ${img}couple-2x.webp 2x"
    width="260" height="340" alt="${esc(groom)} і ${esc(bride)}" fetchpriority="high" decoding="async">
  <h1 class="hero-couple rv"><span>${esc(groom)}</span><span class="amp">&amp;</span><span>${esc(bride)}</span></h1>
  <p class="hero-date rv">${esc(c.dateLabel)} · ${esc(c.region)}</p>
</section>`;
}

function date(c: Content): string {
  const cal = calendarStrip(c.start);
  const circle = (key: string, label: string) =>
    `<div class="cd-circle"><span class="cd-num" data-cd="${key}">–</span><span class="cd-label">${label}</span></div>`;
  return `<section class="date" data-block="date">
  <div class="cal rv">
    <div class="cal-day"><p class="cal-wd">${cal.prev.wd}</p><p class="cal-d">${cal.prev.d}</p></div>
    <div class="cal-day cal-main">
      <p class="cal-wd">${cal.day.wd}</p><p class="cal-d">${cal.day.d}</p><p class="cal-month">${cal.day.month}</p>
      <svg class="cal-loop" data-draw viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M54 4 C 22 2, 4 28, 6 54 C 8 82, 38 98, 62 94 C 90 89, 98 60, 94 36 C 90 14, 68 2, 42 8" vector-effect="non-scaling-stroke"/></svg>
    </div>
    <div class="cal-day"><p class="cal-wd">${cal.next.wd}</p><p class="cal-d">${cal.next.d}</p></div>
  </div>
  <p class="cd-title rv">Побачимось через…</p>
  <div class="cd-circles rv" data-cd-wrap>${circle('d', 'днів')}${circle('h', 'год')}${circle('m', 'хв')}${circle('s', 'сек')}</div>
  <a class="btn btn-outline rv" href="${icsHref(c)}" download="vesillia-dmytra-y-oleny.ics">Додати в календар</a>
</section>`;
}

const kicker = (n: string, title: string) => `<p class="kicker rv">${n}</p><h2 class="section-title rv">${title}</h2>`;

function venue(c: Content): string {
  const v = c.venue;
  return `<section class="section" data-block="venue">
  ${kicker('01', 'Місце')}
  <div class="card rv">
    ${TENT}
    <p class="venue-name">${esc(v.name)}</p>
    <p class="venue-address">${esc(v.address)}</p>
    <p class="body">${esc(v.about)}</p>
    <a class="btn btn-outline" href="${esc(v.mapUrl)}" target="_blank" rel="noopener">Відкрити на мапі</a>
    <div class="how">
      <p class="label">Як дістатися</p>
      ${v.howToGet.map((h) => `<p class="body"><span class="strong">${esc(h.label)}</span> ${esc(h.text)}</p>`).join('')}
    </div>
  </div>
</section>`;
}

function program(c: Content): string {
  const n = c.program.length;
  const path = programPath(n);
  const items = c.program.map((p, i) => `<div class="prog-item rv ${i % 2 ? 'right' : 'left'}" style="top:${40 + STEP * i}px">
      <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true">${ICONS[p.icon]}</svg>
      <p class="prog-title">${esc(p.title)}</p><p class="prog-time">${esc(p.time)}</p>
    </div>`).join('');
  return `<section class="section" data-block="program">
  ${kicker('02', 'Програма дня')}
  <div class="prog" data-draw style="height:${STEP * n}px">
    <svg class="prog-svg" width="300" height="${STEP * n}" viewBox="0 0 300 ${STEP * n}" aria-hidden="true"><path class="prog-line" pathLength="1" d="${path}"/></svg>
    <div class="prog-leaf" aria-hidden="true" style="offset-path: path('${path}')"></div>
    ${items}
  </div>
</section>`;
}

function dress(c: Content): string {
  const dc = c.dressCode;
  return `<section class="section" data-block="dress">
  ${kicker('03', 'Дрес-код')}
  <p class="dress-style rv">${esc(dc.style)}</p>
  <p class="body rv">${esc(dc.intro)}</p>
  <div class="swatches rv">${dc.swatches.map((s) => `<div><span class="swatch" style="background:${esc(s.hex)}"></span><p>${esc(s.name)}</p></div>`).join('')}</div>
  <p class="body small rv">${dc.tips.map(esc).join(' ')}</p>
</section>`;
}

function stay(c: Content): string {
  return `<section class="section" data-block="stay">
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
  return `<section class="section" data-block="kids">
  <div class="card card-soft rv">
    <p class="label">Для ваших діток</p>
    <p class="card-title">Дітям теж буде весело</p>
    <p class="body">${esc(c.kids)}</p>
  </div>
</section>`;
}

function task(text: string): string {
  return `<section class="section" data-block="task">
  <div class="card card-line rv">
    <p class="label">Особисте прохання</p>
    <p class="task-text">${esc(text)}</p>
  </div>
</section>`;
}

function gifts(c: Content, jarUrl: string): string {
  return `<section class="section center" data-block="gifts">
  <p class="label rv">Подарунки</p>
  <p class="card-title rv">Найкращий подарунок — ваша присутність</p>
  <p class="body rv">${esc(c.gifts)}</p>
  ${jarUrl ? `<a class="btn btn-outline rv" href="${esc(jarUrl)}" target="_blank" rel="noopener">Поповнити банку</a>` : ''}
</section>`;
}

function rsvp(): string {
  return `<section class="section" data-block="rsvp">
  ${kicker('04', 'Підтвердження')}
  <div id="rsvp" class="rv"></div>
</section>`;
}

function album(albumOpen: string, token: string, now: Date): string {
  const link = `album/?g=${encodeURIComponent(token)}`;
  const actions = albumState(albumOpen, now) === 'open'
    ? `<div class="album-actions"><a class="btn btn-solid btn-block" href="${link}#add">Додати фото</a><a class="btn btn-outline btn-block" href="${link}">Дивитися альбом</a></div>`
    : '<p class="album-soon">Альбом відкриється в день весілля</p>';
  return `<section class="section" data-block="album">
  <div class="card card-soft center rv">
    <p class="label">Спільний альбом</p>
    <p class="card-title">Діліться кадрами зі свята</p>
    <p class="body">Смішні, щирі, несподівані: додайте свої фото, і ми зберемо їх в один альбом. Без реєстрації та застосунків.</p>
    ${actions}
  </div>
</section>`;
}

function footer(c: Content, d: GuestResponse): string {
  const { name, phone } = d.contact;
  const who = [name ? esc(name) : '', phone ? `<a href="${esc(telHref(phone))}">${esc(phone)}</a>` : ''].filter(Boolean).join(' · ');
  return `<footer class="footer center" data-block="footer">
  <div class="footer-rule rv"></div>
  ${who ? `<p class="body rv">Маєте питання? Пишіть або телефонуйте:<br>${who}</p>` : ''}
  <p class="footer-love rv">З любов'ю,</p>
  <p class="footer-names rv">${esc(c.couple.groom)} &amp; ${esc(c.couple.bride)}</p>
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
    gifts(c, d.contact.jarUrl),
    rsvp(),
    album(d.contact.albumOpen, token, now),
    footer(c, d),
  ].join('\n');
}
