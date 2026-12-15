import { expect, it } from 'vitest';
import { dailyGoal, weeklyReport } from '../src/engine/report';
import { DAY } from '../src/engine/time';
import { attempt } from './helpers';

const now = new Date(2026, 11, 14, 12).getTime();
const at = (daysAgo: number) => now - daysAgo * DAY;
const many = (n: number, daysAgo: number, conceptId: string, correct: boolean) =>
  Array.from({ length: n }, () => attempt({ conceptId, correct, at: at(daysAgo), errorType: correct ? null : 'calculation' }));

it('objectif quotidien : minutes, pourcentage plafonné, atteint', () => {
  expect(dailyGoal(5 * 60_000, 20)).toEqual({ minutes: 5, goal: 20, reached: false, percent: 25 });
  expect(dailyGoal(30 * 60_000, 20)).toMatchObject({ reached: true, percent: 100 });
});

it('rapport : semaine glissante, précision, jours actifs, temps de jeu', () => {
  const attempts = [...many(4, 0, 'a', true), ...many(1, 0, 'a', false), ...many(3, 2, 'b', false), ...many(5, 10, 'a', false)];
  const sessions = [{ startedAt: at(0), durationMs: 10 * 60_000 }, { startedAt: at(2), durationMs: 5 * 60_000 }, { startedAt: at(9), durationMs: 99 * 60_000 }];
  const r = weeklyReport(attempts, sessions, now);
  expect(r.days).toHaveLength(7);
  expect([r.minutes, r.activeDays, r.attempts]).toEqual([15, 2, 8]);
  expect(r.accuracy).toBeCloseTo(4 / 8);
  expect(r.before).toBe(0);
  expect(r.causes.careless).toBe(4);
});

it('rapport : concepts à reprendre et progrès', () => {
  const attempts = [...many(1, 9, 'a', true), ...many(3, 9, 'a', false), ...many(4, 1, 'a', true), ...many(4, 1, 'b', false), ...many(2, 1, 'c', false)];
  const r = weeklyReport(attempts, [], now);
  expect(r.focus).toEqual(['b']); // c : trop peu d'essais
  expect(r.progress).toEqual(['a']); // 25 % → 100 %
});

it('suggestions : concepts faibles, régularité, objectif ; sinon « ok »', async () => {
  const { suggestions } = await import('../src/engine/report');
  const week = weeklyReport([...many(4, 1, 'b', false)], [{ startedAt: at(1), durationMs: 5 * 60_000 }], now);
  expect(suggestions(week, 20).map((s) => s.key)).toEqual(['focus', 'days', 'goal']);
  const good = [0, 1, 2].flatMap((d) => many(4, d, 'a', true));
  const sessions = [0, 1, 2].map((d) => ({ startedAt: at(d), durationMs: 25 * 60_000 }));
  expect(suggestions(weeklyReport(good, sessions, now), 20)).toEqual([{ key: 'ok' }]);
});

it("l'objectif du jour avance en continu (pas seulement par minute entière)", async () => {
  const { dailyGoal } = await import('../src/engine/report');
  expect(dailyGoal(30_000, 20).percent).toBe(3);
  expect(dailyGoal(30_000, 20).reached).toBe(false);
  expect(dailyGoal(20 * 60_000, 20)).toMatchObject({ reached: true, percent: 100 });
});
