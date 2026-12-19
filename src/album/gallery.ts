import justifiedLayout from 'justified-layout';
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';
import type { Photo } from '../types';

export type Box = { top: number; left: number; width: number; height: number };

const LARGE = 1600;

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

/** Justified grid of lazy thumbnails; a tap opens PhotoSwipe on the large size. */
export function mountGallery(root: HTMLElement, photos: Photo[]): { destroy(): void } {
  const render = () => {
    const width = root.clientWidth || 360;
    const boxes = layoutPhotos(photos, width);
    const height = boxes.reduce((m, b) => Math.max(m, b.top + b.height), 0);
    root.innerHTML = `<div class="gallery-grid" style="height:${Math.ceil(height)}px">${photos.map((p, i) => {
      const b = boxes[i];
      const largeH = Math.round(LARGE / ratio(p));
      return `<a href="${thumbUrl(p.id, LARGE)}" data-pswp-width="${LARGE}" data-pswp-height="${largeH}" target="_blank" rel="noopener"
        style="top:${b.top}px;left:${b.left}px;width:${b.width}px;height:${b.height}px">
        <img src="${thumbUrl(p.id, thumbWidth(b.width))}" loading="lazy" decoding="async" alt="Фото гостей"></a>`;
    }).join('')}</div>`;
    root.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
      img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
    });
  };
  render();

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
      lightbox.destroy();
    },
  };
}
