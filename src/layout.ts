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
  const envelope = Math.min(w, Math.round(h * 0.56));
  if (w >= 1000 && w >= h * 1.25) return { mode: 'split', zoom: clamp(h / 760, 1, 1.5), envelope };
  return { mode: 'column', zoom: clamp(Math.min((w * 0.86) / DESIGN_W, h / 700), 1, 1.6), envelope };
}

export function applyLayout(root: HTMLElement, l: Layout): void {
  root.dataset.layout = l.mode;
  root.style.setProperty('--z', String(+l.zoom.toFixed(4)));
  root.style.setProperty('--ew', `${l.envelope}px`);
}

/** Sets the layout now and again whenever the window changes size. */
export function watchLayout(win: Window): void {
  const set = () => applyLayout(win.document.documentElement, layoutFor(win.innerWidth, win.innerHeight));
  set();
  win.addEventListener('resize', set);
}
