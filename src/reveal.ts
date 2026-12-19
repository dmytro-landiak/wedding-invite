/** 0 when the element's top reaches 90% of the screen height, 1 when its bottom reaches 60%. */
export function scrollProgress(top: number, height: number, vh: number): number {
  const p = (0.9 * vh - top) / (height + 0.3 * vh);
  return Math.min(1, Math.max(0, p));
}

const SHAPES = 'path, circle, rect';

function setDrawn(el: HTMLElement, p: number) {
  el.querySelectorAll<SVGElement>(SHAPES).forEach((s) => { s.style.strokeDashoffset = String(1 - p); });
  el.querySelector<HTMLElement>('.prog-leaf')?.style.setProperty('offset-distance', `${p * 100}%`);
}

const supportsOffsetPath = () => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('offset-path', "path('M0 0')");

/**
 * Fades `.rv` elements in as they enter the screen, draws `[data-draw]` lines with the scroll
 * and fades lazy images in once loaded. Returns a cleanup function.
 */
export function initReveal(root: HTMLElement, opts: { reducedMotion: boolean }): () => void {
  const items = [...root.querySelectorAll<HTMLElement>('.rv')];
  const draws = [...root.querySelectorAll<HTMLElement>('[data-draw]')];
  const images = [...root.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')];

  if (opts.reducedMotion) {
    items.forEach((el) => el.classList.add('rv-in'));
    draws.forEach((el) => setDrawn(el, 1));
    images.forEach((img) => img.classList.add('is-loaded'));
    return () => {};
  }

  images.forEach((img) => {
    if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
    else img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
  });

  let observer: IntersectionObserver | undefined;
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver((entries, obs) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('rv-in');
        obs.unobserve(e.target);
      }
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => observer!.observe(el));
  } else {
    items.forEach((el) => el.classList.add('rv-in'));
  }

  if (!supportsOffsetPath()) root.querySelectorAll<HTMLElement>('.prog-leaf').forEach((leaf) => { leaf.hidden = true; });

  let frame = 0;
  const update = () => {
    frame = 0;
    const vh = window.innerHeight;
    for (const el of draws) {
      const r = el.getBoundingClientRect();
      setDrawn(el, scrollProgress(r.top, r.height, vh));
    }
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  return () => {
    observer?.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    if (frame) cancelAnimationFrame(frame);
  };
}
