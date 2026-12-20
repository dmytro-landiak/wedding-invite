/**
 * The page is drawn for a 390 px phone. Larger screens show the same design scaled up: one wider column on a tablet,
 * and on a wide screen the couple's photo on the left with the invitation beside it.
 */
export type LayoutMode = 'phone' | 'column' | 'split';

export interface Layout {
  mode: LayoutMode;
  /** Scale of the 390 px design. */
  zoom: number;
  /** Width of the envelope in CSS px. */
  envelope: number;
}

const DESIGN_W = 390;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Layout for a window of `w`×`h` CSS px. */
export function layoutFor(w: number, h: number): Layout {
  if (w <= 500) return { mode: 'phone', zoom: 1, envelope: w };
  // A wide screen gets the envelope across the whole window, like a real envelope lying flat; elsewhere it keeps the
  // phone's proportions, about as wide as the invitation column it opens into.
  if (w >= 1000 && w >= h * 1.25) return { mode: 'split', zoom: clamp(h / 760, 1, 1.5), envelope: w };
  const envelope = Math.min(w, Math.round(h * 0.56));
  return { mode: 'column', zoom: clamp(Math.min((w * 0.86) / DESIGN_W, h / 700), 1, 1.6), envelope };
}

export interface Size {
  w: number;
  h: number;
}

/**
 * Height of the first screen. Phone browsers hide and show their bars while the page scrolls, which changes the window
 * height (and, in some in-app browsers, even `svh`); the photo fills the first screen by its height, so following that
 * would zoom it in and out with every scroll. On a touch screen it is therefore fixed until the width changes (the phone
 * is turned); a computer window follows every resize.
 */
export function heroHeight(prev: Size | null, next: Size, touch: boolean): number {
  return prev && touch && prev.w === next.w ? prev.h : next.h;
}

export function applyLayout(root: HTMLElement, l: Layout, hero: number): void {
  root.dataset.layout = l.mode;
  root.style.setProperty('--z', String(+l.zoom.toFixed(4)));
  root.style.setProperty('--ew', `${l.envelope}px`);
  root.style.setProperty('--hero-h', `${hero}px`);
}

/** Sets the layout now and again whenever the window changes size. */
export function watchLayout(win: Window): void {
  const touch = win.matchMedia?.('(pointer: coarse)').matches ?? false;
  let hero: Size | null = null;
  const set = () => {
    const size = { w: win.innerWidth, h: win.innerHeight };
    hero = { w: size.w, h: heroHeight(hero, size, touch) };
    applyLayout(win.document.documentElement, layoutFor(size.w, size.h), hero.h);
  };
  set();
  win.addEventListener('resize', set);
}
