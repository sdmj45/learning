import { expect, it } from 'vitest';
import { easter, seasonOf } from '../src/engine/season';

it('dates de Pâques connues', () => {
  expect(easter(2025).toDateString()).toBe(new Date(2025, 3, 20).toDateString());
  expect(easter(2026).toDateString()).toBe(new Date(2026, 3, 5).toDateString());
  expect(easter(2027).toDateString()).toBe(new Date(2027, 2, 28).toDateString());
});

it('saisons', () => {
  const s = (y: number, m: number, d: number) => seasonOf(new Date(y, m - 1, d));
  expect(s(2026, 12, 15)).toBe('christmas');
  expect(s(2027, 1, 3)).toBe('christmas');
  expect(s(2027, 1, 7)).toBe('snow');
  expect(s(2026, 4, 1)).toBe('easter'); // Pâques le 5 avril 2026
  expect(s(2026, 4, 20)).toBeUndefined();
  expect(s(2026, 10, 31)).toBe('pumpkin');
  expect(s(2026, 7, 14)).toBe('summer');
  expect(s(2026, 9, 15)).toBeUndefined();
});
