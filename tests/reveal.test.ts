import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { initReveal, scrollProgress } from '../src/reveal';

test('scrollProgress', () => {
  expect(scrollProgress(900, 200, 1000)).toBe(0);
  expect(scrollProgress(650, 200, 1000)).toBe(0.5);
  expect(scrollProgress(400, 200, 1000)).toBe(1);
  expect(scrollProgress(1200, 200, 1000)).toBe(0);
  expect(scrollProgress(-500, 200, 1000)).toBe(1);
});

const MARKUP = `
  <p class="rv">a</p><p class="rv">b</p>
  <div data-draw><svg><path pathLength="1"/><circle pathLength="1"/></svg><div class="prog-leaf"></div></div>
  <img loading="lazy" src="x.webp" alt="">`;

class FakeObserver {
  static last: FakeObserver;
  observed: Element[] = [];
  unobserved: Element[] = [];
  constructor(public cb: IntersectionObserverCallback, public opts: IntersectionObserverInit) { FakeObserver.last = this; }
  observe(el: Element) { this.observed.push(el); }
  unobserve(el: Element) { this.unobserved.push(el); }
  disconnect() {}
  fire(el: Element, isIntersecting: boolean) {
    this.cb([{ target: el, isIntersecting } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

describe('initReveal', () => {
  let root: HTMLElement;
  beforeEach(() => {
    root = document.createElement('div');
    root.innerHTML = MARKUP;
    document.body.append(root);
  });
  afterEach(() => {
    root.remove();
    vi.unstubAllGlobals();
  });

  test('reveals an element once it enters the screen', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    initReveal(root, { reducedMotion: false });
    const obs = FakeObserver.last;
    expect(obs.opts).toEqual({ threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    const [a, b] = root.querySelectorAll('.rv');
    expect(obs.observed).toEqual([a, b]);
    obs.fire(a, false);
    expect(a.classList.contains('rv-in')).toBe(false);
    obs.fire(a, true);
    expect(a.classList.contains('rv-in')).toBe(true);
    expect(b.classList.contains('rv-in')).toBe(false);
    expect(obs.unobserved).toEqual([a]);
  });

  test('draws lines by scroll position', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('innerHeight', 1000);
    const draw = root.querySelector<HTMLElement>('[data-draw]')!;
    draw.getBoundingClientRect = () => ({ top: 650, height: 200 }) as DOMRect;
    initReveal(root, { reducedMotion: false });
    expect(root.querySelector<SVGPathElement>('path')!.style.strokeDashoffset).toBe('0.5');
    expect(root.querySelector<SVGCircleElement>('circle')!.style.strokeDashoffset).toBe('0.5');
    expect(root.querySelector<HTMLElement>('.prog-leaf')!.style.getPropertyValue('offset-distance')).toBe('50%');
  });

  test('marks lazy images when loaded', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    initReveal(root, { reducedMotion: false });
    const img = root.querySelector('img')!;
    expect(img.classList.contains('is-loaded')).toBe(false);
    img.dispatchEvent(new Event('load'));
    expect(img.classList.contains('is-loaded')).toBe(true);
  });

  test('reduced motion shows everything at once', () => {
    const ctor = vi.fn();
    vi.stubGlobal('IntersectionObserver', ctor);
    initReveal(root, { reducedMotion: true });
    expect(ctor).not.toHaveBeenCalled();
    for (const el of root.querySelectorAll('.rv')) expect(el.classList.contains('rv-in')).toBe(true);
    expect(root.querySelector<SVGPathElement>('path')!.style.strokeDashoffset).toBe('0');
    expect(root.querySelector('img')!.classList.contains('is-loaded')).toBe(true);
  });

  test('without IntersectionObserver everything is shown', () => {
    initReveal(root, { reducedMotion: false });
    for (const el of root.querySelectorAll('.rv')) expect(el.classList.contains('rv-in')).toBe(true);
  });
});
