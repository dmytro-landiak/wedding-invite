import { describe, expect, test } from 'vitest';
import { PG_H } from '../src/invite/art';
import { HEART_Y, initHeart, pointAtY, readingY } from '../src/invite/heart';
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

describe('pointAtY', () => {
  test('finds the point of a downward path at the given height', () => {
    // A straight line from (0,0) to (100,200): y = 2x.
    const path = {
      getTotalLength: () => Math.hypot(100, 200),
      getPointAtLength: (l: number) => ({ x: (l / Math.hypot(100, 200)) * 100, y: (l / Math.hypot(100, 200)) * 200 }),
    } as unknown as SVGPathElement;
    const p = pointAtY(path, 120);
    expect(p.y).toBeCloseTo(120, 1);
    expect(p.x).toBeCloseTo(60, 1);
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
