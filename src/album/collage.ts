import justifiedLayout from 'justified-layout';
import type { Photo } from '../types';
import type { Box } from './gallery';

export const COLLAGE_SIZE = 2048;
const MARGIN = 48;
const GRID_WIDTH = COLLAGE_SIZE - 2 * MARGIN; // 1952
const GRID_BAND = 1888; // above the caption
const MAX_GRID_HEIGHT = 1840;
const BG = '#FAFAF8';
const INK = '#141414';

/** `n` distinct photos in random order, or all of them when there are fewer. */
export function pickPhotos(photos: Photo[], n: number, rnd: () => number = Math.random): Photo[] {
  const pool = [...photos];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

const ratio = (p: Photo) => (p.w > 0 && p.h > 0 ? p.w / p.h : 1);

/** Justified grid for the collage: rows shrink until the grid fits above the caption, then it is centred. */
export function collageBoxes(photos: Photo[]): Box[] {
  const ratios = photos.map(ratio);
  let target = 640;
  let layout = justifiedLayout(ratios, { containerWidth: GRID_WIDTH, targetRowHeight: target, boxSpacing: 12, containerPadding: 0 });
  while (layout.containerHeight > MAX_GRID_HEIGHT && target > 40) {
    target -= 20;
    layout = justifiedLayout(ratios, { containerWidth: GRID_WIDTH, targetRowHeight: target, boxSpacing: 12, containerPadding: 0 });
  }
  const dy = Math.max(0, (GRID_BAND - layout.containerHeight) / 2);
  // A short last row stays at its natural width: centre every row so it does not hang to the left.
  const rowRight = new Map<number, number>();
  for (const b of layout.boxes) rowRight.set(b.top, Math.max(rowRight.get(b.top) ?? 0, b.left + b.width));
  return layout.boxes.map((b) => ({
    top: b.top + dy,
    left: b.left + MARGIN + (GRID_WIDTH - (rowRight.get(b.top) ?? GRID_WIDTH)) / 2,
    width: b.width,
    height: b.height,
  }));
}

function sourceSize(img: CanvasImageSource): [number, number] {
  if (img instanceof HTMLImageElement) return [img.naturalWidth, img.naturalHeight];
  const { width, height } = img as ImageBitmap;
  return [Number(width), Number(height)];
}

/** Draws `img` so it fills the box, cropping the overflow (like object-fit: cover). */
function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, b: Box) {
  const [sw, sh] = sourceSize(img);
  if (!sw || !sh) return;
  const scale = Math.max(b.width / sw, b.height / sh);
  const cw = b.width / scale;
  const ch = b.height / scale;
  ctx.drawImage(img, (sw - cw) / 2, (sh - ch) / 2, cw, ch, b.left, b.top, b.width, b.height);
}

export async function drawCollage(photos: Photo[], caption: string,
  load: (p: Photo) => Promise<CanvasImageSource>): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = COLLAGE_SIZE;
  canvas.height = COLLAGE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, COLLAGE_SIZE, COLLAGE_SIZE);

  const boxes = collageBoxes(photos);
  const images = await Promise.all(photos.map((p) => load(p).catch(() => null)));
  if (images.every((img) => !img)) throw new Error('no photo loaded');
  images.forEach((img, i) => { if (img) drawCover(ctx, img, boxes[i]); });

  try {
    await document.fonts?.load('64px "Playfair Display"', caption);
  } catch {
    // The caption falls back to Georgia.
  }
  ctx.fillStyle = INK;
  ctx.font = '64px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(caption, COLLAGE_SIZE / 2, 1990);

  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('toBlob'))), 'image/jpeg', 0.9));
}

/**
 * Loads a Drive thumbnail with CORS so the canvas stays exportable. drive.google.com/thumbnail only redirects here, and the
 * redirect itself carries no CORS header, so the browser refuses the photo when asked through it.
 */
export function loadDirect(p: Photo): Promise<CanvasImageSource> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error(`image ${p.id}`));
    img.src = `https://lh3.googleusercontent.com/d/${encodeURIComponent(p.id)}=w1024`;
  });
}
