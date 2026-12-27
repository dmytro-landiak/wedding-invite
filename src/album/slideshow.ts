import { listPhotos, type AlbumAuth } from '../api';
import { CONTENT } from '../content';
import { esc } from '../html';
import type { Photo } from '../types';
import { thumbUrl } from './gallery';

/** New photos (not in `seen`) go first, newest first; photos no longer in the album drop out of the queue. */
export function mergeNew(queue: Photo[], latest: Photo[], seen: Set<string>): Photo[] {
  const alive = new Set(latest.map((p) => p.id));
  return [...latest.filter((p) => !seen.has(p.id)), ...queue.filter((p) => alive.has(p.id))];
}

export interface SlideshowOptions {
  intervalMs: number;
  refreshMs: number;
  /** Where «До альбому» leads; the screen in the tent has no such link. */
  back?: string;
  messages: { loading: string; empty: string; closed: string; notFound: string; notAttending: string; network: string };
}

/** Full-screen slideshow for the screen in the tent: one photo every `intervalMs`, new photos fetched every `refreshMs`. */
export function mountSlideshow(root: HTMLElement, auth: AlbumAuth, opts: SlideshowOptions): void {
  document.body.classList.add('is-slideshow');
  root.innerHTML = `
<div class="show" data-show tabindex="0" aria-label="Слайдшоу фото гостей. Торкніться, щоб розгорнути на весь екран">
  <p class="show-msg" role="status" data-show-msg><span class="spinner" aria-hidden="true"></span>${esc(opts.messages.loading)}</p>
  <img class="show-img" alt="" data-a>
  <img class="show-img" alt="" data-b>
  <p class="show-caption">${esc(CONTENT.couple.groom)} &amp; ${esc(CONTENT.couple.bride)} · ${esc(CONTENT.dateLabel)}</p>
  <p class="show-hint" data-hint>Торкніться, щоб розгорнути на весь екран</p>
  ${opts.back ? `<a class="show-back" href="${esc(opts.back)}" data-show-back>До альбому</a>` : ''}
</div>`;
  const show = root.querySelector<HTMLElement>('[data-show]')!;
  const layers = [root.querySelector<HTMLImageElement>('[data-a]')!, root.querySelector<HTMLImageElement>('[data-b]')!];
  // iPhones cannot show a page element full screen, so there is nothing to offer there.
  if (!show.requestFullscreen) root.querySelector<HTMLElement>('[data-hint]')!.hidden = true;
  const msg = root.querySelector<HTMLElement>('[data-show-msg]')!;
  const say = (text: string) => {
    msg.textContent = text;
    msg.hidden = !text;
  };
  root.querySelector('[data-show-back]')?.addEventListener('click', (e) => e.stopPropagation());
  let front = 0;
  let queue: Photo[] = [];
  let pos = 0;
  const seen = new Set<string>();

  const refresh = async () => {
    const res = await listPhotos(auth);
    if (!('photos' in res)) {
      // A picture already on the screen stays; otherwise say what is wrong.
      const { closed, notFound, notAttending, network } = opts.messages;
      const why: Record<string, string> = { closed, not_found: notFound, not_attending: notAttending };
      if (!queue.length) say(why[res.error] ?? network);
      return;
    }
    if (!res.photos.length) say(opts.messages.empty);
    const fresh = res.photos.filter((p) => !seen.has(p.id)).length;
    const current = queue[pos];
    queue = mergeNew(queue, res.photos, seen);
    res.photos.forEach((p) => seen.add(p.id));
    // New photos are shown next; otherwise keep going from the current one.
    pos = fresh ? -1 : Math.max(-1, current ? queue.findIndex((p) => p.id === current.id) : -1);
  };

  const next = () => {
    if (!queue.length) return;
    pos = (pos + 1) % queue.length;
    const back = layers[1 - front];
    back.onload = () => {
      say('');
      back.classList.add('is-front');
      layers[front].classList.remove('is-front');
      front = 1 - front;
    };
    back.src = thumbUrl(queue[pos].id, 1920);
  };

  show.addEventListener('click', () => {
    root.querySelector<HTMLElement>('[data-hint]')!.hidden = true;
    if (!document.fullscreenElement) void show.requestFullscreen?.().catch(() => {});
  });

  void refresh().then(next);
  setInterval(next, opts.intervalMs);
  setInterval(() => { void refresh(); }, opts.refreshMs);
}
