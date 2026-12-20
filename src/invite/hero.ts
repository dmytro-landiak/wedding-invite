import { esc } from '../html';
import type { Content } from '../types';
import { WAVE } from './art';
import { numericDate } from './time';

export const HINT_PLAY = '[увімкнути музику]';
export const HINT_PAUSE = '[вимкнути музику]';

const PLAY = '<svg class="i-play" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.2L17 10L6 16.8Z"/></svg>';
const PAUSE = '<svg class="i-pause" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.6v13H5ZM11.4 3.5H15v13h-3.6Z"/></svg>';
const BACK = '<svg class="h-skip" viewBox="0 0 15 12" aria-hidden="true"><path d="M7 0v12L0 6ZM15 0v12L8 6Z"/></svg>';
const FWD = '<svg class="h-skip" viewBox="0 0 15 12" aria-hidden="true"><path d="M0 0v12l7-6ZM8 0v12l7-6Z"/></svg>';

export const heroPhoto = () => import.meta.env.BASE_URL + 'img/couple/hero.webp';

/**
 * The first screen: the couple photo with names, date and the music player. The envelope's rising card shows the
 * same screen (`interactive` false: no button, nothing for screen readers), so the page appears without a jump.
 */
export function heroArt(c: Content, interactive: boolean): string {
  const { groom, bride } = c.couple;
  const names = `${esc(groom)} &amp; ${esc(bride)}`;
  const date = numericDate(c.start);
  const button = interactive
    ? `<button type="button" class="h-btn" aria-label="Музика" aria-pressed="false">${PLAY}${PAUSE}</button>`
    : `<span class="h-btn">${PLAY}${PAUSE}</span>`;
  return `<div class="hero-art"${interactive ? '' : ' aria-hidden="true"'}>
<img class="h-bg" src="${heroPhoto()}" width="1067" height="1600" alt="${interactive ? `${esc(groom)} і ${esc(bride)}` : ''}" decoding="async"${interactive ? '' : ' fetchpriority="high"'}>
<div class="h-shade"></div>
<p class="h-side">${names} · ${date} · Nashe · Охримівці</p>
<p class="h-names">${names}</p>
<p class="h-date">${date}</p>
<div class="h-player off">${WAVE}<div class="h-ctl">${BACK}${button}${FWD}</div><p class="h-hint">${HINT_PLAY}</p></div>
<div class="h-scroll"><span>Гортай</span><i></i></div>
</div>`;
}
