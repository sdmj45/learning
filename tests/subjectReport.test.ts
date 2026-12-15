import { expect, it } from 'vitest';
import { change, dailyStats, subjectStats } from '../src/engine/subjectReport';
import { DAY } from '../src/engine/time';
import { attempt } from './helpers';

const NOW = new Date(2026, 11, 15, 12).getTime();
const at = (daysAgo: number, correct: boolean, conceptId = 'a.x') => attempt({ at: NOW - daysAgo * DAY, correct, conceptId });

it('dailyStats compte essais et erreurs par jour', () => {
  const s = dailyStats([at(0, true), at(0, false), at(1, false)], 3, NOW);
  expect(s.map((d) => [d.attempts, d.wrong])).toEqual([[0, 0], [1, 1], [2, 1]]);
});

it('change compare les deux moitiés : moins d’erreurs par jour actif', () => {
  const list = [at(9, false), at(9, false), at(9, true), at(1, true), at(1, true), at(1, false)];
  const c = change(dailyStats(list, 10, NOW));
  expect(c.before.wrongPerDay).toBe(2);
  expect(c.after.wrongPerDay).toBe(1);
  expect(c.after.accuracy!).toBeGreaterThan(c.before.accuracy!);
});

it('subjectStats range par matière, repère forts et faibles (3 essais minimum)', () => {
  const list = [
    ...[true, true, true, true].map((c) => at(1, c, 'm.a')),
    ...[false, false, true].map((c) => at(1, c, 'm.b')),
    at(1, false, 'm.c'),
    at(1, true, 'f.a'),
    at(1, true, 'zz.unknown')
  ];
  const subjectOf = (id: string) => (id.startsWith('m.') ? 'math' : id.startsWith('f.') ? 'french' : undefined);
  const stats = subjectStats(list, subjectOf, NOW);
  expect(stats.map((s) => s.subject).sort()).toEqual(['french', 'math']);
  const math = stats.find((s) => s.subject === 'math')!;
  expect(math.strong.map((c) => c.conceptId)).toEqual(['m.a']);
  expect(math.weak.map((c) => c.conceptId)).toEqual(['m.b']);
  expect(math.earlier).toBeNull();
});
