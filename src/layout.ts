/**
 * The page is drawn for a 390 px phone. Larger screens show the same design scaled up: one wider column on a tablet,
 * and on a wide screen the couple's photo on the left with the invitation beside it. A phone turned on its side still
 * lays the page out 390 px wide (index.html), so the browser blows it up; there the column is drawn smaller.
 */
export type LayoutMode = 'phone' | 'column' | 'split' | 'turned';

export interface Layout {
  mode: LayoutMode;
  /** Scale of the 390 px design. */
  zoom: number;
  /** Width of the envelope in CSS px. */
  envelope: number;
}

const DESIGN_W = 390;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Scale on a turned phone: about the size the design has upright, once the browser has fitted 390 px to the long side. */
const TURNED_ZOOM = 0.55;

/** Layout for a window of `w`×`h` CSS px; `turned` means the device is held on its side. */
export function layoutFor(w: number, h: number, turned = false): Layout {
  if (w <= 500 && turned) return { mode: 'turned', zoom: TURNED_ZOOM, envelope: w };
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
  turned?: boolean;
}

/**
 * Height of the first screen. Phone browsers hide and show their bars while the page scrolls, which changes the window
 * height (and, in some in-app browsers, even `svh`); the photo fills the first screen by its height, so following that
 * would zoom it in and out with every scroll. On a touch screen it is therefore fixed until the width changes (the phone
 * is turned); a computer window follows every resize.
 */
export function heroHeight(prev: Size | null, next: Size, touch: boolean): number {
  // A height that does not fit the way the device is held was measured in the middle of a turn.
  const settled = prev && prev.h > prev.w === !prev.turned;
  return prev && touch && settled && prev.w === next.w && !!prev.turned === !!next.turned ? prev.h : next.h;
}

export function applyLayout(root: HTMLElement, l: Layout, hero: number): void {
  root.dataset.layout = l.mode;
  root.style.setProperty('--z', String(+l.zoom.toFixed(4)));
  root.style.setProperty('--ew', `${l.envelope}px`);
  root.style.setProperty('--hero-h', `${hero}px`);
}

/** Is the device on its side? Asked of the device, not the window: an open keyboard makes an upright window wide. */
function isTurned(win: Window, touch: boolean): boolean {
  if (!touch) return false;
  const type = win.screen?.orientation?.type;
  if (type) return type.startsWith('landscape');
  return Math.abs((win as Window & { orientation?: number }).orientation ?? 0) === 90;
}

/** Sets the layout now and again whenever the window changes size. */
export function watchLayout(win: Window): void {
  const touch = win.matchMedia?.('(pointer: coarse)').matches ?? false;
  let hero: Size | null = null;
  const set = () => {
    const size = { w: win.innerWidth, h: win.innerHeight, turned: isTurned(win, touch) };
    hero = { ...size, h: heroHeight(hero, size, touch) };
    applyLayout(win.document.documentElement, layoutFor(hero.w, hero.h, hero.turned), hero.h);
  };
  set();
  win.addEventListener('resize', set);
  // Some browsers report the new orientation only after the resize.
  win.screen?.orientation?.addEventListener?.('change', set);
  win.addEventListener('orientationchange', set);
}
