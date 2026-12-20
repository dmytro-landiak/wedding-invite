import { PG_H, PG_W } from './art';
import { HEART_START } from './render';

/** The heart stays between the first bend of the path and its end dot. */
export const HEART_Y = { min: 182, max: 940 };
/** The heart sits where this share of the screen height crosses the programme. */
const READING_LINE = 0.6;
/**
 * How the heart follows the reading line: it closes the gap with a time constant of `ms` and never moves faster
 * than `maxSpeed` (drawing units per millisecond), so a quick scroll makes it glide instead of jump.
 */
export const GLIDE = { ms: 320, maxSpeed: 0.45 };

/** Height on the path (in programme drawing units) under the reading line, for a programme box at `top` of `height`. */
export function readingY(top: number, height: number, viewport: number): number {
  const y = ((viewport * READING_LINE - top) / height) * PG_H;
  return Math.min(HEART_Y.max, Math.max(HEART_Y.min, y));
}

/** How far along the path it reaches height `y`; the path only goes down, so a binary search over its length finds it. */
export function lengthAtY(path: SVGPathElement, y: number): number {
  let lo = 0;
  let hi = path.getTotalLength();
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (path.getPointAtLength(mid).y < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** One animation frame of `dt` ms: the new position along the path, moving from `current` towards `target`. */
export function glide(current: number, target: number, dt: number): number {
  const gap = target - current;
  if (Math.abs(gap) < 0.5) return target;
  const eased = gap * (1 - Math.exp(-dt / GLIDE.ms));
  const limit = GLIDE.maxSpeed * dt;
  return current + Math.max(-limit, Math.min(limit, eased));
}

const place = (heart: HTMLElement | SVGElement, p: { x: number; y: number }) => {
  heart.style.left = `${(p.x / PG_W) * 100}%`;
  heart.style.top = `${(p.y / PG_H) * 100}%`;
};

/** Lets the programme heart glide along the dotted path while the guest scrolls. Returns a stop function. */
export function initHeart(root: HTMLElement, opts: { reducedMotion: boolean }): () => void {
  const box = root.querySelector<HTMLElement>('.pg');
  const heart = box?.querySelector<SVGElement>('.pg-heart');
  const path = box?.querySelector<SVGPathElement>('.pg-path path');
  if (!box || !heart || !path || typeof path.getTotalLength !== 'function' || opts.reducedMotion) {
    if (heart) place(heart, HEART_START);
    return () => {};
  }
  let current = -1;
  let target = 0;
  let frame = 0;
  let last = 0;
  const draw = () => place(heart, path.getPointAtLength(current));
  const step = (now: number) => {
    current = glide(current, target, last ? Math.min(64, now - last) : 16);
    last = now;
    draw();
    frame = current === target ? 0 : requestAnimationFrame(step);
    if (!frame) last = 0;
  };
  const update = () => {
    const r = box.getBoundingClientRect();
    if (!r.height) return;
    target = lengthAtY(path, readingY(r.top, r.height, window.innerHeight));
    if (current < 0) {
      current = target;
      draw();
    } else if (!frame) {
      frame = requestAnimationFrame(step);
    }
  };
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  return () => {
    window.removeEventListener('scroll', update);
    window.removeEventListener('resize', update);
    if (frame) cancelAnimationFrame(frame);
  };
}
