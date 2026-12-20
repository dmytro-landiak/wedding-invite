import { describe, expect, test } from 'vitest';
import { PG_H } from '../src/invite/art';
import { GLIDE, glide, HEART_Y, initHeart, lengthAtY, readingY } from '../src/invite/heart';
import { HEART_START } from '../src/invite/render';

describe('readingY', () => {
  test('maps the line at 60% of the screen into the drawing', () => {
    // The programme box starts at the reading line: the heart is at the top of the path, held at its first bend.
    expect(readingY(506.4, 1932, 844)).toBe(HEART_Y.min);
    // Half of the box above the line: half-way down the drawing.
    expect(readingY(506.4 - 966, 1932, 844)).toBeCloseTo(PG_H / 2, 5);
    // Scrolled past: it rests on the end dot.
    expect(readingY(-5000, 1932, 844)).toBe(HEART_Y.max);
  });
});

describe('lengthAtY', () => {
  test('finds how far along a downward path it reaches the given height', () => {
    // A straight line from (0,0) to (100,200): y = 2x.
    const total = Math.hypot(100, 200);
    const path = {
      getTotalLength: () => total,
      getPointAtLength: (l: number) => ({ x: (l / total) * 100, y: (l / total) * 200 }),
    } as unknown as SVGPathElement;
    expect(lengthAtY(path, 120)).toBeCloseTo(total * 0.6, 1);
  });
});

describe('glide', () => {
  test('moves part of the way towards the target and never past it', () => {
    const next = glide(0, 100, 16);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(100);
    expect(glide(100, 0, 16)).toBeGreaterThan(0);
  });

  test('ends in the same place for one long frame or two short ones', () => {
    expect(glide(glide(0, 20, 50), 20, 50)).toBeCloseTo(glide(0, 20, 100), 5);
  });

  test('never goes faster than the speed limit', () => {
    expect(glide(0, 5000, 100)).toBeCloseTo(GLIDE.maxSpeed * 100, 5);
    expect(glide(5000, 0, 100)).toBeCloseTo(5000 - GLIDE.maxSpeed * 100, 5);
  });

  test('settles on the target once it is close', () => {
    expect(glide(99.8, 100, 16)).toBe(100);
  });
});

test('without path measuring (or with reduced motion) the heart waits at its start point', () => {
  const root = document.createElement('div');
  root.innerHTML = '<div class="pg"><svg class="pg-path"><path d="M0 0L10 10"/></svg><svg class="pg-heart"></svg></div>';
  initHeart(root, { reducedMotion: true });
  const heart = root.querySelector<SVGElement>('.pg-heart')!;
  expect(parseFloat(heart.style.left)).toBeCloseTo((HEART_START.x / 390) * 100, 3);
  expect(parseFloat(heart.style.top)).toBeCloseTo((HEART_START.y / PG_H) * 100, 3);
});
