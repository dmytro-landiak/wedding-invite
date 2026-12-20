import { afterEach, describe, expect, test } from 'vitest';
import { applyLayout, heroHeight, layoutFor } from '../src/layout';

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

describe('heroHeight', () => {
  test('the first screen takes the window height when the page loads', () => {
    expect(heroHeight(null, { w: 390, h: 664 }, true)).toBe(664);
  });

  test('on a phone it keeps that height while the browser bars hide and show during scrolling', () => {
    // Otherwise the photo, which fills the first screen by its height, zooms in and out with every scroll.
    expect(heroHeight({ w: 390, h: 664 }, { w: 390, h: 745 }, true)).toBe(664);
    expect(heroHeight({ w: 390, h: 664 }, { w: 390, h: 380 }, true)).toBe(664);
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
