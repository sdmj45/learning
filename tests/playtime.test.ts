import { expect, it } from 'vitest';
import { tick, warning } from '../src/engine/playtime';

const rule = { playMin: 2, breakMin: 5 };
const start = { playMs: 0, lastPlayAt: 0, lockedUntil: 0 };
const minute = 60_000;

it('bloque après le temps de jeu, puis rouvre après la pause', () => {
  let state = tick(start, rule, 10 * minute, minute);
  expect(state.lockedUntil).toBe(0);
  state = tick(state, rule, 11 * minute, minute);
  expect(state.lockedUntil).toBe(16 * minute);
  expect(tick(state, rule, 12 * minute, minute)).toBe(state);
  expect(tick(state, rule, 17 * minute, minute)).toMatchObject({ playMs: minute, lockedUntil: 0 });
});

it('oublie le temps joué après une vraie absence', () => {
  const state = tick(start, rule, 10 * minute, minute);
  expect(tick(state, rule, 20 * minute, minute)).toMatchObject({ playMs: minute, lockedUntil: 0 });
});

it('prévient une seule fois à deux minutes puis à trente secondes', () => {
  expect(warning(121, 120)).toBe(120);
  expect(warning(120, 119)).toBeUndefined();
  expect(warning(31, 30)).toBe(30);
  expect(warning(undefined, 20)).toBe(30);
  expect(warning(undefined, 500)).toBeUndefined();
  expect(warning(5, 0)).toBeUndefined();
});
