import { esc } from '../html';
import type { Answer, Contact, Content, GuestResponse } from '../types';
import { FLOATING_HEARTS, HEART, ICO_HOUSE, ICO_PIN, ICO_UA, PG_H, PG_PATH, PG_W, SWATCHES } from './art';
import { heroArt } from './hero';
import { calendarMonth, countdownParts, countdownText, dateLine, kyivDate, numericDate } from './time';

export { esc };

export function albumState(albumOpen: string, now: Date): 'soon' | 'open' {
  return albumOpen && kyivDate(now) >= albumOpen ? 'open' : 'soon';
}

/** Only web links from the sheet become buttons. */
const webUrl = (url: string) => (/^https?:\/\//i.test(url.trim()) ? url.trim() : '');
/** Escapes text and turns '\n' into line breaks. */
const lines = (s: string) => esc(s).replace(/\n/g, '<br>');
const photo = (name: string) => `${import.meta.env.BASE_URL}img/couple/${name}.webp`;
const pct = (v: number, of: number) => `${+((v / of) * 100).toFixed(3)}%`;
const sideLine = (c: Content) => `${esc(c.couple.groom)} &amp; ${esc(c.couple.bride)} · ${numericDate(c.start)} · Nashe · Охримівці`;

/** A guest who can come with someone else answers for several people. */
export const isGroup = (d: GuestResponse['guest']) => d.participants.length + (d.plusOne ? 1 : 0) > 1;

function greeting(c: Content, d: GuestResponse): string {
  const g = d.guest;
  return `<section class="satin greet" data-block="greeting">
<h2 class="script">${g.salutation ? `<span class="greet-sal">${esc(g.salutation)}</span><br>` : ''}<span class="greet-name">${esc(g.name)}!</span></h2>
<p>${esc(c.invite)}</p>
<div class="std" data-block="savethedate">
<p class="std-big vert">SAVE <span class="script">the</span> DATE</p>
<p class="lbl std-side vert">${sideLine(c)}</p>
<div class="std-photos"><img src="${photo('close')}" alt="${esc(c.couple.groom)} і ${esc(c.couple.bride)}" loading="lazy" decoding="async" style="flex:1.25 1 0;object-position:50% 24%"><img src="${photo('sunset')}" alt="${esc(c.couple.groom)} і ${esc(c.couple.bride)} на заході сонця" loading="lazy" decoding="async" style="flex:.78 1 0;object-position:38% 50%"><img src="${photo('kiss')}" alt="${esc(c.couple.groom)} і ${esc(c.couple.bride)}" loading="lazy" decoding="async" style="flex:1.25 1 0;object-position:50% 22%"></div>
</div>
</section>`;
}

function date(c: Content): string {
  const cal = calendarMonth(c.start);
  const when = dateLine(c.start);
  const cells = cal.cells.map((n) => n == null ? '<span></span>' : n === cal.day ? `<span class="on"><i>${n}</i></span>` : `<span>${n}</span>`).join('');
  return `<section class="dark cal" data-block="date">
<img class="bg" src="${photo('grass')}" alt="" loading="lazy" decoding="async" style="object-position:50% 0%"><div class="shade" style="background:rgba(18,14,10,.5)"></div>
<h2 class="script">Наш день</h2>
<p class="lbl c-date">${numericDate(c.start, ' · ')}</p>
<div class="cal-card">
<p class="cal-month">${cal.month} <b>${cal.year}</b></p>
<div class="cal-grid" role="group" aria-label="${esc(`${cal.title}: ${when}`)}">${cal.weekdays.map((w) => `<span class="wd">${w}</span>`).join('')}${cells}</div>
<p class="lbl cal-when">${esc(when)}</p>
</div>
</section>`;
}

/** Design boxes in the 390×966 programme drawing; the page scales the drawing to its width. */
const PG_PHOTOS = [
  { name: 'grass', side: 'left', x: 26, y: 0, w: 194, h: 246 },
  { name: 'hero', side: 'right', x: 22, y: 300, w: 206, h: 250 },
  { name: 'hands', side: 'left', x: 26, y: 596, w: 170, h: 214 },
] as const;
const PG_LABELS = [
  { side: 'right', x: 22, y: 104 },
  { side: 'left', x: 24, y: 452 },
  { side: 'right', x: 22, y: 674 },
  { side: 'left', x: 24, y: 880 },
] as const;
/** Where the heart waits before the guest scrolls, and stays with reduced motion. */
export const HEART_START = { x: 133, y: 310 };

function program(c: Content, d: GuestResponse): string {
  const f = c.finale;
  const items = [...c.program, { time: f.time, title: d.guest.afterparty ? f.party : f.close }];
  const photos = PG_PHOTOS.map((p) => `<figure class="pg-photo" style="${p.side}:${pct(p.x, PG_W)};top:${pct(p.y, PG_H)};width:${pct(p.w, PG_W)};height:${pct(p.h, PG_H)}"><img src="${photo(p.name)}" alt="" loading="lazy" decoding="async"></figure>`).join('');
  const labels = items.map((it, i) => {
    const at = PG_LABELS[i];
    return `<li class="pg-l" style="${at.side}:${pct(at.x, PG_W)};top:${pct(at.y, PG_H)}"><b>${esc(it.time)}</b><span>${lines(it.title)}</span></li>`;
  }).join('');
  return `<section class="satin prog" data-block="program">
<h2 class="script">Програма нашого дня</h2>
<div class="pg">
<svg class="pg-path" viewBox="0 0 ${PG_W} ${PG_H}" aria-hidden="true"><path d="${PG_PATH}" fill="none" stroke="#B79A7B" stroke-width="3.4" stroke-linecap="round" stroke-dasharray=".1 9.5"/><circle cx="360" cy="940" r="5.5" fill="#B79A7B"/></svg>
<svg class="pg-heart" viewBox="0 0 100 96" aria-hidden="true" style="left:${pct(HEART_START.x, PG_W)};top:${pct(HEART_START.y, PG_H)}"><path d="${HEART}"/></svg>
${photos}
<ol class="pg-list">${labels}</ol>
</div>
</section>`;
}

function venue(c: Content): string {
  const v = c.venue;
  const img = import.meta.env.BASE_URL + 'img/';
  return `<section class="dark loc" data-block="venue">
<img class="bg" src="${img}nashe-800.webp" srcset="${img}nashe-800.webp 800w, ${img}nashe-1400.webp 1400w" sizes="430px" alt="Біле шатро ${esc(v.name)} посеред зелені біля озера, вигляд згори" loading="lazy" decoding="async"><div class="shade"></div>
<h2 class="script">Локація</h2>
<p class="v-name">${esc(v.name)}</p>
<p class="v-addr">${esc(v.place)}</p>
<p class="v-lead">${esc(v.about)}</p>
<a class="btn-o" href="${esc(v.mapUrl)}" target="_blank" rel="noopener">${ICO_PIN}Відкрити карту</a>
<p class="credit">Фото: ${esc(v.name)}</p>
</section>`;
}

function dress(c: Content): string {
  const dc = c.dressCode;
  return `<section class="satin dress" data-block="dress">
<p class="dc-title">${esc(dc.kicker)}</p>
<h2 class="script">${esc(dc.title)}</h2>
<p class="d-text">${esc(dc.text)}</p>
<div class="swatches">${SWATCHES.map((s) => `<figure class="sw">${s.svg}<figcaption>${esc(s.name)}</figcaption></figure>`).join('')}</div>
</section>`;
}

function details(c: Content, d: GuestResponse): string {
  const jar = webUrl(d.contact.jarUrl);
  const stay = d.guest.stay ? `<div class="d-item" data-block="stay">
<span class="d-ico">${ICO_HOUSE}</span>
<h3>${esc(c.stay.title)}</h3>
<p>${esc(c.stay.text)}</p>
<a class="btn-o" href="${esc(c.stay.url)}" target="_blank" rel="noopener">${esc(c.stay.button)}</a>
</div>` : '';
  return `<section class="dark det" data-block="details">
<img class="bg" src="${photo('close')}" alt="" loading="lazy" decoding="async" style="object-position:50% 20%"><div class="shade" style="background:rgba(18,14,10,.74)"></div>
<h2 class="script">Важливі деталі</h2>
${stay}
<div class="d-item" data-block="gifts">
<span class="d-ico">${ICO_UA}</span>
<h3>${esc(c.ukraine.title)}</h3>
<p>${esc(c.ukraine.text)}</p>
${jar ? `<a class="btn-o jar" href="${esc(jar)}" target="_blank" rel="noopener">${esc(c.ukraine.button)}</a>` : ''}
</div>
</section>`;
}

function rsvp(c: Content): string {
  return `<section class="satin rsvp" data-block="rsvp">
<h2 class="script">${esc(c.rsvp.title)}</h2>
<div id="rsvp"></div>
</section>`;
}

export function answersClosed(from: string | undefined, now: Date): boolean {
  return !!from && kyivDate(now) >= from;
}

/** The buttons to the album, or why there are none: it opens on the day, for guests who said they are coming. */
export function albumActions(contact: Contact, attending: Answer['attending'], token: string, now: Date): string {
  const link = `album/?g=${encodeURIComponent(token)}`;
  const note = attending === 'no' ? 'Альбом доступний гостям свята'
    : albumState(contact.albumOpen, now) === 'soon' ? 'Альбом відкриється в день весілля'
    : attending === 'yes' ? ''
    : answersClosed(contact.answersClose, now) ? 'Відскануйте QR-код на столі, щоб відкрити альбом' : 'Підтвердіть присутність, і альбом відкриється';
  return note ? `<p class="lbl album-soon">${note}</p>`
    : `<div class="album-actions"><a class="btn-f" href="${link}#add">Додати фото</a><a class="btn-o" href="${link}&amp;show=1">Дивитися альбом</a></div>`;
}

function album(c: Content, d: GuestResponse, token: string, now: Date): string {
  return `<section class="satin album" data-block="album" style="background-position:30% 90%">
<div class="pol-wrap"><div class="pol-back"></div>
<div class="polaroid">
<div class="pol-photo"><img src="${photo('kiss')}" alt="${esc(c.couple.groom)} і ${esc(c.couple.bride)}" loading="lazy" decoding="async"></div>
<h2 class="script">${esc(c.album.title)}</h2>
<p>${esc(c.album.text)}</p>
<div data-album-actions>${albumActions(d.contact, d.answer?.attending ?? '', token, now)}</div>
</div></div>
</section>`;
}

function countdown(c: Content, now: Date): string {
  const parts = countdownParts(new Date(c.start), now);
  const t = parts ? countdownText(parts) : null;
  const cell = (key: 'd' | 'h' | 'm' | 's', label: string) => `<div class="cd-c"><b data-cd="${key}">${t ? t[key] : ''}</b><span>${label}</span></div>`;
  const sep = '<i class="cd-sep" aria-hidden="true">:</i>';
  return `<section class="dark cd" data-block="countdown">
<img class="bg" src="${photo('hands')}" alt="" loading="lazy" decoding="async" style="object-position:50% 0%"><div class="shade"></div>
<div data-cd-title${t ? '' : ' hidden'}><p class="lbl">${esc(c.countdown.kicker)}</p>
<h2 class="script">${esc(c.countdown.title)}</h2></div>
<div class="cd-row" data-cd-wrap>${t ? [cell('d', 'Днів'), cell('h', 'Годин'), cell('m', 'Хвилин'), cell('s', 'Секунд')].join(sep) : 'Свято вже почалося!'}</div>
</section>`;
}

function footer(c: Content): string {
  return `<footer class="fin" data-block="footer">
${FLOATING_HEARTS}
<p class="f-title">${esc(c.closing.title)}</p>
<p class="f-text">${esc(c.closing.text)}</p>
<p class="lbl f-love">З любов’ю</p>
<p class="script names">${esc(c.couple.groom)} &amp; ${esc(c.couple.bride)}</p>
<p class="f-date">${numericDate(c.start, ' · ')}</p>
<p class="script f-wait">${esc(c.closing.wait)}</p>
</footer>`;
}

/** The whole invitation page for one guest; the stay block and the afterparty line follow the guest row. */
export function renderInvite(c: Content, d: GuestResponse, token: string, now: Date): string {
  return `<div class="lv">
<section class="hero" data-block="hero">${heroArt(c, true)}</section>
${[greeting(c, d), date(c), program(c, d), venue(c), dress(c), details(c, d), rsvp(c), album(c, d, token, now), countdown(c, now), footer(c)].join('\n')}
</div>`;
}
