import { expect, it } from 'vitest';
import { weekSummary } from '../src/engine/weeklySummary';
import type { Attempt } from '../src/engine/types';

const now = Date.UTC(2026, 11, 15, 12);
const att = (conceptId: string, correct: boolean, daysAgo: number, i: number) => ({ id: `${conceptId}${i}`, conceptId, correct, at: now - daysAgo * 86_400_000 }) as unknown as Attempt;

it('résume 7 jours : totaux, jours actifs, matières fortes et faibles, sans détail des réponses', () => {
  const attempts = [
    ...[0, 1, 2, 3].map((i) => att('m.frac', true, i % 2, i)),
    ...[0, 1, 2].map((i) => att('f.conj', false, 1, i)),
    att('m.frac', true, 20, 9)
  ];
  const r = weekSummary([{ name: 'Léa', attempts, stars: 12 }, { name: 'Tom', attempts: [], stars: 0 }], (c) => c.split('.')[0], (s) => ({ m: 'Maths', f: 'Français' })[s]!, now);
  expect(r.children[0]).toMatchObject({ name: 'Léa', questions: 7, correct: 4, days: 2, strong: ['Maths'], weak: ['Français'], stars: 12 });
  expect(r.children[1].questions).toBe(0);
  expect(JSON.stringify(r)).not.toMatch(/answer|exercise/);
});
