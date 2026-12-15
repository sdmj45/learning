import { expect, it } from 'vitest';
import { points } from '../src/engine/points';

it('barème réduit après la date, ancien barème conservé avant (la mascotte ne rapetisse pas)', () => {
  const rule = { correct: 4, wrong: 2, legacy: { correct: 10, wrong: 5, before: '2026-12-15T18:00:00Z' } };
  const before = Date.parse('2026-12-15T10:00:00Z');
  const after = Date.parse('2026-12-16T10:00:00Z');
  const a = (id: string, at: number, correct: boolean) => ({ id, at, correct, instanceId: id }) as never;
  const s = points(rule, [a('x', before, true), a('y', before + 1, true), a('z', before + 2, false), a('w', after, true), a('v', after + 1, false)], (t) => (t as { id: string }).id);
  expect(s.total).toBe(10 + 10 - 5 + 4 - 2);
  expect(s.best).toBe(20);
});
