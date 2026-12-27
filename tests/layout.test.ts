import { afterEach, describe, expect, test } from 'vitest';
import { applyLayout, heroHeight, layoutFor, watchLayout } from '../src/layout';

describe('layoutFor', () => {
  test('a phone keeps the 390 px design as it is', () => {
    expect(layoutFor(390, 844)).toEqual({ mode: 'phone', zoom: 1, envelope: 390 });
    expect(layoutFor(390, 640).mode).toBe('phone');
  });

  test('a tablet in portrait gets one larger column', () => {
    const l = layoutFor(768, 1024);
    expect(l.mode).toBe('column');
    expect(l.zoom).toBeCloseTo(1024 / 700, 3);
    expect(390 * l.zoom).toBeLessThan(768);
    expect(l.envelope).toBe(Math.round(1024 * 0.56));
  });

  test('a wide screen shows the photo on the left and the invitation on the right', () => {
    const l = layoutFor(1850, 966);
    expect(l.mode).toBe('split');
    expect(l.zoom).toBeCloseTo(966 / 760, 3);
    // The envelope fills the whole window there, like a real envelope lying flat, instead of a narrow strip.
    expect(l.envelope).toBe(1850);
  });

  test('the invitation column never takes more than half of a wide screen and is never smaller than the design', () => {
    expect(390 * layoutFor(1000, 800).zoom).toBeLessThanOrEqual(500);
    expect(layoutFor(1280, 600).zoom).toBe(1);
    expect(layoutFor(2560, 1440).zoom).toBe(1.5);
  });

  test('a narrow window on a computer stays one column', () => {
    expect(layoutFor(900, 900).mode).toBe('column');
    expect(layoutFor(1000, 900).mode).toBe('column');
  });
});

test('a phone turned on its side gets a smaller centred column', () => {
  const l = layoutFor(390, 181, true);
  expect(l.mode).toBe('turned');
  expect(l.zoom).toBeLessThan(1);
  expect(l.envelope).toBe(390);
  expect(layoutFor(1024, 768, true).mode).toBe('split');
});

describe('heroHeight', () => {
  test('turning a phone takes the new height although the page stays 390 px wide', () => {
    expect(heroHeight({ w: 390, h: 844, turned: false }, { w: 390, h: 181, turned: true }, true)).toBe(181);
    expect(heroHeight({ w: 390, h: 181, turned: true }, { w: 390, h: 844, turned: false }, true)).toBe(844);
  });

  test('the first screen takes the window height when the page loads', () => {
    expect(heroHeight(null, { w: 390, h: 664 }, true)).toBe(664);
  });

  test('on a phone it keeps that height while the browser bars hide and show during scrolling', () => {
    // Otherwise the photo, which fills the first screen by its height, zooms in and out with every scroll.
    expect(heroHeight({ w: 390, h: 664 }, { w: 390, h: 745 }, true)).toBe(664);
    expect(heroHeight({ w: 390, h: 664 }, { w: 390, h: 380 }, true)).toBe(664);
  });

  test('a height measured before the turn was over is replaced', () => {
    expect(heroHeight({ w: 390, h: 844, turned: true }, { w: 390, h: 181, turned: true }, true)).toBe(181);
  });

  test('turning the phone, or resizing a computer window, takes the new height', () => {
    expect(heroHeight({ w: 390, h: 664 }, { w: 844, h: 340 }, true)).toBe(340);
    expect(heroHeight({ w: 1280, h: 800 }, { w: 1280, h: 700 }, false)).toBe(700);
  });
});

describe('applyLayout', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-layout');
    document.documentElement.removeAttribute('style');
  });

  test('writes the mode and the scale on the page root', () => {
    applyLayout(document.documentElement, { mode: 'split', zoom: 1.25, envelope: 541 }, 812);
    expect(document.documentElement.dataset.layout).toBe('split');
    expect(document.documentElement.style.getPropertyValue('--z')).toBe('1.25');
    expect(document.documentElement.style.getPropertyValue('--ew')).toBe('541px');
    expect(document.documentElement.style.getPropertyValue('--hero-h')).toBe('812px');
  });
});

test('an orientation that comes after the resize still sets the layout', () => {
  const orientation = Object.assign(new EventTarget(), { type: 'landscape-primary' });
  const win = Object.assign(new EventTarget(), { innerWidth: 390, innerHeight: 181, screen: { orientation }, document,
    matchMedia: () => ({ matches: true }) });
  watchLayout(win as unknown as Window);
  const root = document.documentElement;
  expect(root.dataset.layout).toBe('turned');
  win.innerHeight = 844;
  win.dispatchEvent(new Event('resize'));
  orientation.type = 'portrait-primary';
  orientation.dispatchEvent(new Event('change'));
  expect(root.dataset.layout).toBe('phone');
  expect(root.style.getPropertyValue('--hero-h')).toBe('844px');
});
