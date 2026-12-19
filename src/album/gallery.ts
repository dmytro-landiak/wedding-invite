import justifiedLayout from 'justified-layout';
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';
import type { Photo } from '../types';

export type Box = { top: number; left: number; width: number; height: number };

const LARGE = 1600;
export const MAX_SELECTED = 20;

export interface Gallery {
  destroy(): void;
  setSelecting(on: boolean): void;
  selected(): Photo[];
}

export function thumbUrl(id: string, w: number): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w}`;
}

const ratio = (p: Photo) => (p.w > 0 && p.h > 0 ? p.w / p.h : 1);

export function layoutPhotos(photos: Photo[], width: number): Box[] {
  return justifiedLayout(photos.map(ratio), { containerWidth: width, targetRowHeight: 180, boxSpacing: 4, containerPadding: 0 })
    .boxes.map(({ top, left, width: w, height }) => ({ top, left, width: w, height }));
}

/** Thumbnail width for a box: device pixels, rounded up to 100 px so Drive's cache gets repeat hits. */
function thumbWidth(boxWidth: number): number {
  const dpr = Math.min(2, typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1);
  return Math.ceil((boxWidth * dpr) / 100) * 100;
}

/** Justified grid of lazy thumbnails; a tap opens PhotoSwipe on the large size, or marks the photo in select mode. */
export function mountGallery(root: HTMLElement, photos: Photo[]): Gallery {
  let selecting = false;
  const picked = new Set<number>();
  const render = () => {
    const width = root.clientWidth || 360;
    const boxes = layoutPhotos(photos, width);
    const height = boxes.reduce((m, b) => Math.max(m, b.top + b.height), 0);
    root.innerHTML = `<div class="gallery-grid" style="height:${Math.ceil(height)}px">${photos.map((p, i) => {
      const b = boxes[i];
      const largeH = Math.round(LARGE / ratio(p));
      const sel = picked.has(i);
      return `<a href="${thumbUrl(p.id, LARGE)}" data-pswp-width="${LARGE}" data-pswp-height="${largeH}" target="_blank" rel="noopener"
        data-index="${i}"${selecting ? ` role="button" aria-pressed="${sel}"` : ''} class="${sel ? 'is-selected' : ''}"
        style="top:${b.top}px;left:${b.left}px;width:${b.width}px;height:${b.height}px">
        <img src="${thumbUrl(p.id, thumbWidth(b.width))}" loading="lazy" decoding="async" alt="Фото гостей"></a>`;
    }).join('')}</div>`;
    root.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
      img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
    });
  };
  render();

  // Capture phase on the root runs before PhotoSwipe's own click handler and stops it in select mode.
  const onClick = (e: MouseEvent) => {
    if (!selecting) return;
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-index]');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    const i = Number(a.dataset.index);
    if (picked.has(i)) picked.delete(i);
    else if (picked.size < MAX_SELECTED) picked.add(i);
    else return;
    a.classList.toggle('is-selected', picked.has(i));
    a.setAttribute('aria-pressed', String(picked.has(i)));
    root.dispatchEvent(new CustomEvent('selectionchange', { detail: picked.size }));
  };
  root.addEventListener('click', onClick, true);

  const lightbox = new PhotoSwipeLightbox({ gallery: root, children: 'a', pswpModule: () => import('photoswipe') });
  lightbox.init();

  let lastWidth = root.clientWidth;
  const observer = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => {
      if (root.clientWidth !== lastWidth) {
        lastWidth = root.clientWidth;
        render();
      }
    })
    : null;
  observer?.observe(root);
  return {
    destroy() {
      observer?.disconnect();
      root.removeEventListener('click', onClick, true);
      lightbox.destroy();
    },
    setSelecting(on: boolean) {
      selecting = on;
      picked.clear();
      root.classList.toggle('is-selecting', on);
      render();
    },
    selected: () => [...picked].sort((a, b) => a - b).map((i) => photos[i]),
  };
}
