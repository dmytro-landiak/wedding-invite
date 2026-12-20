import { PG_H, PG_W } from './art';
import { HEART_START } from './render';

/** The heart stays between the first bend of the path and its end dot. */
export const HEART_Y = { min: 182, max: 940 };
/** The heart sits where this share of the screen height crosses the programme. */
const READING_LINE = 0.6;

/** Height on the path (in programme drawing units) under the reading line, for a programme box at `top` of `height`. */
export function readingY(top: number, height: number, viewport: number): number {
  const y = ((viewport * READING_LINE - top) / height) * PG_H;
  return Math.min(HEART_Y.max, Math.max(HEART_Y.min, y));
}

/** The point of the path at height `y`; the path only goes down, so a binary search over its length finds it. */
export function pointAtY(path: SVGPathElement, y: number): { x: number; y: number } {
  let lo = 0;
  let hi = path.getTotalLength();
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (path.getPointAtLength(mid).y < y) lo = mid;
    else hi = mid;
  }
  const p = path.getPointAtLength((lo + hi) / 2);
  return { x: p.x, y: p.y };
}

const place = (heart: HTMLElement | SVGElement, p: { x: number; y: number }) => {
  heart.style.left = `${(p.x / PG_W) * 100}%`;
  heart.style.top = `${(p.y / PG_H) * 100}%`;
};

/** Lets the programme heart ride the dotted path while the guest scrolls. Returns a stop function. */
export function initHeart(root: HTMLElement, opts: { reducedMotion: boolean }): () => void {
  const box = root.querySelector<HTMLElement>('.pg');
  const heart = box?.querySelector<SVGElement>('.pg-heart');
  const path = box?.querySelector<SVGPathElement>('.pg-path path');
  if (!box || !heart || !path || typeof path.getTotalLength !== 'function' || opts.reducedMotion) {
    if (heart) place(heart, HEART_START);
    return () => {};
  }
  let frame = 0;
  const update = () => {
    frame = 0;
    const r = box.getBoundingClientRect();
    if (!r.height) return;
    place(heart, pointAtY(path, readingY(r.top, r.height, window.innerHeight)));
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  return () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    if (frame) cancelAnimationFrame(frame);
  };
}
