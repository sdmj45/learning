import { expect, it } from 'vitest';
import { earned, longestStreak } from '../src/engine/achievements';
import type { Attempt } from '../src/engine/types';

const DAY = 86_400_000;
let n = 0;
const at = (day: number, over: Partial<Attempt> = {}): Attempt =>
  ({ id: `a${n}`, instanceId: `i${n++}`, activityId: 'm1', correct: true, inputMethod: 'tap', at: day * DAY + 1000, ...over }) as Attempt;
const subj = (id: string) => (id.startsWith('m') ? 'math' : 'french');

it('série de jours consécutifs', () => {
  expect(longestStreak([at(1), at(2), at(2), at(3), at(7)])).toBe(3);
  expect(longestStreak([])).toBe(0);
});

it('succès : rien au départ, puis première étoile et exploration', () => {
  expect(Object.values(earned([], subj, ['math', 'french'])).some(Boolean)).toBe(false);
  const e = earned([at(1), at(2, { activityId: 'f1' })], subj, ['math', 'french']);
  expect(e['first-star']).toBe(true);
  expect(e['all-islands']).toBe(true);
  expect(e.explorer).toBe(false);
});

it('dix bonnes réponses d\'affilée du premier coup', () => {
  const ok = Array.from({ length: 10 }, () => at(1));
  expect(earned(ok, subj, []).perfect).toBe(true);
  expect(earned([...ok.slice(0, 5), at(1, { correct: false }), ...ok.slice(5, 9)], subj, []).perfect).toBe(false);
});

it('voix : dix réponses à voix haute', () => {
  expect(earned(Array.from({ length: 10 }, () => at(1, { inputMethod: 'voice' })), subj, []).voice).toBe(true);
});
