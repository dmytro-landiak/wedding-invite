import { expect, test } from 'vitest';
import { findPlaceholders } from '../scripts/check-content.mjs';

test('findPlaceholders lists bracketed stubs', () => {
  expect(findPlaceholders('Дата: [дата], збір о [00:00]')).toEqual(['[дата]', '[00:00]']);
  expect(findPlaceholders('Дмитро & Олена')).toEqual([]);
});
